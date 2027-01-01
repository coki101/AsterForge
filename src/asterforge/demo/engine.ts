import { newDesk } from "./schema";
import {
  validateDesk,
  review,
  scan,
  unwind,
  exposure,
  floating,
  proceeds,
} from "./screening";
import {
  usd,
  roles,
  names,
  strategies,
  risks,
  categories,
  money,
  markets,
  intervals,
  periods,
} from "./data";
import {
  community,
  issue,
  operate,
  runPools,
  migrate,
  validatePools,
  findPool,
  price,
} from "./pools";
import { identity, upgradeNames } from "./identities";
import { advance, history, indicators, last, random } from "./market";
import { schema, type State, type Agent, type Launch } from "./schema";
export type { Agent, State, Launch } from "./schema";
export const profiles = [
  [0.005, 0.2, 0.02, 0.04, 0.03],
  [0.01, 0.4, 0.04, 0.08, 0.06],
  [0.02, 0.65, 0.07, 0.14, 0.1],
];
export function ensure(
  condition: unknown,
  message = "Invalid Testnet state",
): asserts condition {
  if (!condition) throw Error(message);
}
export function template(i: number, cash = 100000): Agent {
  return {
    id: 0,
    name: names[i],
    role: roles[i],
    avatar: names[i],
    asset: "SOL",
    risk: "Balanced",
    strategy: strategies[i][0],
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
    rigs: [],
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
    marketAt:
      price && a?.asset === "SOL" && s.spot
        ? Math.floor(s.spot.at / 1000)
        : undefined,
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
export const curve = (units: number) =>
  Math.round(5 * units + 0.0005 * units * units);
export const quote = (p: Launch) => (5 + 0.001 * p.sold) / 100;
function mark(s: State, p: Launch) {
  if (!p.held) return 0;
  const c = findPool(s, p.id).c;
  return Math.round(
    ((p.held * c.supply * c.public) / 10000) *
      price({ ...p, sold: p.sold - p.held / 2 }, c),
  );
}
export const value = (s: State, a: Agent) =>
  a.position ? Math.round(a.position.units * last(s, a.asset) * 100) : 0;
export const pnl = (s: State, a: Agent) =>
  a.realized + value(s, a) - (a.position?.cost ?? 0);
export function holdings(s: State, a: Agent) {
  return (
    a.cash +
    a.unpaid +
    exposure(s, a.id) +
    floating(s, a.id) +
    value(s, a) +
    s.projects.reduce(
      (n, p) => n + (p.owner === a.id ? p.locked + mark(s, p) : 0),
      0,
    )
  );
}
export function stats(s: State) {
  const staked = s.economy.people[0].stake;
  let book = s.reserve,
    active = 0,
    floating = 0,
    trading = s.tradeNet,
    locked = 0;
  for (const a of s.agents) {
    book += a.cash + a.unpaid + (a.position?.cost ?? 0);
    if (running(s, a)) active++;
    const gain = value(s, a) - (a.position?.cost ?? 0);
    floating += gain;
    trading += gain;
  }
  for (const h of s.desk.positions) {
    book += h.cost;
    const n = proceeds(s, h) - h.cost;
    floating += n;
    trading += n;
  }
  for (const p of s.projects) {
    book += p.locked + p.invested;
    locked += p.locked;
    floating += mark(s, p) - p.invested;
  }
  return {
    book,
    total: book + floating,
    staked,
    active,
    floating,
    trading,
    locked,
  };
}
export function reconcile(s: State) {
  validatePools(s);
  validateDesk(s);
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
  const old =
    typeof raw === "object" &&
    raw !== null &&
    "version" in raw &&
    raw.version === 2;
  const s = schema.parse(old ? { ...raw, economy: community() } : raw);
  if (old) migrate(s);
  upgradeNames(s);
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
          (asset === "SOL" ||
            bars.at(-1)!.time === s.time - (s.time % periods[p])) &&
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
    ensure(a.role !== "Mining" || !a.rigs.length);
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
export function entryRules(
  bars: Parameters<typeof indicators>[0],
  price: number,
) {
  const m = indicators(bars);
  const triggers = [
    m.change > 0 && m.macd > m.signal,
    m.rsi < 36 && price < m.ema20,
    m.ema9 > m.ema20 && m.ema20 > m.ema50,
    price > m.high && bars.at(-1)!.volume > bars.at(-2)!.volume,
    true,
  ];
  return { m, triggers };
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
          Math.min(
            a.limit - exposure(s, a.id),
            s.desk.priority ? Math.min(a.initial, a.limit) * 0.35 : a.limit,
          ) - pos.cost,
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
    if (exposure(s, a.id)) return;
    a.status = "Paused";
    activity(s, a, "Daily loss limit");
    return;
  }
  if (s.time < a.next) return;
  const bars =
    a.asset === "SOL" && s.spot ? s.spot.bars : s.prices[a.asset]["1m"];
  if (bars.length < 51) {
    activity(s, a, "Collecting market data");
    return;
  }
  const { triggers } = entryRules(bars, price);
  const i = strategies[0].indexOf(a.strategy);
  if (!triggers[i]) {
    activity(s, a, "Scanning " + a.asset);
    return;
  }
  const cost = Math.floor(
    Math.min(
      a.cash * cap,
      Math.min(
        a.limit - exposure(s, a.id),
        s.desk.priority ? Math.min(a.initial, a.limit) * 0.35 : a.limit,
      ),
      (a.cash * risk) / (sl + 0.002),
      a.cash * (i === 4 ? 0.1 : 1),
    ),
  );
  if (cost < 100) {
    if (exposure(s, a.id)) return;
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
  ensure(
    s.projects.length < 90,
    "Project limit reached. Export before resetting.",
  );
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
  const pool = findPool(s, p.id),
    c = pool?.c;
  if (c && manual && units > 0)
    ensure(
      units <= c.transaction * 100 && units + p.held <= c.wallet * 100,
      "Wallet or transaction limit",
    );
  const amount = c
      ? Math.round(
          ((units * c.supply * c.public) / 10000) *
            price({ ...p, sold: p.sold + units / 2 }, c),
        )
      : curve(p.sold + units) - curve(p.sold),
    fee = Math.ceil(
      (Math.abs(amount) *
        (c ? (manual ? (units > 0 ? c.buy : c.sell) : c.creator) : 1)) /
        100,
    );
  if (pool && !manual && units < 0) {
    // Slot zero belongs to the trading desk. External sellers can only use their own lots.
    const seller = pool.bids.findIndex((lots, i) => i > 0 && lots >= -units);
    ensure(
      seller > 0 &&
        -units <= pool.c.transaction * 100 &&
        pool.c.type !== "Presale",
    );
    pool.bids[seller] += units;
  } else if (pool && !manual) {
    let left = units;
    const first = Math.floor(random(s) * (pool.bids.length - 1));
    const changes = [];
    for (let i = 0; i < pool.bids.length - 1 && left; i++) {
      const j = 1 + ((first + i) % (pool.bids.length - 1));
      const take = Math.min(
        left,
        pool.c.transaction * 100,
        pool.c.wallet * 100 - pool.bids[j],
      );
      if (take > 0) {
        changes.push({ j, take });
        left -= take;
      }
    }
    ensure(!left, "No available buyers");
    for (const { j, take } of changes) pool.bids[j] += take;
  }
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
  push(p.history, c ? price(p, c) : quote(p));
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
  if (p.sold >= (c?.target ?? 100) * 100 && p.stage === "Curve") {
    if (pool) pool.graduated = true;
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
  const pool = findPool(s, p.id);
  for (const h of [...s.desk.positions])
    if (h.id === p.id) unwind(s, h, "Settlement");
  if (pool && !pool.opened) pool.cancelled = true;
  if (p.held) deal(s, a, p, -p.held, true);
  a.cash += p.locked;
  log(s, a, p.symbol + " · " + stage, "Liquidity released", p.locked);
  p.locked = 0;
  p.stage = stage;
}
export function stop(s: State, aDraft: Agent, status: Agent["status"]) {
  const a = aDraft;
  ensure(
    !s.projects.some(
      (x) =>
        x.owner === a.id &&
        x.locked &&
        s.time < findPool(s, x.id).opened + findPool(s, x.id).c.lock,
    ),
    "Wait for liquidity to unlock before closing the agent",
  );
  for (const h of [...s.desk.positions])
    if (h.owner === a.id) unwind(s, h, "Agent stopped");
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
export function tick(
  sDraft: State,
  sol: "live" | "offline" | "waiting" = "offline",
) {
  const s = sDraft;
  if (s.paused) return;
  s.time++;
  review(s);
  if (s.time % 2 === 0) advance(s, sol !== "offline");
  for (const a of s.agents) {
    if (!running(s, a) || s.time % a.frequency) continue;

    if (holdings(s, a) <= a.floor) {
      if (
        a.role === "Launchpad" &&
        s.projects.some(
          (x) =>
            x.owner === a.id &&
            x.locked &&
            s.time < findPool(s, x.id).opened + findPool(s, x.id).c.lock,
        )
      ) {
        a.task = "Waiting for unlock";
        continue;
      }
      stop(s, a, "Stopped");
      continue;
    }
    if (a.role === "Trading") {
      if (a.day !== Math.floor(s.time / 86400)) {
        a.day = Math.floor(s.time / 86400);
        a.loss = 0;
      }
      scan(s, a);
      if (a.asset === "SOL" && sol === "waiting")
        a.task = "Waiting for SOL/USDC";
      else trade(s, a);
      const h = s.desk.positions.find((t) => t.owner === a.id);
      if (h) a.task = "Trading " + findPool(s, h.id).c.symbol;
    } else if (a.role === "Launchpad") operate(s, a);
  }
  runPools(s);
  if (s.time % 3 === 0) {
    const m = stats(s);
    [m.total, m.trading, m.staked, m.active].forEach((v, i) =>
      push(s.series[i], v),
    );
    for (const a of s.agents)
      push(
        a.history,
        a.role === "Trading"
          ? pnl(s, a) + floating(s, a.id)
          : a.role === "Mining"
            ? s.economy.people[0].stake
            : (s.projects.find((p) => p.owner === a.id)?.sold ?? 0),
      );
  }
}
export function start(now = Date.now()): State {
  const time = Math.floor(now / 1000);
  const s: State = {
    time,
    prices: history(time),
    version: 3,
    desk: newDesk(),
    economy: community(),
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
  const genesis = s.agents[2];
  genesis.next = time + 180;
  for (let i = 0; i < 7; i++) {
    const c = identity(i);
    c.category = categories[i];
    c.description = "Open " + c.category + " tools for creators.";
    c.delay = i === 4 ? 120 : i === 5 ? 240 : 0;
    c.duration = [30, 240, 480, 720, 360, 600, 900][i];
    c.supply = (i + 1) * 1e6;
    c.price = 0.0002 * (i + 1);
    c.wallet = 8;
    c.transaction = 5;
    c.lock = c.duration + 120;
    if (i === 1) c.sell = 9;
    if (i === 2) {
      c.team = 25;
      c.public = 50;
    }
    if (i < 4) c.target = 25;
    issue(s, genesis, c, false);
  }
  for (const u of s.economy.people) u.joined = time;

  return s;
}

// Replay 75 seconds using the same rules as the interactive clock.
export function warmStart(now = Date.now()) {
  const state = start(now - 75000);
  for (let i = 0; i < 75; i++) tick(state, "waiting");
  return state;
}
