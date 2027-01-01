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
  const ver = "1.2",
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
    r.info &&
    a.length >= 2 &&
    a.slice(0, 2).every((x: any) => x.status !== "UNKNOWN");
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
  const required = {
    score,
    liquidity: m.liquidity,
    marketCap: m.marketCap,
    volume: m.volume?.h24,
    ratio: v.volumeToCap,
    concentration: d?.adjusted.top10,
    mint: r.info?.mintAuthority === null ? true : r.info?.mintAuthority,
    freeze: r.info?.freezeAuthority === null ? true : r.info?.freezeAuthority,
  };
  const missing = Object.entries(required)
    .filter(
      ([, v]) => v == null || (typeof v === "number" && !Number.isFinite(v)),
    )
    .map(([k]) => k);
  const reasons = [
    ...missing.map((k) => "MISSING_" + k),
    ...critical.map((x: any) => "CRITICAL_" + x.name),
    ...a
      .filter(
        (x: any) =>
          x.status === "HIGH" ||
          (x.status === "UNKNOWN" && x.name !== "Metadata update authority"),
      )
      .map((x: any) => "REVIEW_" + x.name),
    ...(score != null && score < policy.minScore ? ["SCORE"] : []),
    ...(m.liquidity != null && m.liquidity < policy.minLiquidity
      ? ["LIQUIDITY"]
      : []),
    ...(m.marketCap != null && (m.marketCap <= 0 || m.marketCap > policy.maxCap)
      ? ["MARKET_CAP"]
      : []),
    ...(m.volume?.h24 != null && m.volume.h24 < policy.minVolume
      ? ["VOLUME"]
      : []),
    ...(v.volumeToCap != null && v.volumeToCap < policy.minRatio
      ? ["VOLUME_RATIO"]
      : []),
    ...(policy.requireRevokedMint && r.info?.mintAuthority
      ? ["MINT_AUTHORITY"]
      : []),
    ...(policy.requireRevokedFreeze && r.info?.freezeAuthority
      ? ["FREEZE_AUTHORITY"]
      : []),
  ];
  const executionPolicy = critical.length
    ? "BLOCKED"
    : missing.length
      ? "INSUFFICIENT_DATA"
      : reasons.some((x) => x.startsWith("REVIEW_")) || score! < 70
        ? "RESTRICTED"
        : reasons.length
          ? "WATCH"
          : "ELIGIBLE";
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
    exclusionReasons: reasons,
    missing,
    dataAvailability: categories.map(({ name, status }) => ({ name, status })),
    confidence: missing.length
      ? "INSUFFICIENT"
      : coverage === 100 && d?.reconciled
        ? "HIGH"
        : d?.reconciled
          ? "MODERATE"
          : "LOW",
    creator: r.creator.curveCreator ?? null,
    liquidityRisk: categories[1],
    concentrationRisk: categories[2],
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

// Use the first eligible pair per mint to avoid overweighting popular tokens.
export async function outcomes(db: import("pg").Pool) {
  const result = await db.query(`with sample as materialized (
select mint,observed,data#>>'{market,pair}' pair,(data#>>'{market,liquidity}')::numeric usd,(data#>>'{score,score}')::int score
from aster.sentinel_reports where data#>>'{score,methodologyVersion}'='1.2'
), pairs as (
select distinct on (a.mint) a.mint,a.score,b.usd<=a.usd*0.5 loss
from sample a join sample b using(mint,pair)
where a.score is not null and a.usd>0 and b.usd>=0 and b.observed between a.observed+interval '24 hours' and a.observed+interval '48 hours'
order by a.mint,a.observed,b.observed)
select case when score>=90 then '90–100' when score>=83 then '83–89' when score>=70 then '70–82' when score>=50 then '50–69' else '0–49' end band,count(*)::int mints,count(*) filter(where loss)::int drops
from pairs group by 1 order by 1`);
  return {
    methodology: "1.2",
    outcome:
      "First matched observation 24–48 hours later with at least 50% less USD liquidity in the same pair. One pair of reports per mint. Missing follow-ups excluded. Descriptive only, subject to selection bias.",
    bands: result.rows,
    matchedMints: result.rows.reduce((n, x) => n + x.mints, 0),
  };
}

// Virtual pools have no on-chain mint or external authority report.
export function poolRisk(depth:number,observed:number,now:number,price:number,atr:number|null,count:number,lastBar:number){
 if(!Number.isFinite(observed)||observed>now||now-observed>120000||now/1000-lastBar>180)return "Stale or missing trades"
 if(!Number.isFinite(depth)||depth<5000e6)return "Pool depth below $5k"
 if(count<35||atr===null)return "Requires 35 closed minutes of trading"
 if(!Number.isFinite(price)||price<=0||!Number.isFinite(atr)||atr>price*.08)return "Invalid price or excessive volatility"
 return null
}
