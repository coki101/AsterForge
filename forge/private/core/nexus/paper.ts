import { entryRisk } from "./risk.ts";
import { policy } from "../sentinel/risk.ts";
export function reset(s: any) {
  Object.assign(s, {
    cash: s.limits.capital,
    positions: {},
    peak: s.limits.capital,
    exits: {},
    daily: 0,
    losses: 0,
    realized: 0,
    trades: 0,
    fees: 0,
    openedAt: Date.now(),
  });
}
export function exitReason(p: any, m: any, r: any) {
  if (
    !p ||
    p.pool !== m.poolAddress ||
    !(
      m.timestamp > p.at &&
      m.timestamp > (p.atLastSale || 0) &&
      m.timestamp >= p.markAt &&
      m.timestamp <= Date.now() &&
      Date.now() - m.timestamp <= r.age * 1000 &&
      +m.priceUsd > 0 &&
      Number.isFinite(+m.priceUsd)
    )
  )
    return null;
  const price = +m.priceUsd;
  p.mark = price;
  p.markAt = m.timestamp;
  p.high = Math.max(p.high ?? p.price, price);
  if (r.trailingPct > 0)
    p.stop = Math.max(p.stop, p.high * (1 - r.trailingPct / 100));
  if (
    r.breakEvenTriggerPct > 0 &&
    p.high >= p.price * (1 + r.breakEvenTriggerPct / 100)
  ) {
    const net = 1 - (r.impactBps + r.slippageBps + r.feeBps) / 10000;
    const floor = p.cost / (p.qty * net);
    if (price >= floor) p.stop = Math.max(p.stop, floor);
  }
  if (+m.priceUsd <= p.stop) return "Stop loss";
  if (+m.priceUsd >= p.target) return "Take profit";
  if (m.timestamp - p.at >= r.duration * 60000) return "Time limit";
  if (m.liquidityUsd != null && m.liquidityUsd < policy.minLiquidity)
    return "Liquidity decline";
  return null;
}
export function fill(
  s: any,
  m: any,
  a: any,
  signal: any,
  reason: string,
  fraction = 1,
) {
  const { mint, poolAddress: pool } = m,
    price = +m.priceUsd,
    at = Date.now(),
    p = s.positions?.[mint],
    r = s.limits;
  const buy = reason === "Entry",
    side = buy ? "BUY" : "SELL";
  const common = {
    mint,
    pool,
    price,
    at,
    side,
    reason,
    markAt: m.timestamp,
    reportId: a?.reportId,
    signalAt: signal?.at,
    strategy: signal?.strategy ?? p?.strategy,
  };
  const reject = (error: string) => ({ ...common, status: "REJECTED", error });
  if (
    s.cash == null ||
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isFinite(m.timestamp) ||
    !Number.isFinite(+m.liquidityUsd) ||
    !Number.isFinite(fraction) ||
    fraction <= 0 ||
    fraction > 1 ||
    !(m.liquidityUsd > 0) ||
    at - m.timestamp > r.age * 1000 ||
    at < m.timestamp
  )
    return reject("Missing current mark or liquidity");
  if (buy) {
    const veto = entryRisk(s, m, a);
    if (veto) return reject(veto);
    if (
      signal?.state !== "BUY_SETUP" ||
      signal.mint !== mint ||
      signal.pool !== pool ||
      signal.expiresAt <= at ||
      signal.at >= m.timestamp ||
      signal.version !== s.version ||
      !(price > signal.stop && price < signal.target)
    )
      return reject("Need an active setup and a subsequent mark in range");
  } else if (
    !p ||
    p.pool !== pool ||
    Math.max(p.at, p.atLastSale || 0) >= m.timestamp ||
    p.markAt > m.timestamp
  )
    return reject("Need a later price from the original pool");
  const usd = buy ? r.size : p.qty * fraction * price,
    impactBps = (20000 * usd) / m.liquidityUsd;
  if (impactBps > r.impactBps) return reject("Estimated price impact limit");
  const expenses = (usd * (impactBps + r.slippageBps + r.feeBps)) / 10000;
  const qty = buy ? (usd - expenses) / price : p.qty * fraction;
  if (!Number.isFinite(qty) || qty <= 0) return reject("Invalid fill");
  let pnl = null;
  if (buy) {
    s.cash -= usd;
    s.positions[mint] = {
      mint,
      pool,
      at,
      cost: usd,
      qty,
      price,
      mark: price,
      markAt: m.timestamp,
      stop: price * (1 - r.stop / 100),
      target: price * (1 + r.target / 100),
      strategy: signal.strategy,
      version: signal.version,
    };
  } else {
    const day = new Date(at).toISOString().slice(0, 10);
    if (day !== s.day) {
      s.daily = 0;
      s.day = day;
    }
    const cost = p.cost * fraction;
    pnl = usd - expenses - cost;
    s.cash += usd - expenses;
    s.realized += pnl;
    s.daily += pnl;
    s.losses = pnl < 0 ? s.losses + 1 : 0;
    s.trades++;
    p.cost -= cost;
    p.qty -= qty;
    p.atLastSale = at;
    if (fraction === 1) {
      delete s.positions[mint];
      s.exits[mint] = at;
    }
    s.peak = Math.max(s.peak, r.capital + s.realized);
  }
  s.fees += expenses;
  return {
    ...common,
    status: "VIRTUAL_FILL",
    qty,
    usd,
    pnl,
    expenses,
    impactBps,
    feeBps: r.feeBps,
    slippageBps: r.slippageBps,
  };
}
