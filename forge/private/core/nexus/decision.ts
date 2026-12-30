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
  if (!t || !t.atr || t.relativeVolume == null || !t.support || !t.resistance)
    return false;
  const growth = t.relativeVolume >= cfg.minVolume,
    acc = f?.score >= cfg.minScore;
  switch (cfg.name) {
    case "ALPHA":
      return acc && growth;
    case "MOMENTUM":
      return t.breakout && growth && t.macd > t.signal && t.signal != null;
    case "WHALE":
      return f?.selected > 0 && f?.buyers >= 5 && f?.delta > 0 && !f.stale;
    case "SHIELD":
      return (
        a?.coverage >= 90 &&
        m.liquidityUsd >= 2 * policy.minLiquidity &&
        t.low === "HL" &&
        growth
      );
    case "GENESIS":
      return (
        m.createdAt > 0 &&
        at >= m.createdAt &&
        at - m.createdAt <= 86400000 &&
        growth &&
        t.breakout
      );
    case "SWING":
      return (
        t.ema50 != null &&
        t.ema20 > t.ema50 &&
        t.low === "HL" &&
        t.high === "HH"
      );
    case "CUSTOM":
      return (
        t.rsi != null &&
        t.rsi >= cfg.minRSI &&
        (cfg.join === "AND" ? growth && acc : growth || acc)
      );
    default:
      return false;
  }
}
export function decision(cfg: any, m: any, x: any, a: any, version = 1) {
  const { ta: t, flow: f, feed } = x,
    at = Date.now(),
    price = +m.priceUsd;
  const veto = blocked(a, m.mint, at);
  const bar = feed.bars.filter((b: any) => b.finalized).at(-1);
  const missing =
    !bar ||
    !["POLLING", "PARTIAL"].includes(feed.status) ||
    at - (bar.time + feed.seconds) * 1000 >
      Math.max(90000, feed.seconds * 1000) ||
    !t?.atr ||
    !t.support ||
    !t.resistance ||
    !t.relativeVolume ||
    feed.status === "DELAYED" ||
    feed.seconds < 60 ||
    feed.gaps.some((v: number) => v >= bar.time - 20 * feed.seconds) ||
    at - m.timestamp > 60000 ||
    (cfg.name === "SWING" && !["1h", "4h", "1d"].includes(feed.frame));
  const ok = !missing && match(cfg, t, f, m, a, at);
  const stop = t?.atr && t.support ? Math.min(t.support, price - t.atr) : null;
  const state = veto
    ? "BLOCKED"
    : missing || !stop || stop < 0
      ? "INSUFFICIENT_DATA"
      : price < t.support
        ? "INVALIDATED"
        : ok
          ? "BUY_SETUP"
          : t.low === "LL"
            ? "SELL_SETUP"
            : "WAIT_CONFIRMATION";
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
    confirmation: t?.resistance ?? null,
    target: stop && stop > 0 ? price + 2 * (price - stop) : null,
    liquidity: m.liquidityUsd,
    assessment: a,
    score: f?.score ?? null,
  };
}
