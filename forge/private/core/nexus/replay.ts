import { z } from "zod";
import { address } from "../auth.ts";
import { fail, emit, type DB } from "../db.ts";
import { replayIndicators } from "./incremental.ts";
import { match, strategy } from "./decision.ts";
import { blocked, limits } from "./risk.ts";
const input = z.object({
  mint: address,
  pool: address,
  seconds: z.union([
    z.literal(60),
    z.literal(300),
    z.literal(900),
    z.literal(3600),
    z.literal(14400),
    z.literal(86400),
  ]),
  from: z.number().int().positive(),
  to: z.number().int().positive(),
  config: strategy,
  risk: limits,
  strict: z.boolean().default(true),
  delay: z.number().int().min(1).max(10).default(1),
});
export async function replay(c: DB, owner: string | null, b: any) {
  if (process.env.FEATURE_BACKTESTING === "false") fail(403);
  const params = input.parse(b),
    { mint, pool, seconds, from, to, config, risk: r, strict, delay } = params;
  if (
    !owner &&
    (to <= from || to - from > seconds * 600 || to > Date.now() / 1000)
  )
    fail(400, "Select a contiguous historical window");
  if (
    !["MOMENTUM", "SWING", "SHIELD"].includes(config.name) ||
    (config.name === "SWING" && seconds < 3600) ||
    (config.name === "SHIELD" && !strict)
  )
    fail(400, "Incompatible historical inputs");
  if (
    !(await c.query("select pg_try_advisory_xact_lock(751287) as free")).rows[0]
      .free
  )
    fail(429);
  const bars = (
    await c.query(
      "select bar from nexus_bars where mint=$1 and pool=$2 and frame=$3 and t between $4 and $5 order by t limit 501",
      [
        mint,
        pool,
        seconds,
        from,
        Math.min(to, Math.floor(Date.now() / 1000) - seconds),
      ],
    )
  ).rows.map((x) => x.bar);
  if (bars.length < 55 || bars.length > 500)
    fail(400, "Choose 55–500 stored closed bars");
  const reports = (
    await c.query(
      "select data->'assessment' as a from sentinel_reports where mint=$1 and observed between to_timestamp($2)-interval '60 seconds' and to_timestamp($3) order by observed",
      [mint, from, to],
    )
  ).rows
    .map((x) => x.a)
    .filter(Boolean);
  let cash = r.capital,
    peak = cash,
    maxDD = 0,
    fees = 0,
    gaps = 0,
    covered = 0,
    invested = 0,
    losses = 0,
    next = 0,
    start = 0,
    p: any = null,
    daily = 0,
    day = "";
  const trades: any[] = [];
  let add = replayIndicators();
  const indicators = [add(bars[0])];
  const cost = (r.feeBps + r.slippageBps) / 10000;
  for (let i = 1; i < bars.length; i++) {
    const bar = bars[i],
      at = bar.time * 1000;
    const date = new Date(at).toISOString().slice(0, 10);
    if (date !== day) {
      day = date;
      daily = 0;
    }
    if (bar.time - bars[i - 1].time !== seconds) {
      gaps++;
      start = i;
      add = replayIndicators();
    }
    indicators.push(add(bar));
    const a = reports.find(
      (x) => Date.parse(x.evaluatedAt) <= at && Date.parse(x.expiresAt) > at,
    );
    if (a) covered++;
    if (p) {
      invested++;
      const open = p.open,
        move = 100 * (bar.open / open - 1);
      p.high = Math.max(p.high, bar.open);
      if (r.trailingPct > 0)
        p.stop = Math.max(p.stop, p.high * (1 - r.trailingPct / 100));
      const floor = r.size / (p.qty * (1 - cost));
      if (
        r.breakEvenTriggerPct > 0 &&
        p.high >= open * (1 + r.breakEvenTriggerPct / 100) &&
        bar.open >= floor
      )
        p.stop = Math.max(p.stop, floor);
      if (
        bar.open <= p.stop ||
        move >= r.target ||
        bar.time - p.time >= r.duration * 60
      ) {
        const out = p.qty * bar.open,
          net = out * (1 - cost) - r.size;
        fees += out * cost;
        cash += out * (1 - cost);
        daily += net;
        losses = net < 0 ? losses + 1 : 0;
        next = bar.time + r.cooldown;
        trades.push({ ...p, exitTime: bar.time, exit: bar.open, net });
        p = null;
      }
    } else if (
      i - start >= 50 + delay - 1 &&
      bar.time >= next &&
      cash >= r.size &&
      r.size <= (r.capital * Math.min(r.perToken, r.exposure)) / 100 &&
      r.size * r.stop <= r.capital * r.risk &&
      maxDD < r.drawdown &&
      losses < r.losses &&
      daily > (-r.capital * r.daily) / 100 &&
      (!strict || !blocked(a, mint, at))
    ) {
      const end = i - delay + 1;
      const t = indicators[end - 1];
      if (match(config, t, null, { liquidityUsd: a?.liquidityUsd }, a, at)) {
        p = {
          time: bar.time,
          open: bar.open,
          high: bar.open,
          stop: bar.open * (1 - r.stop / 100),
          qty: (r.size * (1 - cost)) / bar.open,
          report: a?.reportId ?? null,
          signalBar: bars[end - 1].time,
        };
        cash -= r.size;
        fees += r.size * cost;
      }
    }
    const equity = cash + (p ? p.qty * bar.close : 0);
    peak = Math.max(peak, equity);
    maxDD = Math.max(maxDD, 100 * (1 - equity / peak));
  }
  const net = trades.reduce((s, t) => s + t.net, 0),
    wins = trades.filter((x) => x.net > 0),
    loss = -trades.filter((x) => x.net < 0).reduce((s, t) => s + t.net, 0);
  const result = {
    mint,
    params,
    version: 2,
    method:
      "Historical replay · next available scheduled open, exits at opens · fixed costs, no depth model",
    bars: bars.length,
    first: bars[0].time,
    last: bars.at(-1).time,
    gaps,
    covered,
    mode: strict
      ? "Historical SENTINEL required"
      : "Technical study only · no eligibility",
    net,
    returnPct: (100 * net) / r.capital,
    maxDD,
    fees,
    winRate: trades.length ? (100 * wins.length) / trades.length : null,
    profitFactor: loss ? (net + loss) / loss : null,
    average: trades.length ? net / trades.length : null,
    exposurePct: (100 * invested) / bars.length,
    open: p,
    trades,
  };
  if (owner)
    await emit(c, owner, "nexus.backtest.completed", {
      mint,
      count: trades.length,
    });
  return result;
}
