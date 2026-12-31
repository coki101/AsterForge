import { matchesSetup, readSetup } from "./technical.ts";
import { z } from "zod";
import { blocked } from "./risk.ts";
import { policy } from "../sentinel/risk.ts";
export const names = [
  "ALPHA",
  "MOMENTUM",
  "WHALE",
  "SHIELD",
  "GENESIS",
  "SWING",
  "CUSTOM",
] as const;
export const strategy = z.object({
  name: z.enum(names).default("ALPHA"),
  minScore: z.number().min(55).max(100).default(70),
  minVolume: z.number().positive().max(100).default(1.2),
  minRSI: z.number().min(0).max(100).default(50),
  join: z.enum(["AND", "OR"]).default("AND"),
});
export function match(cfg: any, t: any, f: any, m: any, a: any, at: number) {
  return matchesSetup(cfg, t, f, m, a, at, policy.minLiquidity);
}
export function decision(cfg: any, m: any, x: any, a: any, version = 1) {
  const { flow: f, feed } = x,
    at = Date.now(),
    price = +m.priceUsd;
  const veto = blocked(a, m.mint, at);
  const setup = readSetup(cfg, m, x, a, at, policy.minLiquidity);
  const { missing, stop } = setup;
  const state = veto ? "BLOCKED" : setup.state;
  return {
    mint: m.mint,
    pool: m.poolAddress,
    frame: feed.frame,
    strategy: cfg,
    version,
    state,
    price,
    at,
    expiresAt: Math.min(at + 60000, Date.parse(a?.expiresAt) || at + 60000),
    reason:
      veto ||
      (missing
        ? "Need continuous closed candles and compatible timeframe"
        : state === "BUY_SETUP"
          ? cfg.name + " criteria met"
          : "Waiting for confirmation or structure change"),
    stop,
    confirmation: setup.confirmation,
    target: setup.target,
    liquidity: m.liquidityUsd,
    assessment: a,
    score: f?.score ?? null,
  };
}
