import { intervals, periods, markets } from "./data";
import type { Asset, Bar, State } from "./schema";
export function random(sDraft: { seed: number }) {
  const s = sDraft;
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
export function last(s: State, asset: Asset) {
  if (asset === "SOL" && s.spot) return s.spot.bars.at(-1)!.close;
  return s.prices[asset]["1m"].at(-1)!.close;
}
function record(
  list: Bar[],
  time: number,
  open: number,
  close: number,
  volume: number,
) {
  const b = list.at(-1);
  if (time === b?.time) {
    b.close = close;
    b.high = Math.max(b.high, close);
    b.low = Math.min(b.low, close);
    b.volume += volume;
  } else {
    list.push({
      time,
      open,
      close,
      high: Math.max(open, close),
      low: Math.min(open, close),
      volume,
    });
    if (list.length > 240) list.shift();
  }
}
// Seed older buckets at hourly resolution, then build all overlapping windows from the same minute observations.
export function history(time: number) {
  const seed = { seed: 831 };
  const prices = {} as State["prices"];
  markets.forEach((asset, i) => {
    const book = {} as State["prices"][Asset];
    intervals.forEach((p) => {
      book[p] = [];
    });
    const end = time - (time % 60),
      start = end - (end % 86400) - 120 * 86400;
    let price = [148, 65000, 3200][i];
    for (let t = start; t <= end;) {
      const step = t < end - (end % 3600) - 2 * 86400 ? 3600 : 60;
      const open = price;
      price *= 1 + (random(seed) - 0.5) * (step === 60 ? 0.009 : 0.016);
      const vol = (Math.round(100 + random(seed) * 400) * step) / 60;
      for (const p of intervals)
        if (periods[p] >= step)
          record(book[p], t - (t % periods[p]), open, price, vol);
      t += step;
    }
    prices[asset] = book;
  });
  return prices;
}
export function advance(s: State, real = false) {
  for (const asset of markets) {
    if (asset === "SOL" && (s.spot || real)) continue;
    const open = last(s, asset),
      anchor = [148, 65000, 3200][markets.indexOf(asset)];
    const close = Math.max(
      anchor * 0.1,
      open * (1 + (random(s) - 0.5) * 0.009) + (anchor - open) * 0.0008,
    );
    const vol = 1 + Math.floor(random(s) * 35);
    for (const p of intervals)
      record(
        s.prices[asset][p],
        s.time - (s.time % periods[p]),
        open,
        close,
        vol,
      );
  }
}
function ema(xs: number[], span: number) {
  let v = xs[0];
  return xs.map((x) => {
    v += (2 * (x - v)) / (span + 1);
    return v;
  });
}
export function indicators(bars: Bar[]) {
  const xs = bars.slice(-80).map((b) => b.close),
    tail = bars.slice(-15);
  const avg = (n: number) => ema(xs, n).at(-1)!;
  const fast = ema(xs, 12),
    slow = ema(xs, 26),
    diff = fast.map((v, i) => v - slow[i]);
  let up = 0,
    down = 0,
    tr = 0;
  tail.slice(1).forEach((b, i) => {
    const prev = tail[i].close;
    up += Math.max(0, b.close - prev);
    down += Math.max(0, prev - b.close);
    tr += Math.max(b.high, prev) - Math.min(b.low, prev);
  });
  const prior = bars.slice(-21, -1);
  return {
    ema9: avg(9),
    ema20: avg(20),
    ema50: avg(50),
    rsi: up + down ? (100 * up) / (up + down) : 50,
    atr: tr / 14,
    macd: diff.at(-1)!,
    signal: ema(diff, 9).at(-1)!,
    high: Math.max(...prior.map((b) => b.high)),
    low: Math.min(...prior.map((b) => b.low)),
    change: 100 * (xs.at(-1)! / xs.at(-2)! - 1),
  };
}
