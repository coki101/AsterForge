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
    const x = await (
      await import("./flow.ts")
    ).inspect(db, m, q.get("frame") || "1m");
    const a = await (await import("./risk.ts")).latest(db, m.mint);
    return {
      ...x,
      market: m,
      signal: cfg.decision(
        cfg.strategy.parse({ name: q.get("strategy") || "ALPHA" }),
        m,
        x,
        a,
      ),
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
