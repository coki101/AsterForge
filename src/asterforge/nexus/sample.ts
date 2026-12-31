const ticks = new Map<string, any[]>();
export function ingest(m: any, data: any, previous?: any[]) {
  const pool = m.mint + ":" + m.poolAddress;
  const map = new Map(
    (previous ?? ticks.get(pool) ?? []).map((t) => [t.id, t]),
  );
  for (const { id, attributes: a } of data.data) {
    const buy = a.to_token_address === m.mint;
    if (!buy && a.from_token_address !== m.mint) continue;
    const price = Number(buy ? a.price_to_in_usd : a.price_from_in_usd),
      volume = Number(a.volume_in_usd),
      time = Date.parse(a.block_timestamp) / 1000;
    if (
      typeof id === "string" &&
      id.length > 0 &&
      id.length <= 256 &&
      time > 0 &&
      time <= Date.now() / 1000 &&
      price > 0 &&
      volume > 0 &&
      Number.isFinite(price + volume)
    )
      map.set(id, {
        id,
        time,
        price,
        volume,
        buy,
        wallet: a.tx_from_address,
        signature: a.tx_hash,
        slot: a.block_number,
      });
  }
  const rows = [...map.values()]
    .sort(
      (a, b) => a.time - b.time || a.slot - b.slot || a.id.localeCompare(b.id),
    )
    .slice(-3000);
  if (previous) return rows;
  if (ticks.size >= 40 && !ticks.has(pool))
    ticks.delete(ticks.keys().next().value!);
  ticks.set(pool, rows);
  return rows;
}
export function aggregate(rows: any[], seconds: number) {
  const map = new Map<number, any>();
  for (const t of rows) {
    const time =
      seconds === 604800
        ? Math.floor((t.time + 259200) / seconds) * seconds - 259200
        : Math.floor(t.time / seconds) * seconds;
    const bar = map.get(time) || {
      time,
      open: t.open ?? t.price,
      low: Infinity,
      high: 0,
      volume: 0,
      ...(seconds < 60 ? { trades: 0, buyVolume: 0, sellVolume: 0 } : {}),
    };
    bar.low = Math.min(bar.low, t.low ?? t.price);
    bar.high = Math.max(bar.high, t.high ?? t.price);
    bar.close = t.close ?? t.price;
    bar.volume += t.volume;
    if (seconds < 60) {
      bar.trades++;
      bar[t.buy ? "buyVolume" : "sellVolume"] += t.volume;
    }
    map.set(time, bar);
  }
  return [...map.values()];
}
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
