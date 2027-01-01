import { poolRisk } from "../sentinel/risk.ts";
import type { Pool } from "pg";
import { tx } from "../db.ts";
import { technical } from "./technical.ts";
import { candles, type Tick } from "../../../../src/asterforge/global-bars.ts";

export function assess(tape: Tick[], usd: number, now = Date.now()) {
  const latest = tape.at(-1),
    price = Number(latest?.price || 0);
  const invalid = tape.some((t, i) => {
    const at = Date.parse(t.created);
    return (
      !Number.isFinite(at) ||
      at > now ||
      (i > 0 && at < Date.parse(tape[i - 1].created)) ||
      !Number.isFinite(+t.price) ||
      +t.price <= 0 ||
      !Number.isSafeInteger(+t.usd) ||
      !(t.action === "buy" ? +t.usd < 0 : t.action === "sell" && +t.usd > 0)
    );
  });
  function closed(seconds: number) {
    const bars = candles(invalid ? [] : tape, seconds).filter(
      (b) => b.time + seconds <= now / 1000,
    );
    let start = bars.length - 1;
    while (start > 0 && bars[start].time - bars[start - 1].time === seconds)
      start--;
    if (!bars.length || now / 1000 - bars.at(-1)!.time >= 2 * seconds)
      return [];
    return bars.slice(start);
  }
  const bars = closed(60);
  const metrics = technical(bars);
  const frames = Object.fromEntries(
    [300, 900, 3600, 14400, 86400].map((seconds) => {
      const history = closed(seconds);
      return [seconds, history.length >= 20 ? technical(history) : null];
    }),
  );
  const observed = latest ? Date.parse(latest.created) : 0;
  const base = {
    price,
    observed,
    metrics,
    frames,
    stop: price * 0.95,
    target: price * 1.1,
    source: "Testnet AMM",
    strategy: "Waiting",
  };
  const reason = invalid
    ? "Inconsistent trade history"
    : poolRisk(
        usd,
        observed,
        now,
        price,
        metrics?.atr ?? null,
        bars.length,
        bars.at(-1)?.time ?? 0,
      );
  if (reason || !metrics || metrics.rsi === null)
    return {
      ...base,
      state: "BLOCKED",
      sentinel: "BLOCKED",
      reason: reason || "Missing history or undefined RSI",
    };
  const recent = tape.filter((x) => Date.parse(x.created) > now - 300000);
  const total = recent.reduce((a, x) => a + Math.abs(+x.usd), 0);
  const pressure = recent.reduce((a, x) => a + Math.max(0, -x.usd), 0) / total;
  const up = metrics.ema9! > metrics.ema20!,
    rsi = metrics.rsi ?? 50;
  const strategy = metrics.breakout
    ? "Breakout"
    : rsi < 32
      ? "Mean Reversion"
      : up
        ? "Momentum"
        : "Trend Following";
  const conflict = Object.values(frames).some(
    (frame) =>
      frame?.ema9 != null && frame.ema20 != null && frame.ema9 < frame.ema20,
  );
  const state =
    pressure < 0.35 || rsi > 80
      ? "SELL"
      : !conflict && pressure > 0.6 && (up || metrics.breakout || rsi < 32)
        ? "BUY"
        : up
          ? "HOLD"
          : "WATCH";
  return {
    ...base,
    strategy,
    pressure,
    state,
    sentinel: "PASS",
    reason:
      strategy +
      " · RSI " +
      rsi.toFixed(1) +
      " · buy pressure " +
      Math.round(pressure * 100) +
      "%" +
      (conflict ? " · higher timeframe downtrend" : ""),
  };
}
export async function scanGlobal(db: Pool) {
  await tx(db, async (c) => {
    if (
      !(await c.query("select pg_try_advisory_xact_lock(834023) as ok")).rows[0]
        .ok
    )
      return;
    const token = (
      await c.query(
        "select symbol,usd from tn_tokens where due<=now() order by due limit 1 for update skip locked",
      )
    ).rows[0];
    if (!token) return;
    const sym = token.symbol;
    await c.query("savepoint scan");
    try {
      const tape = (
        await c.query(
          "select id,price,usd,created,action from tn_events where symbol=$1 and price is not null order by id desc limit 1000",
          [sym],
        )
      ).rows.reverse();
      const signal = assess(tape, +token.usd),
        tick = tape.at(-1)?.id;
      await c.query(
        "update tn_tokens set signal=$2,retries=0,due=case when $3 then now()+interval '121 seconds' end where symbol=$1",
        [sym, signal, signal.sentinel === "PASS"],
      );
      if (signal.sentinel !== "PASS" || process.env.FEATURE_SENTINEL !== "true")
        return;
      const positions = (
        await c.query(
          `select p.*,a.cash from tn_positions p join tn_accounts a using(owner)
 where symbol=$1 and auto and last_tick is distinct from $2 order by last_tick nulls first,owner limit 21`,
          [sym, tick],
        )
      ).rows;
      for (const p of positions.slice(0, 20)) {
        const peak = Math.max(+p.peak, signal.price);
        await c.query(
          "update tn_positions set peak=$3,last_tick=$4 where owner=$1 and symbol=$2",
          [p.owner, sym, peak, tick],
        );
        const exit =
          +p.units > 0 &&
          (signal.state === "SELL" ||
            signal.price <= peak * 0.95 ||
            signal.price * p.units >= p.cost * 1.1);
        const enter =
          signal.state === "BUY" &&
          !+p.units &&
          +p.cash >= 25e6 &&
          +p.realized > -100e6;
        if (!exit && !enter) continue;
        await c.query(
          "select tn_apply($1,gen_random_uuid(),$2,$3,$4,null,true)",
          [p.owner, exit ? "sell" : "buy", sym, exit ? p.units : 25e6],
        );
        // A fill changes the reserve ratio. Re-evaluate the next participant on a new snapshot.
        return;
      }
      if (positions.length > 20)
        await c.query("update tn_tokens set due=now() where symbol=$1", [sym]);
    } catch {
      await c.query("rollback to scan");
      await c.query(
        `update tn_tokens set signal='{"state":"ERROR","reason":"Analysis failed"}',retries=retries+1,due=case when retries<3 then now()+interval '30 seconds'*power(2,retries) end where symbol=$1`,
        [sym],
      );
    }
  });
}
