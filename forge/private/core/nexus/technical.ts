const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const avg = (a: number[]) => sum(a) / a.length;
function smooth(a: number[], n: number, k = 2 / (n + 1)) {
  if (a.length < n) return [];
  const line = [avg(a.slice(0, n))];
  for (const x of a.slice(n)) line.push(line.at(-1)! * (1 - k) + x * k);
  return line;
}
export function technical(bars: any[], n = 14) {
  const b = bars.filter((x) => x.finalized !== false),
    c: number[] = b.map((x) => +x.close),
    len = c.length,
    last = c.at(-1)!,
    v = b.map((x) => +x.volume);
  if (len < 2) return null;
  const d = c.slice(1).map((x, i) => x - c[i]);
  const ema = (p: number) => smooth(c, p).at(-1) ?? null;
  const sma = (p: number) => (len >= p ? avg(c.slice(-p)) : null);
  const fast = smooth(c, 12),
    macd = smooth(c, 26).map((x, i) => fast[i + 14] - x),
    signal = smooth(macd, 9);
  const wild = (a: number[], p = 14) => smooth(a, p, 1 / p);
  const loss = wild(
    d.map((x) => Math.max(0, -x)),
    n,
  );
  const rsi = wild(
    d.map((x) => Math.max(0, x)),
    n,
  ).map((x, i) => (x + loss[i] ? (100 * x) / (x + loss[i]) : null));
  const recent = rsi.slice(-14).filter((x): x is number => x != null);
  const tr = b
    .slice(1)
    .map((x, i) => Math.max(x.high, c[i]) - Math.min(x.low, c[i]));
  const atr = wild(tr);
  const dm = b.slice(1).map((x, i) => [x.high - b[i].high, b[i].low - x.low]);
  const pos = wild(dm.map(([u, l]) => (u > l && u > 0 ? u : 0))),
    neg = wild(dm.map(([u, l]) => (l > u && l > 0 ? l : 0)));
  const dx = pos.map((x, i) =>
    x + neg[i] ? (100 * Math.abs(x - neg[i])) / (x + neg[i]) : 0,
  );
  const mid = sma(20),
    sd =
      mid === null
        ? null
        : Math.sqrt(avg(c.slice(-20).map((x) => (x - mid) ** 2)));
  const prior = b.slice(-21, -1),
    support = len > 20 ? Math.min(...prior.map((x) => x.low)) : null,
    resistance = len > 20 ? Math.max(...prior.map((x) => x.high)) : null;
  const pivots = (k: string, s: number) =>
    b
      .filter(
        (x, i) =>
          i > 1 &&
          i < len - 2 &&
          [-2, -1, 1, 2].every((j) => s * (x[k] - b[i + j][k]) > 0),
      )
      .map((x) => x[k]);
  const hi = pivots("high", 1),
    lo = pivots("low", -1);
  const volAvg = len > 20 ? avg(v.slice(-21, -1)) : null;
  const returns = d
    .slice(-20)
    .map((x, i) => Math.log(1 + x / c[Math.max(0, len - 21) + i]));
  let upper = 0,
    lower = 0,
    trend = 1;
  atr.forEach((a, i) => {
    const j = i + 14,
      x = b[j],
      m = (x.high + x.low) / 2;
    upper = !i || c[j - 1] > upper ? m + 3 * a : Math.min(upper, m + 3 * a);
    lower = !i || c[j - 1] < lower ? m - 3 * a : Math.max(lower, m - 3 * a);
    if (x.close > upper) trend = 1;
    else if (x.close < lower) trend = -1;
  });
  return {
    asOf: b.at(-1).time,
    count: len,
    sma20: mid,
    sma50: sma(50),
    sma200: sma(200),
    ema9: ema(9),
    ema20: ema(20),
    ema50: ema(50),
    ema100: ema(100),
    ema200: ema(200),
    rsi: rsi.at(-1) ?? null,
    stochRSI:
      recent.length === 14 && Math.max(...recent) > Math.min(...recent)
        ? (100 * (recent.at(-1)! - Math.min(...recent))) /
          (Math.max(...recent) - Math.min(...recent))
        : null,
    roc12: len > 12 ? 100 * (last / c[len - 13] - 1) : null,
    macd: macd.at(-1) ?? null,
    signal: signal.at(-1) ?? null,
    atr: atr.at(-1) ?? null,
    adx: wild(dx).at(-1) ?? null,
    supertrend: atr.length ? (trend === 1 ? lower : upper) : null,
    upper: sd != null ? mid! + 2 * sd : null,
    lower: sd != null ? mid! - 2 * sd : null,
    volatility:
      len > 20
        ? Math.sqrt(avg(returns.map((x) => (x - avg(returns)) ** 2)))
        : null,
    volumeMean: volAvg,
    relativeVolume: volAvg ? v.at(-1)! / volAvg : null,
    vwap: sum(v)
      ? sum(v) / sum(b.map((x) => x.volume / ((x.high + x.low + x.close) / 3)))
      : null,
    obvUSD: sum(d.map((x, i) => Math.sign(x) * v[i + 1])),
    support,
    resistance,
    breakout: resistance != null ? last > resistance : null,
    high: hi.length < 2 ? null : hi.at(-1) > hi.at(-2) ? "HH" : "LH",
    low: lo.length < 2 ? null : lo.at(-1) > lo.at(-2) ? "HL" : "LL",
  };
}

