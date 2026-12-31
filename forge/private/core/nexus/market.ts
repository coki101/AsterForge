import { address } from "../auth.ts";
import { fail } from "../db.ts";
import { cached, external } from "../sentinel/sources.ts";
export const SOL = "So11111111111111111111111111111111111111112";
const dex = "https://api.dexscreener.com/";
const num = (x: any) => (x != null && Number.isFinite(+x) ? +x : null);
export async function pairs(mints: string[]) {
  const keys = [...new Set(mints.map((m) => address.parse(m)))].sort();
  if (!keys.length || keys.length > 30) fail();
  const list = await external(
    dex + "tokens/v1/solana/" + keys.join(","),
    {},
    15000,
  );
  return keys.flatMap((mint) => {
    const p = list
      .filter(
        (v: any) =>
          v.chainId === "solana" &&
          v.baseToken?.address === mint &&
          +v.priceUsd > 0 &&
          Number.isFinite(+v.priceUsd) &&
          address.safeParse(v.pairAddress).success,
      )
      .sort(
        (a: any, b: any) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0),
      )[0];
    if (!p) return [];
    return [
      {
        mint,
        pair: p,
        poolAddress: p.pairAddress,
        symbol: p.baseToken.symbol,
        name: p.baseToken.name,
        priceUsd: String(p.priceUsd),
        priceSol: p.quoteToken?.address === SOL ? p.priceNative : null,
        liquidityUsd: num(p.liquidity?.usd),
        marketCapUsd: num(p.marketCap),
        volumeUsd: num(p.volume?.h24),
        createdAt: p.pairCreatedAt ?? null,
        change: p.priceChange,
        transactions: p.txns,
        dex: p.dexId,
        timestamp: Date.parse(list.receivedAt),
        source: "DEX Screener",
        status: p.liquidity?.usd > 0 ? "POLLING" : "PARTIAL",
      },
    ];
  });
}
export async function marketOne(mint: string) {
  const [v] = await pairs([mint]);
  if (!v) fail(404, "No compatible priced pool");
  return v;
}
export function discover(mode: string, query = "") {
  if (process.env.FEATURE_MARKET_DISCOVERY === "false") fail(403);
  return cached("discovery:" + mode + ":" + query, 60000, async () => {
    const rows = query
      ? (
          await external(
            dex + "latest/dex/search?q=" + encodeURIComponent(query),
          )
        ).pairs
      : await external(
          dex +
            (mode === "new"
              ? "token-profiles/latest/v1"
              : "token-boosts/top/v1"),
        );
    const ids = rows
      .filter((x: any) => x.chainId === "solana")
      .map((x: any) => x.tokenAddress || x.baseToken?.address)
      .filter((x: any) => address.safeParse(x).success);
    return ids.length
      ? (await pairs(ids.slice(0, 30)))
          .map(({ pair, ...m }) => m)
          .sort((a, b) =>
            mode === "new"
              ? (b.createdAt || 0) - (a.createdAt || 0)
              : (b.volumeUsd || 0) - (a.volumeUsd || 0),
          )
      : [];
  });
}
// A spot reference can inform the display but must never become pool trades or replay data.
async function solReference(sec: number) {
  if (![60, 300, 900, 3600, 14400, 86400].includes(sec)) return null;
  const raw = await external(
    "https://api.kraken.com/0/public/OHLC?pair=SOLUSD&interval=" + sec / 60,
    {},
    20000,
  );
  const values = raw.result?.SOLUSD;
  if (!Array.isArray(values)) return null;
  const now = Date.now() / 1000;
  const bars = values.slice(-240).map((v: any[]) => ({
    time: +v[0],
    open: +v[1],
    high: +v[2],
    low: +v[3],
    close: +v[4],
    volume: +v[6],
    finalized: +v[0] + sec <= now,
  }));
  if (
    bars.length < 22 ||
    bars.at(-1)?.time !== Math.floor(now / sec) * sec ||
    !bars.every(
      (b: any, i: number) =>
        Number.isInteger(b.time) &&
        (!i || b.time - bars[i - 1].time === sec) &&
        [b.open, b.high, b.low, b.close, b.volume].every(Number.isFinite) &&
        b.low > 0 &&
        b.volume >= 0 &&
        b.low <= Math.min(b.open, b.close) &&
        b.high >= Math.max(b.open, b.close),
    )
  )
    return null;
  return bars;
}
export async function publicTrading(
  path: string,
  q: URLSearchParams,
  db: import("pg").Pool,
) {
  const [, kind, key, part] = path.split("/");
  if (kind === "discover")
    return discover(
      key === "new" ? "new" : "trending",
      (q.get("q") || "").trim().slice(0, 64),
    );
  const { pair, ...m } = await marketOne(key || SOL);
  if (part === "decision") {
    const cfg = await import("./decision.ts");
    const auto = q.get("strategy") === "AUTO";
    const age = Date.now() - Number(m.createdAt);
    const young = !!m.createdAt && age >= 0 && age < 86400000;
    const established = !!m.createdAt && age >= 7 * 86400000;
    const frame = auto ? (established ? "1h" : "5m") : q.get("frame") || "1m";
    const x = await (await import("./flow.ts")).inspect(db, m, frame);
    const a = await (await import("./risk.ts")).latest(db, m.mint);
    const strategy = cfg.strategy.parse({
      name: auto
        ? young
          ? "GENESIS"
          : x.ta?.breakout
            ? "MOMENTUM"
            : established && x.ta?.low === "HL" && x.ta?.high === "HH"
              ? "SWING"
              : "SHIELD"
        : q.get("strategy") || "ALPHA",
    });
    const signal = cfg.decision(strategy, m, x, a);
    const { policy } = await import("../sentinel/risk.ts");
    const { technical, readSetup } = await import("./technical.ts");
    const bars =
      key === SOL &&
      (!x.ta || ["DELAYED", "UNAVAILABLE"].includes(x.feed.status))
        ? await solReference(x.feed.seconds).catch(() => null)
        : null;
    const view = bars
      ? {
          ...x,
          ta: technical(bars),
          feed: {
            ...x.feed,
            pool: null,
            bars,
            gaps: [],
            status: "PARTIAL",
            source: "Kraken · SOL/USD",
            reference: true,
          },
        }
      : x;
    const referencePrice = bars?.at(-1)?.close;
    const reading = readSetup(
      strategy,
      referencePrice ? { ...m, priceUsd: referencePrice } : m,
      view,
      a,
      Date.now(),
      policy.minLiquidity,
    );
    return {
      ...view,
      market: m,
      signal,
      reading,
      minLiquidity: policy.minLiquidity,
    };
  }
  if (["analysis", "order-flow", "accumulation"].includes(part))
    return (await import("./flow.ts")).inspect(db, m, q.get("frame") || "1m");
  if (part === "indicators" || part === "structure") {
    const feed = await (
      await import("./prices.ts")
    ).candles(db, m, q.get("frame") || "1m");
    return (await import("./technical.ts")).technical(feed.bars);
  }
  if (part === "candles" || part === "history")
    return (await import("./prices.ts")).candles(
      db,
      m,
      q.get("frame") || "1m",
      Number(q.get("before")),
    );
  return m;
}
