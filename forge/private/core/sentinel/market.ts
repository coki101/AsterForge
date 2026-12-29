import { swaps } from "./launch.ts";
import { address } from "../auth.ts";
import { fail } from "../db.ts";
import { now } from "./sources.ts";
import { quote } from "../engines.ts";
export async function depth(mint: string, amount: string) {
  address.parse(mint);
  if (!/^[1-9]\d{0,5}$/.test(amount))
    fail(400, "Enter whole USDC, up to 999999");
  const result = await quote(
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    mint,
    amount + "000000",
  );
  return {
    source: "Jupiter · read only",
    observedAt: now(),
    inputUSDC: amount,
    rawOutput: result.outAmount,
    priceImpactPct: result.priceImpactPct ?? null,
    priceImpact: result.priceImpact ?? null,
    route: result.routePlan?.map((x: any) => x.swapInfo?.label),
  };
}
export async function marketQuality(r: any, prev: any) {
  const m = r.market,
    v = m.volume?.h24,
    t = m.transactions?.h24;
  const count = t?.buys != null && t?.sells != null ? t.buys + t.sells : null;
  const trades = swaps(r.activity?.transactions || [], r.mint);
  const histogram = new Map<string, bigint>(),
    amounts = trades
      .map((x) => (BigInt(x.raw) < 0n ? -BigInt(x.raw) : BigInt(x.raw)))
      .sort((a, b) => (a > b ? 1 : -1));
  let buy = 0n,
    sell = 0n;
  trades.forEach((x) => {
    const amount = BigInt(x.raw);
    if (amount > 0n) buy += amount;
    else sell -= amount;
    histogram.set(
      x.owner,
      (histogram.get(x.owner) || 0n) + (amount > 0n ? amount : -amount),
    );
  });
  const share =
    buy + sell
      ? Number(
          ([...histogram.values()].reduce((a, b) => (a > b ? a : b), 0n) *
            10000n) /
            (buy + sell),
        ) / 100
      : null;
  const repeated = amounts.length - new Set(amounts).size;
  const side = (s: string) =>
    new Set(trades.filter((x) => x.side === s).map((x) => x.owner)).size;
  const churn = [...histogram.keys()].filter((k) =>
    trades.some(
      (x) =>
        x.owner === k &&
        x.side === "buy" &&
        trades.some(
          (y) =>
            y.owner === k &&
            y.side === "sell" &&
            x.time &&
            y.time &&
            Math.abs(x.time - y.time) <= 60,
        ),
    ),
  );
  r.volume = {
    pair: r.market.pair,
    windows: m.volume,
    transactions: m.transactions,
    volumeToCap: v != null && m.marketCap > 0 ? v / m.marketCap : null,
    turnover: v != null && m.liquidity > 0 ? v / m.liquidity : null,
    averageUsd24h: count && v != null ? v / count : null,
    sample:
      "Estimated swaps only. Raw token flows for signers with opposing quote transfers, not full market volume or proof of coordination.",
    trades,
    uniqueBuyers: trades.length ? side("buy") : null,
    uniqueSellers: trades.length ? side("sell") : null,
    buyRaw: trades.length ? String(buy) : null,
    sellRaw: trades.length ? String(sell) : null,
    deltaRaw: trades.length ? String(buy - sell) : null,
    medianRaw: trades.length
      ? String(
          (amounts[Math.floor(trades.length / 2)] +
            amounts[Math.floor((trades.length - 1) / 2)]) /
            2n,
        )
      : null,
    topSharePct: share,
    repeated,
    churn,
    quality:
      trades.length < 4 || share == null
        ? "INSUFFICIENT_DATA"
        : churn.length && repeated >= 2
          ? "SUSPICIOUS_PATTERNS"
          : share >= 60
            ? "CONCENTRATED_ACTIVITY"
            : share <= 30
              ? "BROAD_PARTICIPATION"
              : "MIXED_ACTIVITY",
  };
  const values = r.pools
    .map((x: any) => x.liquidity?.usd)
    .filter(Number.isFinite);
  const total = values.length
    ? values.reduce((a: number, b: number) => a + b, 0)
    : null;
  const previous = prev?.market;
  r.liquidity = {
    pools: r.pools,
    reportedPoolSumUsd: total,
    largestShare: total ? Math.max(...values) / total : null,
    previousAt: prev?.observedAt,
    deltaPct:
      previous?.pair &&
      previous.pair === m.pair &&
      previous.liquidity > 0 &&
      m.liquidity != null
        ? (m.liquidity / previous.liquidity - 1) * 100
        : null,
    lockStatus:
      "Unknown. Changes in USD liquidity can reflect prices, not just withdrawals.",
    curve: r.launch,
  };
}