export function matchesSetup(
  cfg: any,
  t: any,
  f: any,
  m: any,
  a: any,
  at: number,
  minLiquidity: number,
) {
  if (!t || !t.atr || t.relativeVolume == null || !t.support || !t.resistance)
    return false;
  const growth = t.relativeVolume >= cfg.minVolume,
    acc = f?.score >= cfg.minScore;
  switch (cfg.name) {
    case "ALPHA":
      return acc && growth;
    case "MOMENTUM":
      return t.breakout && growth && t.macd > t.signal && t.signal != null;
    case "WHALE":
      return f?.selected > 0 && f?.buyers >= 5 && f?.delta > 0 && !f.stale;
    case "SHIELD":
      return (
        a?.coverage >= 90 &&
        m.liquidityUsd >= 2 * minLiquidity &&
        t.low === "HL" &&
        growth
      );
    case "GENESIS":
      return (
        m.createdAt > 0 &&
        at >= m.createdAt &&
        at - m.createdAt <= 86400000 &&
        growth &&
        t.breakout
      );
    case "SWING":
      return (
        t.ema50 != null &&
        t.ema20 > t.ema50 &&
        t.low === "HL" &&
        t.high === "HH"
      );
    case "CUSTOM":
      return (
        t.rsi != null &&
        t.rsi >= cfg.minRSI &&
        (cfg.join === "AND" ? growth && acc : growth || acc)
      );
    default:
      return false;
  }
}

// Independent market reading. Eligibility and paper orders remain server-only.
export function readSetup(
  cfg: any,
  m: any,
  x: any,
  a: any,
  at: number,
  minLiquidity: number,
) {
  const { ta: t, flow: f, feed } = x,
    price = +m.priceUsd;
  const bar = feed.bars.filter((b: any) => b.finalized).at(-1);
  const missing =
    !bar ||
    !["POLLING", "PARTIAL"].includes(feed.status) ||
    at - (bar.time + feed.seconds) * 1000 >
      Math.max(90000, feed.seconds * 1000) ||
    !t?.atr ||
    !t.support ||
    !t.resistance ||
    !t.relativeVolume ||
    feed.status === "DELAYED" ||
    feed.seconds < 60 ||
    feed.gaps.some((v: number) => v >= bar.time - 20 * feed.seconds) ||
    at - m.timestamp > 60000 ||
    (cfg.name === "SWING" && !["1h", "4h", "1d"].includes(feed.frame));
  const ok = !missing && matchesSetup(cfg, t, f, m, a, at, minLiquidity);
  const stop = t?.atr && t.support ? Math.min(t.support, price - t.atr) : null;
  const state =
    missing || !stop || stop < 0
      ? "INSUFFICIENT_DATA"
      : price < t.support
        ? "INVALIDATED"
        : ok
          ? "BUY_SETUP"
          : t.low === "LL"
            ? "SELL_SETUP"
            : "WAIT_CONFIRMATION";

  return {
    state,
    missing,
    stop,
    confirmation: t?.resistance ?? null,
    target: stop && stop > 0 ? price + 2 * (price - stop) : null,
  };
}
