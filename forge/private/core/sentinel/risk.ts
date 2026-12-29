import { env } from "../db.ts";
const setting = (k: string, d: number) =>
  env["SENTINEL_DEFAULT_" + k]?.trim() &&
  Number.isFinite(+env["SENTINEL_DEFAULT_" + k]!)
    ? +env["SENTINEL_DEFAULT_" + k]!
    : d;
export const policy = {
  minScore: setting("MIN_SCORE", 83),
  minLiquidity: setting("MIN_LIQUIDITY_USD", 250000),
  maxCap: setting("MAX_MARKET_CAP_USD", 5000000),
  minVolume: setting("MIN_VOLUME_24H_USD", 50000),
  minRatio: setting("MIN_VOLUME_MC_RATIO", 0.3),
  requireRevokedMint: env.SENTINEL_REQUIRE_REVOKED_MINT !== "false",
  requireRevokedFreeze: env.SENTINEL_REQUIRE_REVOKED_FREEZE !== "false",
};
export function risk(r: any) {
  const {
    market: m,
    distribution: d,
    authorities: a,
    volume: v,
    liquidity: l,
  } = r;
  const ver = "1.1",
    critical = a.filter((x: any) => x.status === "CRITICAL"),
    warnings = a.filter((x: any) => ["HIGH", "WARNING"].includes(x.status));
  const mark = (name: string, reason: string, high = true) =>
    (high ? critical : warnings).push({
      name,
      reason,
      observedAt: r.observedAt,
      status: high ? "CRITICAL" : "WARNING",
    });
  if (m.liquidity != null && m.liquidity < 10000)
    mark("Thin liquidity", "Leading pair below $10,000");
  if (l.deltaPct != null && l.deltaPct <= -50)
    mark(
      "Liquidity decline",
      "Leading pair lost at least half its USD liquidity. Cause unknown.",
    );
  if (l.largestShare > 0.9)
    mark(
      "Single pool dependency",
      "Over 90% of reported pool liquidity",
      false,
    );
  const max = r.holders?.find(
    (x: any) => !x.infrastructure && x.role !== "Off-curve",
  )?.percent;
  if (max >= 50)
    mark(
      "Concentration",
      "One unclassified on-curve owner holds ≥50%. Custody unknown.",
    );
  const connected = r.clusters.filter(
    (x: any) =>
      x.samplePercent != null &&
      x.members.filter((k: string) =>
        r.holders?.some((h: any) => h.owner === k),
      ).length >= 2,
  );
  const group = connected.length
    ? Math.max(...connected.map((x: any) => x.samplePercent))
    : null;
  if (group != null && group >= 25)
    mark(
      "Connected balances",
      "Connected sample ≥25%. Common control unproven.",
      false,
    );
  const early = r["early-buyers"];
  const exposure = r.creator.observedPosition?.percent ?? null;
  const categories: any[] = [];
  function rule(
    name: string,
    weight: number,
    points: number | null,
    reason: string,
  ) {
    categories.push({
      name,
      weight,
      points,
      reason,
      status: points == null ? "UNKNOWN" : "OBSERVED",
    });
  }
  const authorities =
    r.info && a.slice(0, 2).every((x: any) => x.status !== "UNKNOWN");
  rule(
    "Authorities",
    20,
    authorities
      ? Math.max(
          0,
          20 -
            a.filter((x: any) => x.status === "CRITICAL").length * 10 -
            a.filter((x: any) => x.status === "HIGH").length * 5 -
            a.filter((x: any) => x.status === "WARNING").length * 2,
        )
      : null,
    "−10 critical, −5 high, −2 warning. Unknown extensions remain unverified.",
  );
  rule(
    "Liquidity",
    20,
    m.liquidity == null
      ? null
      : Math.max(
          0,
          (m.liquidity >= 250000
            ? 20
            : m.liquidity >= 50000
              ? 12
              : m.liquidity >= 10000
                ? 6
                : 0) - (l.largestShare > 0.9 ? 3 : 0),
        ),
    "Leading pair $10k / $50k / $250k. −3 if over 90% in one pool.",
  );
  rule(
    "Holders",
    15,
    d?.adjusted.top10 == null
      ? null
      : d.adjusted.top10 >= 70
        ? 0
        : d.adjusted.top10 >= 40
          ? 7
          : 15,
    "Adjusted sample top 10. Thresholds 40% and 70%.",
  );
  rule(
    "Relationships",
    15,
    group == null ? null : group >= 40 ? 0 : group >= 20 ? 7 : 15,
    "Largest connected sample. Thresholds 20% and 40%.",
  );
  rule(
    "Launch",
    10,
    early?.trades.length >= 3
      ? early.pattern === "MODERATE_CORRELATION"
        ? 2
        : early.pattern === "LOW_CORRELATION"
          ? 5
          : 10
      : null,
    "At least three inferred early acquisitions. −5 for same-slot groups, −8 with shared sender.",
  );
  rule(
    "Creator",
    10,
    exposure != null && r.creator.previouslyObservedCurves?.length
      ? exposure >= 20
        ? 0
        : exposure >= 5
          ? 5
          : 10
      : null,
    "Prior curve observed and current curve creator exposure 5% / 20%.",
  );
  rule(
    "Volume quality",
    10,
    (
      {
        BROAD_PARTICIPATION: 10,
        MIXED_ACTIVITY: 7,
        CONCENTRATED_ACTIVITY: 3,
        SUSPICIOUS_PATTERNS: 0,
      } as any
    )[v.quality] ?? null,
    "Signed flow sample, at least four inferred trades.",
  );
  const coverage = categories.reduce(
    (n, x) => n + (x.points == null ? 0 : x.weight),
    0,
  );
  const score =
    coverage >= 70 &&
    d?.covered >= 10 &&
    categories.slice(0, 3).every((x) => x.points != null)
      ? categories.reduce((n, x) => n + (x.points ?? 0), 0)
      : null;
  const classification = critical.length
    ? "CRITICAL FLAGS"
    : score == null
      ? "INSUFFICIENT DATA"
      : score >= 90
        ? "LOWER OBSERVED RISK"
        : score >= 83
          ? "MODERATE-LOW OBSERVED RISK"
          : score >= 70
            ? "MODERATE RISK"
            : score >= 50
              ? "HIGH RISK"
              : "VERY HIGH RISK";
  const amount = (x: any) => (x == null ? null : String(x));
  const executionPolicy = critical.length
    ? "BLOCKED"
    : score == null || m.marketCap == null || v.volumeToCap == null
      ? "INSUFFICIENT_DATA"
      : a.some(
            (x: any) =>
              x.status === "HIGH" ||
              (x.status === "UNKNOWN" &&
                x.name !== "Metadata update authority"),
          )
        ? "RESTRICTED"
        : score < 70
          ? "RESTRICTED"
          : score >= policy.minScore &&
              m.liquidity >= policy.minLiquidity &&
              m.marketCap <= policy.maxCap &&
              m.volume.h24 >= policy.minVolume &&
              v.volumeToCap >= policy.minRatio &&
              (!policy.requireRevokedMint || r.info.mintAuthority === null) &&
              (!policy.requireRevokedFreeze || r.info.freezeAuthority === null)
            ? "ELIGIBLE"
            : "WATCH";
  r.flags = [...critical, ...warnings];
  r.score = {
    score,
    observedPoints: categories.reduce((n, x) => n + (x.points ?? 0), 0),
    unknownWeight: 100 - coverage,
    classification,
    coverage,
    criticalFlags: critical,
    warnings,
    categories,
    methodologyVersion: ver,
    requirements:
      "At least 70 weighted coverage, permissions, liquidity, top 10 and 10% supply sampled.",
    evaluatedAt: r.observedAt,
  };
  r.assessment = {
    mint: r.mint,
    ...r.score,
    liquidityUsd: amount(m.liquidity),
    marketCapUsd: amount(m.marketCap),
    volume24hUsd: amount(m.volume?.h24),
    holderConcentration: d?.adjusted.top10 ?? null,
    relatedHolderConcentration: group,
    mintAuthorityRevoked: authorities ? r.info.mintAuthority === null : null,
    freezeAuthorityRevoked: authorities
      ? r.info.freezeAuthority === null
      : null,
    developerExposure: exposure,
    volumeQuality: v.quality,
    executionPolicy,
    expiresAt: new Date(Date.parse(r.observedAt) + 60000).toISOString(),
    genesis: critical.length
      ? "RESTRICTED"
      : score == null
        ? "INSUFFICIENT_DATA"
        : "PENDING_REVIEW",
    helios: {
      distribution: d?.raw,
      curveComplete: r.launch?.complete ?? null,
      reviewRequired: true,
    },
  };
}
