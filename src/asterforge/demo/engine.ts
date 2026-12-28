import {
  roles,
  names,
  strategies,
  risks,
  categories,
  money,
  usd,
  markets,
  intervals,
  periods,
} from "./data";
import { advance, history, indicators, last, random } from "./market";
import {
  schema,
  type State,
  type Agent,
  type Rig,
  type Launch,
} from "./schema";
export type { Agent, State, Launch } from "./schema";
export const profiles = [
  [0.005, 0.2, 0.02, 0.04, 0.03],
  [0.01, 0.4, 0.04, 0.08, 0.06],
  [0.02, 0.65, 0.07, 0.14, 0.1],
];
export function ensure(
  condition: unknown,
  message = "Invalid simulation state",
): asserts condition {
  if (!condition) throw Error(message);
}
export function rig(): Rig {
  return {
    power: 32,
    temp: 32,
    wear: 0,
    enabled: true,
    until: 0,
    seconds: 0,
    sats: 0,
  };
}
export function template(i: number, cash = 100000): Agent {
  return {
    id: 0,
    name: names[i],
    role: roles[i],
    avatar: names[i],
    asset: "SOL",
    risk: "Balanced",
    strategy: strategies[i][i === 1 ? 1 : 0],
    status: "Active",
    task: "Initializing",
    frequency: 5,
    reinvest: false,
    limit: cash,
    floor: 0,
    cash,
    initial: cash,
    next: 0,
    position: null,
    realized: 0,
    trades: 0,
    wins: 0,
    day: 0,
    loss: 0,
    rigs: i === 1 ? Array.from({ length: 4 }, rig) : [],
    sats: 0,
    unpaid: 0,
    earned: 0,
    energy: 0,
    spent: 0,
    elapsed: 0,
    fees: 0,
    history: [],
    rewardHistory: [],
  };
}
export const push = (list: number[], v: number) => {
  list.push(v);
  if (list.length > 64) list.shift();
};
export function log(
  sDraft: State,
  a: Agent | null,
  title: string,
  detail = "",
  amount = 0,
  delta = 0,
  price = 0,
) {
  const s = sDraft;
  s.events.unshift({
    id: ++s.seq,
    at: s.time,
    owner: a?.id ?? 0,
    agent: a?.name ?? "Treasury",
    role: a?.role ?? "Treasury",
    title,
    detail,
    amount,
    delta,
    price,
    asset: a?.asset ?? "",
  });
  if (s.events.length > 400) s.base += s.events.pop()!.delta;
}
export function activity(s: State, aDraft: Agent, task: string) {
  const a = aDraft;
  if (a.task !== task) {
    a.task = task;
    log(s, a, task, a.strategy);
  }
}
export function running(s: State, a: Agent) {
  return !s.paused && a.status === "Active";
}
export function rate(s: State, a: Agent, r: Rig) {
  return running(s, a) && r.enabled && s.time >= r.until
    ? r.power * ([0.75, 1, 1.25][strategies[1].indexOf(a.strategy)] ?? 1)
    : 0;
}
export function hash(s: State, a: Agent) {
  return a.rigs.reduce((n, r) => n + rate(s, a, r), 0);
}
export const curve = (units: number) =>
  Math.round(5 * units + 0.0005 * units * units);
export const quote = (p: Launch) => (5 + 0.001 * p.sold) / 100;
export const mark = (p: Launch) => curve(p.sold) - curve(p.sold - p.held);
export const value = (s: State, a: Agent) =>
  a.position ? Math.round(a.position.units * last(s, a.asset) * 100) : 0;
export const pnl = (s: State, a: Agent) =>
  a.realized + value(s, a) - (a.position?.cost ?? 0);
