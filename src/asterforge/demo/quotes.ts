import { markets } from "./data";
import type { Asset } from "./schema";
export type Quote = { price: number; at: number; source: string };
export type Quotes = Partial<Record<Asset, Quote>>;
const mint = "So11111111111111111111111111111111111111112";
const usdc = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
async function json(url: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const r = await fetch(url, {
      signal: controller.signal,
      credentials: "omit",
      cache: "no-store",
    });
    if (!r.ok) throw Error("Quote unavailable");
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}
export async function quotes() {
  const data: Quotes = {};
  const [dex, spot] = await Promise.all([
    json("https://api.dexscreener.com/token-pairs/v1/solana/" + mint).catch(
      () => null,
    ),
    json(
      "https://data-api.binance.vision/api/v3/ticker/24hr?symbols=" +
        encodeURIComponent(JSON.stringify(markets.map((a) => a + "USDC"))) +
        "&type=MINI",
    ).catch(() => null),
  ]);
  if (Array.isArray(spot))
    for (const asset of markets) {
      const row = spot.find((r) => r?.symbol === asset + "USDC");
      const price = Number(row?.lastPrice),
        at = Number(row?.closeTime);
      if (
        price > 0.01 &&
        price < 1e8 &&
        Number.isSafeInteger(at) &&
        Math.abs(at - Date.now()) < 86400000
      )
        data[asset] = { price, at, source: "Binance" };
    }
  if (Array.isArray(dex)) {
    const pair = dex.find(
      (p) =>
        p?.chainId === "solana" &&
        p?.baseToken?.address === mint &&
        p?.quoteToken?.address === usdc &&
        p?.liquidity?.usd >= 250000,
    );
    const price = Number(pair?.priceNative);
    if (
      price > 0.01 &&
      price < 1e6 &&
      (!data.SOL || Math.abs(data.SOL.price / price - 1) < 0.02)
    )
      data.SOL = { price, source: "DexScreener", at: Date.now() };
  }
  return data;
}
