import { z } from "zod";
import { fail } from "../db.ts";
import * as dbc from "@meteora-ag/dynamic-bonding-curve-sdk";
const integer = z.number().int();
const link = z
  .union([
    z.literal(""),
    z
      .string()
      .url()
      .startsWith("https://")
      .max(200)
      .refine((v) => !new URL(v).username && !new URL(v).password),
  ])
  .default("");
export const schema = z.object({
  name: z
    .string()
    .trim()
    .max(32)
    .refine((v) => Buffer.byteLength(v) <= 32),
  symbol: z.string().regex(/^[A-Z0-9]{0,10}$/),
  rewardDays: integer.min(0).max(3650).default(30),
  rewardCliff: integer.min(0).max(3650).default(0),
  sector:z.string().trim().max(60).optional(),
  description: z.string().max(1000).default(""),
  image: link,
  website: link,
  uri: link,
  community: link,
  supply: z.string().regex(/^[1-9]\d{0,13}$/),
  decimals: integer.min(6).max(9),
  migration: integer.min(1).max(44),
  team: integer.min(0).max(20),
  target: integer.min(1).max(1000000),
  fee: integer.min(25).max(500),
  cliff: integer.min(0).max(3650),
  periods: integer.min(1).max(120),
  schedule: z.string().datetime().optional(),
  project: z.string().uuid().optional(),
}).refine(p=>p.rewardCliff<=p.rewardDays, "HELIOS cliff must not exceed the final unlock day");
export type Plan = z.infer<typeof schema>;
const n = (x: { toString(): string }) => BigInt(x.toString());
export function calculate(input: unknown) {
  const p = schema.parse(input),
    unit = 10n ** BigInt(p.decimals),
    total = BigInt(p.supply) * unit;
  if (total >= 2n ** 64n || total % 10n)
    fail(422, "Supply must fit u64 and support exact tenths");
  const helios = total / 10n,
    team = (total * BigInt(p.team)) / 100n,
    migration = (total * BigInt(p.migration)) / 100n,
    curve = total - team - migration - helios;
  if (curve <= migration || team % BigInt(p.periods))
    fail(
      422,
      "Curve must exceed migration. Vesting periods must divide team units exactly.",
    );
  const allocations = {
    curve: String(curve),
    migration: String(migration),
    helios: String(helios),
    team: String(team),
  };
  const vesting = Array.from({ length: p.team ? p.periods : 0 }, (_, i) => ({
    daysAfterMigration: p.cliff + 30 * (i + 1),
    raw: String(team / BigInt(p.periods)),
  }));
  const base = {
    total: String(total),
    allocations,
    vesting,
    official: false,
    execution: false,
    reference: "Fixed pre and post migration supply",
    fundedRaw: null,
  };
  if (helios % unit || team % unit)
    return {
      ...base,
      warning: "DBC profile requires whole tokens for leftover and vesting.",
    };
  try {
    const config = dbc.buildCurve({
      token: {
        tokenType: 0,
        tokenBaseDecimal: p.decimals,
        tokenQuoteDecimal: 9,
        tokenAuthorityOption: 1,
        totalTokenSupply: Number(p.supply),
        leftover: Number(helios / unit),
      },
      fee: {
        baseFeeParams: {
          baseFeeMode: 0,
          feeSchedulerParam: {
            startingFeeBps: p.fee,
            endingFeeBps: p.fee,
            numberOfPeriod: 0,
            totalDuration: 0,
          },
        },
        dynamicFeeEnabled: false,
        collectFeeMode: 0,
        creatorTradingFeePercentage: 0,
        poolCreationFee: 0,
        enableFirstSwapWithMinFee: false,
      },
      migration: {
        migrationOption: 1,
        migrationFeeOption: 0,
        migrationFee: { feePercentage: 0, creatorFeePercentage: 0 },
      },
      liquidityDistribution: {
        partnerPermanentLockedLiquidityPercentage: 0,
        partnerLiquidityPercentage: 0,
        creatorPermanentLockedLiquidityPercentage: 100,
        creatorLiquidityPercentage: 0,
      },
      lockedVesting: {
        totalLockedVestingAmount: Number(team / unit),
        numberOfVestingPeriod: p.team ? p.periods : 0,
        cliffUnlockAmount: 0,
        totalVestingDuration: p.team ? p.periods * 2592000 : 0,
        cliffDurationFromMigrationTime: p.team ? p.cliff * 86400 : 0,
      },
      activationType: 0,
      percentageSupplyOnMigration: p.migration,
      migrationQuoteThreshold: p.target,
    });
    const {
      sqrtStartPrice: start,
      migrationQuoteThreshold: q,
      curve: segments,
      tokenSupply: s,
    } = config;
    if (
      !s ||
      n(s.preMigrationTokenSupply) !== total ||
      n(s.postMigrationTokenSupply) !== total ||
      n(q) !== BigInt(p.target) * 1000000000n
    )
      throw Error();
    const end = dbc.getMigrationThresholdPrice(q, start, segments);
    const sold = n(dbc.getBaseTokenForSwap(start, end, segments)),
      lp = n(
        dbc.getMigrationBaseToken(
          q,
          end,
          1,
          config.migratedPoolFee.collectFeeMode,
        ),
      );
    const locked = n(dbc.getTotalVestingAmount(config.lockedVesting));
    const remaining = total - sold - lp - locked;
    const prices = Array.from({ length: 21 }, (_, i) => {
      const sqrt = i
        ? n(dbc.getMigrationThresholdPrice(q.muln(i).divn(20), start, segments))
        : n(start);
      return String((sqrt * sqrt * unit * 1000000000000n) / (1n << 128n));
    });
    return {
      ...base,
      config,
      model: {
        prices,
        priceUnit: "10^-21 SOL per token",
        soldRaw: String(sold),
        migrationRaw: String(lp),
        lockedRaw: String(locked),
        residualBeforeFeesRaw: String(remaining),
        differenceRaw: String(remaining - helios),
        matched:
          remaining === helios &&
          locked === team &&
          lp === migration &&
          sold === curve,
      },
    };
  } catch {
    return {
      ...base,
      warning:
        "Unsupported DBC parameters. Change supply, vesting or migration.",
    };
  }
}
export function review(input: unknown) {
  const { config, ...result } = calculate(input) as ReturnType<
    typeof calculate
  > & { config?: unknown };
  return {
    ...result,
    blockers: [
      "HELIOS net receipt not proven",
      "Financial execution disabled",
      ...(!config ? ["No DBC configuration"] : []),
    ],
  };
}