export function holdings(s: State, a: Agent) {
  return (
    a.cash +
    a.unpaid +
    value(s, a) +
    s.projects.reduce(
      (n, p) => n + (p.owner === a.id ? p.locked + mark(p) : 0),
      0,
    )
  );
}
export function stats(s: State) {
  let book = s.reserve,
    hashrate = 0,
    active = 0,
    floating = 0,
    trading = s.tradeNet,
    locked = 0;
  for (const a of s.agents) {
    book += a.cash + a.unpaid + (a.position?.cost ?? 0);
    hashrate += hash(s, a);
    if (running(s, a)) active++;
    const gain = value(s, a) - (a.position?.cost ?? 0);
    floating += gain;
    trading += gain;
  }
  for (const p of s.projects) {
    book += p.locked + p.invested;
    locked += p.locked;
    floating += mark(p) - p.invested;
  }
  return {
    book,
    total: book + floating,
    hashrate,
    active,
    floating,
    trading,
    locked,
  };
}
export function reconcile(s: State) {
  const { book } = stats(s);
  ensure(
    Number.isSafeInteger(book) &&
      book === 2500000 + s.mineNet + s.launchNet + s.tradeNet &&
      book === s.base + s.events.reduce((n, e) => n + e.delta, 0),
    "Ledger mismatch",
  );
  ensure(s.reserve >= 0 && s.agents.every((a) => a.cash >= 0 && a.unpaid >= 0));
}
export function restore(raw: unknown) {
  const s = schema.parse(raw);
  reconcile(s);
  const ids = [...s.agents, ...s.projects, ...s.events].map((x) => x.id);
  ensure(new Set(ids).size === ids.length && ids.every((id) => id <= s.seq));
  ensure(
    s.events.every(
      (e, i) => e.at <= s.time && (!i || e.id < s.events[i - 1].id),
    ),
  );
  for (const asset of markets)
    for (const p of intervals) {
      const bars = s.prices[asset][p];
      ensure(
        bars.length >= 60 &&
          bars.at(-1)!.time === s.time - (s.time % periods[p]) &&
          bars.every(
            (b, i) =>
              b.time % periods[p] === 0 &&
              (!i || b.time - bars[i - 1].time === periods[p]) &&
              b.close < 1e8 &&
              b.close > 0.01,
          ),
      );
    }
  ensure(
    new Set(s.agents.map((a) => a.name.toLowerCase())).size === s.agents.length,
  );
  for (const a of s.agents) {
    ensure(
      a.earned === Math.floor((a.sats * 65000) / 1e6) && a.unpaid <= a.earned,
    );
    ensure(
      !a.position ||
        Math.abs(
          a.position.units * a.position.entry * 100 - a.position.cost * 0.999,
        ) < 0.1,
    );
    ensure(a.role !== "Mining" || a.rigs.length > 0);
  }
  for (const a of s.agents)
    ensure(a.wins <= a.trades && (!a.position || a.position.units < 1e9));
  for (const p of s.projects)
    ensure(
      ((!p.held && !p.locked) ||
        s.agents.some((a) => a.id === p.owner && a.role === "Launchpad")) &&
        (!p.invested || p.held),
    );
  return s;
}
export function transfer(
  sDraft: State,
  fromDraft: Agent | null,
  toDraft: Agent | null,
  cents: number,
) {
  const to = toDraft;
  const s = sDraft;
  const from = fromDraft;
  ensure(
    Number.isSafeInteger(cents) &&
      cents > 0 &&
      from !== to &&
      cents <= (from?.cash ?? s.reserve),
    "Check available balance and destination",
  );
  if (from) from.cash -= cents;
  else s.reserve -= cents;
  if (to) to.cash += cents;
  else s.reserve += cents;
  log(
    s,
    from ?? to,
    "Transfer",
    (from?.name ?? "Reserve") + " → " + (to?.name ?? "Reserve"),
    cents,
  );
}
function income(sDraft: State, aDraft: Agent, cents: number) {
  const s = sDraft;
  const a = aDraft;
  if (a.reinvest) a.cash += cents;
  else s.reserve += cents;
}
export function close(sDraft: State, aDraft: Agent, why: string) {
  const s = sDraft;
  const a = aDraft;
  const pos = a.position;
  if (!pos) return;
  const price = last(s, a.asset) * 0.9995,
    net = Math.round(pos.units * price * 100 * 0.999),
    gain = net - pos.cost;
  a.trades++;
  a.wins += Number(gain > 0);
  a.loss += Math.max(0, -gain);
  a.realized += gain;
  s.tradeNet += gain;
  a.cash += Math.min(net, pos.cost);
  income(s, a, Math.max(0, gain));
  a.position = null;
  a.next = s.time + 30;
  a.task = why;
  log(
    s,
    a,
    "Sell " + a.asset + " · " + why,
    usd(price) + " · PnL " + money(gain),
    net,
    gain,
    price,
  );
}
function trade(s: State, aDraft: Agent) {
  const a = aDraft;
  const [risk, cap, sl, tp, daily] = profiles[risks.indexOf(a.risk)],
    price = last(s, a.asset),
    pos = a.position;
  if (a.day !== Math.floor(s.time / 86400)) {
    a.day = Math.floor(s.time / 86400);
    a.loss = 0;
  }
  if (pos) {
    pos.peak = Math.max(pos.peak, price);
    pos.stop = Math.max(pos.stop, pos.peak * (1 - sl));
    if (
      price <= pos.stop ||
      price >= pos.target ||
      a.loss + pos.cost - value(s, a) >= a.initial * daily
    )
      close(s, a, price >= pos.target ? "Take profit" : "Risk stop");
    else if (a.strategy === "DCA" && s.time >= a.next) {
      const size = Math.floor(
        Math.min(
          a.cash,
          a.initial * 0.05,
          a.limit - pos.cost,
          cap * a.initial - pos.cost,
          (a.initial * risk) / (sl + 0.002) - pos.cost,
        ),
      );
      a.next = s.time + 60;
      if (size >= 100) {
        const fill = price * 1.0005;
        a.cash -= size;
        pos.units += (size * 0.999) / (fill * 100);
        pos.cost += size;
        pos.entry = (pos.cost * 0.999) / (pos.units * 100);
        pos.stop = Math.max(pos.stop, pos.entry * (1 - sl));
        pos.target = pos.entry * (1 + tp);
        log(
          s,
          a,
          "Buy " + a.asset + " · DCA",
          usd(fill) + " · " + money(size),
          -size,
          0,
          fill,
        );
      }
    } else a.task = "Monitoring " + a.asset;
    return;
  }
  if (a.loss >= a.initial * daily) {
    a.status = "Paused";
    activity(s, a, "Daily loss limit");
    return;
  }
  if (s.time < a.next) return;
  const bars = s.prices[a.asset]["1m"];
  if (bars.length < 51) {
    activity(s, a, "Collecting market data");
    return;
  }
  const m = indicators(bars);
  const triggers = [
    m.change > 0 && m.macd > m.signal,
    m.rsi < 36 && price < m.ema20,
    m.ema9 > m.ema20 && m.ema20 > m.ema50,
    price > m.high && bars.at(-1)!.volume > bars.at(-2)!.volume,
    true,
  ];
  const i = strategies[0].indexOf(a.strategy);
  if (!triggers[i]) {
    activity(s, a, "Scanning " + a.asset);
    return;
  }
  const cost = Math.floor(
    Math.min(
      a.cash * cap,
      a.limit,
      (a.cash * risk) / (sl + 0.002),
      a.cash * (i === 4 ? 0.1 : 1),
    ),
  );
  if (cost < 100) {
    a.status = "Paused";
    activity(s, a, "Insufficient balance");
    return;
  }
  const entry = price * 1.0005;
  a.cash -= cost;
  a.position = {
    entry,
    peak: entry,
    units: (cost * 0.999) / (entry * 100),
    cost,
    stop: entry * (1 - sl),
    target: entry * (1 + tp),
  };
  if (i === 4) a.next = s.time + 60;
  a.task = "Buying " + a.asset;
  log(
    s,
    a,
    "Buy " + a.asset + " · " + a.strategy,
    usd(entry) + " · " + money(cost),
    -cost,
    0,
    entry,
  );
}
export function collect(s: State, aDraft: Agent) {
  const a = aDraft;
  if (!a.unpaid) return;
  const n = a.unpaid;
  a.unpaid = 0;
  income(s, a, n);
  log(s, a, "Rewards transferred", a.reinvest ? "Agent balance" : "Reserve", n);
}
export function equipment(
  sDraft: State,
  aDraft: Agent,
  index: number,
  action: string,
) {
  const s = sDraft;
  const a = aDraft;
  const r = a.rigs[index];
  const cost =
    action === "Add Rig"
      ? 50000
      : action === "Upgrade"
        ? 20000
        : action === "Maintenance"
          ? 500
          : 0;
  ensure(a.cash >= cost && cost <= a.limit, "Insufficient budget");
  if (action === "Add Rig") {
    ensure(a.rigs.length < 12, "Maximum 12 rigs");
    a.rigs.push(rig());
  } else if (action === "Upgrade") {
    ensure(r.power < 256, "Maximum power");
    r.power += 8;
  } else if (action === "Maintenance") {
    r.until = s.time + 30;
    r.wear = 0;
    r.temp = 32;
  } else r.enabled = !r.enabled;
  a.cash -= cost;
  a.spent += cost;
  s.mineNet -= cost;
  log(s, a, action, "Rig " + (index + 1), -cost, -cost);
}
function mine(sDraft: State, aDraft: Agent) {
  const s = sDraft;
  const a = aDraft;
  // Preflight power costs before crediting any production.
  const ceiling = Math.ceil((hash(s, a) * 0.031 * a.frequency * 8) / 3600);
  if (a.cash < ceiling) {
    a.status = "Paused";
    activity(s, a, "Insufficient balance");
    return;
  }
  a.elapsed += a.frequency;
  const previous = a.energy;
  for (const [i, r] of a.rigs.entries()) {
    const power = rate(s, a, r);
    r.temp += (30 + power * 1.47 - r.temp) * 0.16;
    if (r.temp > 84 || r.wear >= 100) {
      r.until = s.time + 45;
      r.temp = 36;
      r.wear = 0;
      log(s, a, "Cooling rig " + (i + 1), "Thermal or wear limit");
      continue;
    }
    if (!power) continue;
    r.seconds += a.frequency;
    r.wear += (power * a.frequency) / 9600;
    const kwh =
      (power *
        (a.strategy === "Eco"
          ? 0.021
          : a.strategy === "Balanced"
            ? 0.025
            : 0.031) *
        a.frequency) /
      3600;
    a.energy += kwh;
    // Expected pool share. Reference network 900 EH/s, 3.125 BTC per 600 s, 2% pool fee.
    const sats = (((power / 900000000) * 3.125e8 * a.frequency) / 600) * 0.98;
    r.sats += sats;
    a.sats += sats;
  }
  const expense = Math.floor(a.energy * 8) - Math.floor(previous * 8);
  const gross = Math.floor((a.sats * 65000) / 1e6) - a.earned;
  if (a.cash < expense) {
    a.status = "Paused";
    a.energy = previous;
    activity(s, a, "Insufficient balance");
    return;
  }
  a.cash -= expense;
  a.spent += expense;
  a.earned += gross;
  a.unpaid += gross;
  s.mineNet += gross - expense;
  if (gross || expense)
    log(
      s,
      a,
      "Mining settlement",
      "Energy " + money(expense) + " · " + money(gross),
      gross - expense,
      gross - expense,
    );
  a.task = hash(s, a).toFixed(0) + " TH/s";
  if (a.unpaid >= 10) collect(s, a);
  push(a.rewardHistory, a.earned);
}
const phases = [
  "Research",
  "Creation",
  "Configuration",
  "Allocation",
  "Curve",
] as const;
export function launch(
  sDraft: State,
  a: Agent,
  symbol: string,
  budget: number,
  category: string,
) {
  const s = sDraft;
  ensure(
    /^[A-Z][A-Z0-9]{0,7}$/.test(symbol) && categories.includes(category),
    "Invalid symbol or category",
  );
  ensure(
    Number.isSafeInteger(budget) &&
      budget >= 1000 &&
      budget <= a.cash &&
      budget <= a.limit,
    "Check launch allocation",
  );
  ensure(
    !s.projects.some((p) => p.symbol === symbol),
    "Choose a different ticker",
  );
  if (s.projects.length >= 60) {
    const index =
      s.projects.length -
      1 -
      [...s.projects]
        .reverse()
        .findIndex(
          (p) => !p.locked && !p.held && !phases.some((x) => x === p.stage),
        );
    ensure(index < s.projects.length, "Settle a project first");
    s.projects.splice(index, 1);
  }
  const id = ++s.seq;
  s.projects.unshift({
    id,
    owner: a.id,
    symbol,
    name: symbol + " " + ["Labs", "Works", "Network"][id % 3],
    category,
    description:
      [
        "A shared toolkit for ",
        "A virtual marketplace for ",
        "A community hub for ",
      ][id % 3] +
      category.toLowerCase() +
      ".",
    created: s.time,
    stage: "Research",
    locked: 0,
    budget,
    sold: 0,
    held: 0,
    invested: 0,
    volume: 0,
    history: [0.05],
    round: 0,
    demand: random(s),
  });
  log(s, a, "Research · " + symbol, category);
}
// Fixed supply of 10,000 units. External synthetic participants fund the curve, never the portfolio.
export function deal(
  sDraft: State,
  aDraft: Agent,
  pDraft: Launch,
  units: number,
  manual: boolean,
) {
  const s = sDraft;
  const p = pDraft;
  const a = aDraft;
  ensure(
    p.owner === a.id &&
      ["Curve", "Graduated"].includes(p.stage) &&
      Number.isSafeInteger(units) &&
      units !== 0,
  );
  ensure(
    p.sold + units <= 10000 && -units <= (manual ? p.held : p.sold - p.held),
    "Quantity unavailable",
  );
  const amount = curve(p.sold + units) - curve(p.sold),
    fee = Math.ceil(Math.abs(amount) * 0.01);
  let delta = 0;
  if (manual) {
    ensure(
      units < 0 ||
        (amount + fee <= a.cash && p.invested + amount + fee <= a.limit),
      "Insufficient budget",
    );
    const basis =
      units > 0 ? amount + fee : -Math.round((p.invested * -units) / p.held);
    a.cash -= amount + fee;
    p.invested += basis;
    p.held += units;
    delta = basis - amount - fee;
  } else {
    income(s, a, fee);
    a.fees += fee;
    delta = fee;
  }
  s.launchNet += delta;
  p.sold += units;
  p.volume += Math.abs(amount);
  push(p.history, quote(p));
  log(
    s,
    a,
    (manual ? "Virtual " : "Synthetic ") +
      (units > 0 ? "buy " : "sell ") +
      p.symbol,
    Math.abs(units) + " units · fee " + money(fee),
    manual ? -amount - fee : fee,
    delta,
  );
  if (p.sold === 10000 && p.stage === "Curve") {
    p.stage = "Graduated";
    log(s, a, "Graduated · " + p.symbol, "Virtual pool opened");
  }
}
export function settle(
  s: State,
  aDraft: Agent,
  pDraft: Launch,
  stage: Launch["stage"] = "Settled",
) {
  const p = pDraft;
  const a = aDraft;
  if (["Settled", "Expired", "Failed"].includes(p.stage)) return;
  if (p.held) deal(s, a, p, -p.held, true);
  a.cash += p.locked;
  log(s, a, p.symbol + " · " + stage, "Liquidity released", p.locked);
  p.locked = 0;
  p.stage = stage;
}
function genesis(s: State, aDraft: Agent) {
  const a = aDraft;
  for (const p of s.projects.filter(
    (x) => x.owner === a.id && x.stage === "Graduated",
  )) {
    if (++p.round > 48) settle(s, a, p);
    else if (p.sold > p.held)
      deal(s, a, p, -Math.min(p.sold - p.held, 75), false);
  }
  const p = [...s.projects]
    .reverse()
    .find((x) => x.owner === a.id && phases.some((st) => st === x.stage));
  if (!p) {
    if (
      s.projects.length >= 60 &&
      !s.projects.some((x) =>
        ["Expired", "Settled", "Failed"].includes(x.stage),
      )
    ) {
      activity(s, a, "Awaiting settlement");
      return;
    }
    if (s.time < a.next) return;
    const budget = Math.floor(
      Math.min(a.limit, a.cash) *
        (a.strategy === "Gradual release" ? 0.15 : 0.4),
    );
    if (budget < 1000) {
      a.status = "Paused";
      activity(s, a, "Insufficient balance");
      return;
    }
    const ticker = "A" + (s.seq + 1).toString(36).toUpperCase();
    if (s.projects.some((x) => x.symbol === ticker)) {
      log(s, a, "Ticker taken", ticker);
      return;
    }
    launch(
      s,
      a,
      ticker,
      budget,
      categories[Math.floor(random(s) * categories.length)],
    );
    a.task = "Researching";
    return;
  }
  if (p.stage !== "Curve") {
    if (p.stage === "Allocation") {
      if (a.cash < p.budget || p.budget > a.limit) {
        settle(s, a, p, "Failed");
        return;
      }
      a.cash -= p.budget;
      p.locked = p.budget;
      log(s, a, "Liquidity reserved", p.symbol, -p.budget);
    }
    p.stage = phases[phases.findIndex((x) => x === p.stage) + 1];
    activity(s, a, p.symbol + " · " + p.stage);
    return;
  }
  p.round++;
  const n = Math.max(
    p.held - p.sold,
    Math.min(10000 - p.sold, Math.floor((random(s) + p.demand - 0.65) * 1550)),
  );
  if (n) deal(s, a, p, n, false);
  a.task = p.symbol + " · " + (p.sold / 100).toFixed(0) + "%";
  if (p.sold === 10000) {
    a.next = s.time + 30;
    a.task = "Graduated";
  } else if (p.round >= 30) {
    settle(s, a, p, p.sold ? "Expired" : "Failed");
    a.next = s.time + 20;
  }
}
export function stop(s: State, aDraft: Agent, status: Agent["status"]) {
  const a = aDraft;
  close(s, a, "Manual close");
  collect(s, a);
  for (const p of s.projects)
    if (p.owner === a.id && (p.locked || phases.some((st) => st === p.stage)))
      settle(s, a, p);
  a.status = status;
  activity(s, a, status);
}
export function create(sDraft: State, draft: Agent) {
  const s = sDraft;
  ensure(
    s.agents.length < 18 &&
      draft.cash <= s.reserve &&
      draft.cash >= 100 &&
      Number.isSafeInteger(draft.cash),
    "Check reserve or agent limit",
  );
  ensure(
    !s.agents.some((a) => a.name.toLowerCase() === draft.name.toLowerCase()),
    "Name already in use",
  );
  const agent = { ...draft, id: ++s.seq, initial: draft.cash, cash: 0 };
  s.agents.push(agent);
  transfer(s, null, agent, draft.cash);
  log(s, agent, "Agent created", agent.strategy);
}
export function tick(sDraft: State) {
  const s = sDraft;
  if (s.paused) return;
  s.time++;
  if (s.time % 2 === 0) advance(s);
  for (const a of s.agents) {
    if (!running(s, a) || s.time % a.frequency) continue;
    if (holdings(s, a) <= a.floor) {
      stop(s, a, "Stopped");
      continue;
    }
    if (a.role === "Trading") trade(s, a);
    else if (a.role === "Mining") mine(s, a);
    else genesis(s, a);
  }
  if (s.time % 3 === 0) {
    const m = stats(s);
    [m.total, m.trading, m.hashrate, m.active].forEach((v, i) =>
      push(s.series[i], v),
    );
    for (const a of s.agents)
      push(
        a.history,
        a.role === "Trading"
          ? pnl(s, a)
          : a.role === "Mining"
            ? hash(s, a)
            : (s.projects.find((p) => p.owner === a.id)?.sold ?? 0),
      );
  }
}
export function start(now = Date.now()): State {
  const time = Math.floor(now / 1000);
  const s: State = {
    time,
    prices: history(time),
    version: 2,
    seed: 42,
    seq: 3,
    reserve: 500000,
    paused: false,
    motion: true,
    speed: 1,
    agents: roles.map((_, i) => ({
      ...template(i, i ? 500000 : 1000000),
      id: i + 1,
    })),
    projects: [],
    series: [[], [], [], []],
    events: [],
    base: 2500000,
    mineNet: 0,
    launchNet: 0,
    tradeNet: 0,
  };
  for (const a of s.agents)
    log(s, a, "Capital allocated", money(a.cash), a.cash);
  launch(s, s.agents[2], "ORBIT", 100000, "Infrastructure");
  return s;
}

// Replay 75 seconds using the same rules as the interactive clock.
export function warmStart(now = Date.now()) {
  const state = start(now - 75000);
  for (let i = 0; i < 75; i++) tick(state);
  return state;
}
