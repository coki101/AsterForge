// Closed bars only. Replay resets the accumulator at every discontinuity.
function average(n: number, k = 2 / (n + 1)) {
  let count = 0,
    value = 0;
  return (x: number) => {
    count++;
    if (count <= n) {
      value += x;
      if (count < n) return null;
      value /= n;
    } else value = value * (1 - k) + x * k;
    return value;
  };
}
export function replayIndicators() {
  const fast = average(12),
    slow = average(26),
    signal = average(9),
    ema20 = average(20),
    ema50 = average(50),
    atr = average(14, 1 / 14);
  const bars: any[] = [],
    highs: number[] = [],
    lows: number[] = [];
  return (bar: any) => {
    const c = +bar.close,
      prev = bars.at(-1),
      v = +bar.volume;
    const tr = prev
      ? atr(Math.max(bar.high, prev.close) - Math.min(bar.low, prev.close))
      : null;
    const a = fast(c),
      b = slow(c),
      macd = b == null ? null : a! - b;
    const window = bars.slice(-20);
    const vol =
      window.length < 20
        ? 0
        : window.reduce((n, r) => n + Number(r.volume), 0) / 20;
    const resistance =
      window.length === 20 ? Math.max(...window.map((r) => r.high)) : null;
    const support =
      window.length === 20 ? Math.min(...window.map((r) => r.low)) : null;
    bars.push(bar);
    if (bars.length > 20) bars.shift();
    if (bars.length >= 5) {
      const pivot = bars.at(-3);
      for (const [key, sign, values] of [
        ["high", 1, highs],
        ["low", -1, lows],
      ] as const) {
        if (
          [-2, -1, 1, 2].every(
            (j) => sign * (pivot[key] - bars.at(-3 + j)[key]) > 0,
          )
        ) {
          values.push(+pivot[key]);
          if (values.length > 2) values.shift();
        }
      }
    }
    return {
      ema20: ema20(c),
      ema50: ema50(c),
      macd,
      signal: macd === null ? null : signal(macd),
      atr: tr,
      support,
      resistance,
      breakout: resistance !== null ? c > resistance : null,
      relativeVolume: vol ? v / vol : null,
      high: highs.length < 2 ? null : highs[1] > highs[0] ? "HH" : "LH",
      low: lows.length < 2 ? null : lows[1] > lows[0] ? "HL" : "LL",
    };
  };
}
