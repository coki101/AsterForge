import type { State, Agent, Launch } from "./schema";
import type { Pool } from "./economy-schema";
import { ensure, log, push } from "./engine";
import { money, risks } from "./data";
import { findPool, listing, liquid, price, fmt } from "./pools";

export function inspect(s: State, p: Pool) {
  const x = listing(s, p),
    c = p.c;
  const holders = p.bids.slice(1).filter(Boolean);
  const concentration = holders.length
    ? Math.max(...holders) / holders.reduce((v, n) => v + n, 0)
    : 1;
  const remaining = Math.max(0, p.opened + c.lock - s.time);
  const checks = [
    [
      "Available liquidity",
      Math.min(x.locked, p.depth) >= 10000,
      20,
      money(Math.min(x.locked, p.depth)) + " / $100 minimum",
    ],
    [
      "Liquidity lock",
      remaining >= 30,
      15,
      remaining + "s remaining · 30s minimum",
    ],
    [
      "Team & treasury",
      c.team + c.treasury <= 25 && (!c.team || c.vesting >= c.duration),
      15,
      c.team + c.treasury + "% combined · team vested through mining required",
    ],
    [
      "Trading fees",
      c.sell <= 5 && c.buy <= 5 && c.creator <= 5,
      15,
      [c.buy, c.sell, c.creator].join(" / ") + "% · 5% max each",
    ],
    [
      "Largest external buyer",
      concentration <= 0.45,
      15,
      holders.length
        ? (100 * concentration).toFixed(1) + "% of public purchases · 45% max"
        : "No external buyers",
    ],
    [
      "Market activity",
      holders.length >= 3 && x.volume >= 2500,
      10,
      holders.length + " buyers · " + money(x.volume) + " volume",
    ],
    [
      "Distribution limits",
      c.wallet <= 10 && c.transaction <= 5,
      10,
      c.wallet + "% wallet · " + c.transaction + "% per trade",
    ],
  ] as const;
  const score = checks.reduce((n, [, ok, points]) => n + (ok ? points : 0), 0);
  const blocked =
    !checks[0][1] ||
    !checks[3][1] ||
    c.team + c.treasury > 40 ||
    c.lock === 0 ||
    (c.team > 0 && !c.vesting);
  const verdict = !liquid(x)
    ? p.cancelled || p.opened
      ? "Closed"
      : "Pending"
    : blocked
      ? "Blocked"
      : !checks[5][1] ||
          !checks[4][1] ||
          !checks[1][1] ||
          score < s.desk.minimum
        ? "Watch"
        : "Eligible";
  return { checks, score, verdict } as const;
}
export function review(state: State, force = false) {
  const d = state.desk;
  if (!d.enabled || (!force && state.time < d.next)) return;
  d.next = state.time + 10;
  for (const x of state.projects) {
    if (!liquid(x)) continue;
    const p = findPool(state, x.id),
      r = inspect(state, p),
      old = d.reports.find((v) => v.id === p.id);
    if (force || !old || old.verdict !== r.verdict) {
      log(
        state,
        null,
        p.c.symbol + " · " + r.verdict,
        r.score +
          "/100 · " +
          (r.checks.find((v) => !v[1])?.[0] ?? "Checks passed"),
      );
      Object.assign(state.events[0], { agent: "SENTINEL", role: "Security" });
    }
    const record = {
      id: p.id,
      score: r.score,
      at: state.time,
      verdict: r.verdict,
    };
    if (old) Object.assign(old, record);
    else d.reports.push(record);
  }
}
export function eligible(s: State, p: Pool) {
  const r = s.desk.reports.find((v) => v.id === p.id);
  return (
    s.desk.enabled &&
    r?.verdict === "Eligible" &&
    s.time - r.at <= 10 &&
    inspect(s, p).verdict === "Eligible"
  );
}
export type Holding = State["desk"]["positions"][number];
export function exposure(s: State, id: number) {
  return s.desk.positions.reduce(
    (v, h) => v + (h.owner === id ? h.cost : 0),
    0,
  );
}
export function amount(x: Launch, p: Pool, lots: number) {
  const mid = price({ ...x, sold: x.sold + lots / 2 }, p.c);
  const gross = Math.round(
    ((Math.abs(lots) * p.c.supply * p.c.public) / 10000) * mid,
  );
  const fee = Math.ceil(
    (gross * ((lots > 0 ? p.c.buy : p.c.sell) + 0.05)) / 100,
  );
  return lots > 0 ? gross + fee : gross - fee;
}
export function proceeds(s: State, h: Holding) {
  const p = findPool(s, h.id);
  return amount(listing(s, p), p, -h.lots);
}
export function floating(s: State, id: number) {
  return s.desk.positions.reduce(
    (v, h) => v + (h.owner === id ? proceeds(s, h) - h.cost : 0),
    0,
  );
}
export function unwind(state: State, h: Holding, reason: string) {
  const d = state.desk,
    a = state.agents.find((t) => t.id === h.owner),
    p = findPool(state, h.id),
    x = listing(state, p);
  const index = d.positions.indexOf(h);
  ensure(a && index >= 0 && p.bids[0] === h.lots);
  const net = proceeds(state, h),
    gain = net - h.cost;
  p.bids[0] = 0;
  x.sold -= h.lots;
  x.volume += net;
  push(x.history, price(x, p.c));
  d.positions.splice(index, 1);
  a.cash += Math.min(h.cost, net);
  if (gain > 0) {
    if (a.reinvest) a.cash += gain;
    else state.reserve += gain;
  }
  a.realized += gain;
  a.loss += Math.max(0, -gain);
  a.trades++;
  a.wins += Number(gain > 0);
  state.tradeNet += gain;
  d.realized += gain;
  log(
    state,
    a,
    "Sell " + x.symbol + " · " + reason,
    fmt(h.lots) + " lots · PnL " + money(gain),
    net,
    gain,
  );
}
export function scan(state: State, aDraft: Agent) {
  const a = aDraft,
    d = state.desk,
    i = risks.indexOf(a.risk);
  const [stop, target, daily] = [
    [0.025, 0.06, 0.03],
    [0.05, 0.12, 0.06],
    [0.08, 0.2, 0.1],
  ][i];
  for (const h of [...d.positions]) {
    if (h.owner !== a.id) continue;
    const gain = proceeds(state, h) / h.cost - 1;
    const reason =
      gain <= -stop
        ? "Stop loss"
        : gain >= target
          ? "Target"
          : inspect(state, findPool(state, h.id)).verdict === "Blocked"
            ? "Risk"
            : state.time - h.opened >= 90
              ? "Time limit"
              : "";
    if (reason) unwind(state, h, reason);
  }
  if (
    !d.priority ||
    !d.enabled ||
    state.time < d.entry ||
    a.loss >= a.initial * daily ||
    d.positions.length >= 3
  )
    return;
  const used = exposure(state, a.id);
  const cap = Math.min(a.limit, a.initial);
  const budget = Math.floor(
    Math.min(
      a.cash - a.floor,
      cap * 0.65 - used,
      a.limit - used - (a.position?.cost ?? 0),
      cap * [0.08, 0.15, 0.2][i],
    ),
  );
  if (budget < 100) return;
  const candidates = state.projects
    .filter(
      (x) => x.stage === "Curve" && x.sold < 10000 && !d.visited.includes(x.id),
    )
    .map((x) => findPool(state, x.id))
    .filter((p) => eligible(state, p) && p.c.type !== "Presale")
    .sort(
      (l, r) =>
        inspect(state, r).score - inspect(state, l).score ||
        r.opened - l.opened,
    );
  for (const p of candidates) {
    const x = listing(state, p),
      c = p.c;
    const limit = Math.min(budget, Math.floor(p.depth * 0.25));
    let low = 0,
      high = Math.min(c.transaction * 100, c.wallet * 100, 10000 - x.sold, 500);
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (amount(x, p, mid) <= limit) low = mid;
      else high = mid - 1;
    }
    const lots = low,
      cost = amount(x, p, lots);
    if (cost < 100 || !lots) continue;
    const score = inspect(state, p).score;
    a.cash -= cost;
    x.sold += lots;
    p.bids[0] = lots;
    x.volume += cost;
    push(x.history, price(x, c));
    d.positions.push({ id: x.id, owner: a.id, lots, cost, opened: state.time });
    d.visited.push(x.id);
    d.entry = state.time + 10;
    log(
      state,
      a,
      "Buy " + x.symbol + " · Launchpad",
      lots + " lots · SENTINEL " + score + "/100",
      -cost,
    );
    if (x.sold >= c.target * 100) {
      x.stage = "Graduated";
      p.graduated = true;
      log(state, a, x.symbol + " graduated", "Public target reached");
    }
    return;
  }
}
export function validateDesk(s: State) {
  const d = s.desk;
  ensure(
    new Set(d.visited).size === d.visited.length &&
      new Set(d.positions.map((h) => h.id)).size === d.positions.length,
  );
  for (const h of d.positions)
    ensure(
      d.visited.includes(h.id) &&
        s.agents.some((a) => a.id === h.owner && a.role === "Trading") &&
        s.projects.some((x) => x.id === h.id && liquid(x)),
    );
  for (const p of s.economy.pools)
    ensure(p.bids[0] === (d.positions.find((h) => h.id === p.id)?.lots ?? 0));
}
