import { policy } from "../sentinel/risk.ts";
import { z } from "zod";
import type { Pool } from "pg";
export const limits = z.object({
  capital: z.number().min(10).max(10000000).default(10000),
  size: z.number().positive().max(1000000).default(500),
  exposure: z.number().positive().max(100).default(50),
  perToken: z.number().positive().max(50).default(15),
  positions: z.number().int().min(1).max(5).default(5),
  daily: z.number().positive().max(100).default(3),
  drawdown: z.number().positive().max(100).default(10),
  losses: z.number().int().min(1).max(100).default(3),
  cooldown: z.number().int().min(0).max(86400).default(300),
  feeBps: z.number().min(1).max(500).default(30),
  slippageBps: z.number().min(1).max(500).default(50),
  impactBps: z.number().min(1).max(500).default(100),
  trailingPct: z.number().min(0).max(50).default(0),
  breakEvenTriggerPct: z.number().min(0).max(500).default(0),
  stop: z.number().positive().max(50).default(4),
  target: z.number().positive().max(500).default(8),
  risk: z.number().positive().max(10).default(1),
  age: z.number().int().min(5).max(60).default(30),
  duration: z.number().int().min(1).max(10080).default(240),
});
export async function latest(db: Pool, mint: string) {
  return (
    (
      await db.query(
        "select data->'assessment' as a from aster.sentinel_reports where mint=$1 order by observed desc limit 1",
        [mint],
      )
    ).rows[0]?.a ?? null
  );
}
export function blocked(a: any, mint: string, now = Date.now()) {
  if (
    process.env.FEATURE_SENTINEL !== "true" ||
    !a?.reportId ||
    a.mint !== mint ||
    a.methodologyVersion !== "1.2" ||
    !(Date.parse(a.evaluatedAt) <= now && Date.parse(a.expiresAt) > now)
  )
    return "Fresh SENTINEL report required";
  if (
    a.executionPolicy !== "ELIGIBLE" ||
    a.criticalFlags?.length !== 0 ||
    a.exclusionReasons?.length !== 0 ||
    a.missing?.length !== 0 ||
    !a.dataAvailability?.length ||
    !(a.coverage >= 70 && a.score >= policy.minScore)
  )
    return "SENTINEL policy rejected";
  if (
    !(
      a.liquidityUsd >= policy.minLiquidity &&
      a.marketCapUsd > 0 &&
      a.marketCapUsd <= policy.maxCap &&
      a.volume24hUsd >= policy.minVolume &&
      a.volume24hUsd / a.marketCapUsd >= policy.minRatio
    ) ||
    (policy.requireRevokedMint && !a.mintAuthorityRevoked) ||
    (policy.requireRevokedFreeze && !a.freezeAuthorityRevoked)
  )
    return "Market or authority limits";
  return null;
}
export function entryRisk(s: any, m: any, a: any, now = Date.now()) {
  const r = s.limits,
    p: any[] = Object.values(s.positions || {}),
    marked = p.reduce((n, x) => n + x.qty * x.mark, 0),
    equity = s.cash + marked;
  if (
    !Number.isFinite(equity) ||
    equity <= 0 ||
    p.some(
      (x) => !(x.mark > 0 && x.markAt <= now && now - x.markAt <= r.age * 1000),
    )
  )
    return "Missing or stale portfolio valuation";
  const base = Math.min(r.capital, equity);
  s.peak = Math.max(s.peak, equity);
  const veto = blocked(a, m.mint, now);
  if (veto) return veto;
  if (s.halted) return "Emergency stop";
  if (!m.timestamp || now - m.timestamp > r.age * 1000 || now < m.timestamp)
    return "Stale price";
  if (!(
    m.liquidityUsd >= policy.minLiquidity &&
    m.marketCapUsd > 0 &&
    m.marketCapUsd <= policy.maxCap &&
    m.volumeUsd >= policy.minVolume &&
    m.volumeUsd / m.marketCapUsd >= policy.minRatio
  ))
    return "Market filter";
  if (
    s.positions?.[m.mint] ||
    p.length >= r.positions ||
    now - (s.exits?.[m.mint] || 0) < r.cooldown * 1000
  )
    return "Position or cooldown limit";
  if (
    marked + r.size > (base * r.exposure) / 100 ||
    r.size > (base * r.perToken) / 100 ||
    r.size * r.stop > base * r.risk ||
    r.size > s.cash
  )
    return "Exposure or risk limit";
  if (
    s.losses >= r.losses ||
    (s.day === new Date(now).toISOString().slice(0, 10) &&
      s.daily <= (-r.capital * r.daily) / 100) ||
    equity <= s.peak * (1 - r.drawdown / 100)
  )
    return "Loss limit";
  return null;
}
