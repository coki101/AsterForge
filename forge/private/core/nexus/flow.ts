import { tape, candles } from "./prices.ts";
import { technical } from "./technical.ts";
import type { Pool } from "pg";
export function flow(
  rows: any[],
  seconds: number,
  ta: any,
  points: any[] = [],
  watch: string[] = [],
) {
  const trades = rows.filter((t) => t.time > Date.now() / 1000 - seconds),
    sizes = trades.map((t) => t.volume).sort((a, b) => a - b);
  if (!trades.length) return null;
  const wallets = new Map<string, any>(),
    minutes = new Map<number, number>();
  let buy = 0,
    sell = 0,
    buys = 0,
    selected = 0;
  for (const t of trades) {
    const net = t.buy ? t.volume : -t.volume;
    if (t.buy) {
      buy += t.volume;
      buys++;
    } else sell += t.volume;
    if (watch.includes(t.wallet)) selected += net;
    const minute = Math.floor(t.time / 60);
    minutes.set(minute, (minutes.get(minute) || 0) + net);
    if (!t.wallet) continue;
    const w = wallets.get(t.wallet) || {
      wallet: t.wallet,
      buy: 0,
      sell: 0,
      net: 0,
    };
    w[t.buy ? "buy" : "sell"] += t.volume;
    w.net += net;
    wallets.set(t.wallet, w);
  }
  const all = [...wallets.values()].sort(
      (a, b) => b.buy + b.sell - a.buy - a.sell,
    ),
    buyers = all.filter((w) => w.buy).length,
    sellers = all.filter((w) => w.sell).length;
  const concentration = buy
    ? Math.max(0, ...all.map((w) => w.buy)) / buy
    : null;
  const delta = buy - sell,
    last = trades.at(-1),
    count = trades.length;
  const span = last.time - trades[0].time,
    stale = Date.now() / 1000 - last.time > 60;
  const minLiquidity = points[0]?.liquidity,
    end = points.at(-1)?.liquidity;
  const factors: Record<string, number | null> = {
    volume:
      ta?.relativeVolume == null ? null : ta.relativeVolume > 1.2 ? 15 : 0,
    pressure: delta / (buy + sell) > 0.1 ? 15 : 0,
    buyers: buyers >= 10 ? 15 : buyers >= 5 ? 7 : 0,
    structure: !ta?.low ? null : ta.low === "HL" ? 15 : 0,
    tracked: watch.length ? (selected > 0 ? 10 : 0) : null,
    liquidity:
      points.length > 2 && minLiquidity > 0 && end != null
        ? end >= minLiquidity * 0.98
          ? 10
          : 0
        : null,
    compression:
      ta?.atr && ta?.sma20 ? (ta.upper - ta.lower < 4 * ta.atr ? 10 : 0) : null,
    persistence:
      minutes.size >= 3 &&
      [...minutes.values()].filter((x) => x > 0).length / minutes.size >= 0.65
        ? 10
        : 0,
  };
  const weak =
    count < 20 ||
    buyers < 5 ||
    span < seconds * 0.5 ||
    stale ||
    concentration == null ||
    concentration > 0.45 ||
    trades.some((t) => !t.wallet);
  const score = Math.min(
    weak ? 39 : 100,
    Object.values(factors).reduce<number>((s, x) => s + (x || 0), 0),
  );
  return {
    buy,
    sell,
    delta,
    deltaPct: (100 * delta) / (buy + sell),
    ratio: sell ? buy / sell : null,
    count,
    buys,
    sells: count - buys,
    buyers,
    sellers,
    mean: (buy + sell) / count,
    median:
      (sizes[Math.floor((count - 1) / 2)] + sizes[Math.floor(count / 2)]) / 2,
    selected,
    concentration,
    span,
    seconds,
    stale,
    score,
    factors,
    status: weak
      ? "INSUFFICIENT_ACTIVITY"
      : score >= 85
        ? "STRONG ACCUMULATION"
        : score >= 70
          ? "ACCUMULATION"
          : score >= 55
            ? "POSSIBLE ACCUMULATION"
            : delta < 0
              ? "SELL PRESSURE"
              : "NEUTRAL",
    observed: last.time,
    top: all.slice(0, 10),
    recent: trades.slice(-20).reverse(),
  };
}
export async function inspect(
  db: Pool,
  m: any,
  frame: string,
  seconds = 420,
  points: any[] = [],
  watch: string[] = [],
) {
  const [feed, trades] = await Promise.all([
    candles(db, m, frame),
    tape(m).catch(() => []),
  ]);
  const ta = technical(feed.bars);
  return { feed, ta, flow: flow(trades, seconds, ta, points, watch) };
}
