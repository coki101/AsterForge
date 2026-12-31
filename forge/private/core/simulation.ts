import { z } from "zod";
import { allocation } from "./protocols.ts";
import { policy } from "./sentinel/risk.ts";
import { blocked, limits } from "./nexus/risk.ts";
import { reset, fill, exitReason } from "./nexus/paper.ts";

const scenario = z
  .object({
    market: z.enum(["growth", "selloff", "freeze", "thin"]),
    supply: z.coerce.number().int().min(10000).max(1000000000),
    stake: z.coerce.number().int().min(0).max(100000),
    size: z.coerce.number().int().min(10).max(1000),
  })
  .strict();

// Isolated example inputs. No job, account, launch, receipt or signature is created.
export function simulate(input: unknown) {
  const { market, supply, stake, size } = scenario.parse(input);
  const now = Date.now(),
    mint = "scenario-only",
    pool = "virtual",
    price = 1000000 / supply;
  const m = {
    mint,
    poolAddress: pool,
    priceUsd: price,
    marketCapUsd: 1000000,
    liquidityUsd: market === "thin" ? 45000 : 400000,
    volumeUsd: 480000,
    timestamp: now - 12000,
  };
  const frozen = market === "freeze";
  const report = {
    mint,
    reportId: "scenario",
    score: 85,
    coverage: 95,
    methodologyVersion: "1.2",
    evaluatedAt: new Date(now - 18000).toISOString(),
    expiresAt: new Date(now + 60000).toISOString(),
    executionPolicy: frozen ? "BLOCKED" : "ELIGIBLE",
    criticalFlags: frozen ? ["Freeze authority"] : [],
    exclusionReasons: [],
    missing: [],
    dataAvailability: ["scenario"],
    mintAuthorityRevoked: true,
    freezeAuthorityRevoked: !frozen,
    liquidityUsd: m.liquidityUsd,
    marketCapUsd: m.marketCapUsd,
    volume24hUsd: m.volumeUsd,
  };
  const veto = blocked(report, mint, now);
  const s: any = { version: 1, limits: limits.parse({ size }) };
  reset(s);
  const entry = fill(
    s,
    m,
    report,
    {
      mint,
      pool,
      state: "BUY_SETUP",
      at: now - 13000,
      expiresAt: now + 60000,
      version: 1,
      stop: price * 0.96,
      target: price * 1.08,
      strategy: "Scenario",
    },
    "Entry",
  );
  const prices = (
    market === "selloff"
      ? [100, 101, 103, 102, 100, 98, 95, 93]
      : [100, 102, 101, 104, 103, 106, 109, 108]
  ).map((v) => (price * v) / 100);
  const manual = [];
  let exit = null;
  if (s.positions[mint]) {
    s.positions[mint].at = m.timestamp;
    for (let i = 1; i < prices.length; i++) {
      const quote = {
        ...m,
        priceUsd: prices[i],
        timestamp: m.timestamp + 1000 * i,
      };
      const reason = exitReason(s.positions[mint], quote, s.limits);
      const copy = structuredClone(s);
      const sell = fill(copy, quote, report, null, reason || "Manual sale");
      manual.push({
        price: quote.priceUsd,
        reason,
        pnl: "pnl" in sell ? sell.pnl : null,
        fees: copy.fees,
        cash: copy.cash,
        filled: sell.status === "VIRTUAL_FILL",
      });
      if (reason) {
        exit = fill(s, quote, report, null, reason);
        break;
      }
    }
  }
  const reserve = (BigInt(supply) * 1000000n) / 10n;
  const plan = allocation(
    new Map([
      ["participant", BigInt(stake) * 86400n],
      ["community", 90000n * 86400n],
    ]),
    String(reserve),
  );
  const reward = plan.allocations.find((x) => x.wallet === "participant")!;
  return {
    simulation: true,
    manual,
    market,
    supply,
    stake,
    size,
    prices,
    score: report.score,
    liquidity: m.liquidityUsd,
    minimum: policy.minLiquidity,
    blocked: veto ? (frozen ? "Freeze authority active" : veto) : null,
    entry,
    exit,
    fees: s.fees,
    capital: s.limits.capital,
    cash: s.cash,
    pnl: s.realized,
    reserve: Number(reserve) / 1e6,
    reward: Number(reward.raw) / 1e6,
  };
}
