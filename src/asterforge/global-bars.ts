export type Tick = {
  price: string;
  usd: string;
  created: string;
  action: string;
};
export function candles(tape: Tick[], seconds: number) {
  const result: {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }[] = [];
  for (const t of tape) {
    const time = Math.floor(Date.parse(t.created) / (1000 * seconds)) * seconds,
      p = +t.price,
      v = Math.abs(+t.usd) / 1e6;
    const b = result.at(-1);
    if (!b || b.time !== time)
      result.push({ time, open: p, high: p, low: p, close: p, volume: v });
    else {
      b.close = p;
      b.high = Math.max(p, b.high);
      b.low = Math.min(p, b.low);
      b.volume += v;
    }
  }
  return result;
}
