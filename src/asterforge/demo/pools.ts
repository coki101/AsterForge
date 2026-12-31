import { suggestion } from "./identities";
import type { State, Agent, Launch } from "./schema";
import {
  type Config,
  type Economy,
  type Pool,
  token,
  preset,
  modes,
} from "./economy-schema";
import { random } from "./market";
import { project, money } from "./data";
import { ensure, log, launch, deal, settle, collect } from "./engine";
export const styles = [
  "Long-term Holder",
  "Active Miner",
  "Conservative",
  "Aggressive",
  "Whale",
  "Casual User",
];
export const fmt = (v: number) =>
  v.toLocaleString("en-US", { maximumFractionDigits: 3 });
export const units = (v: number) => fmt(v / 1000);
export const reserve = (p: Pool) => p.c.supply * 100; // thousandths, exactly 10%
export const active = (p: Pool) => !!p.opened && p.issued < reserve(p);
export const miner = (s: State) =>
  s.agents.find(
    (a) =>
      a.id === s.economy.miner &&
      a.role === "Mining" &&
      a.status !== "Archived",
  ) ?? s.agents.find((a) => a.role === "Mining" && a.status !== "Archived");
export const listing = (s: State, p: Pool) =>
  s.projects.find((x) => x.id === p.id)!;
export const findPool = (s: State, id: number) =>
  s.economy.pools.find((x) => x.id === id)!;
export const pending = (p: Pool, i = 0) => p.earned[i] - p.claimed[i];
export const available = (s: State, p: Pool, i = 0) =>
  s.time >= p.opened + p.c.cliff ? pending(p, i) : 0;
export const liquid = (x: Launch) => ["Curve", "Graduated"].includes(x.stage);
export const price = (x: Launch, c: Config) =>
  c.price *
  (c.type === "Bonding Curve"
    ? 1 + (2 * x.sold) / 10000
    : c.type === "Presale" && x.stage === "Curve"
      ? 0.8
      : c.type === "Fair Launch"
        ? 1 + x.sold / 20000
        : 1);
export const valuation = (s: State, p: Pool, v: number) =>
  Math.round((v / 10) * price(listing(s, p), p.c));
export function community(count = 180): Economy {
  const seed = { seed: 432 },
    pick = (str: string) => {
      const a = str.split(" ");
      return a[Math.floor(random(seed) * a.length)];
    };
  const people = Array.from({ length: count + 1 }, (_, i) => {
    const profile = Math.floor(random(seed) * 6),
      balance = i
        ? Math.floor((2000 + random(seed) * 14000) * (profile === 4 ? 6 : 1))
        : 50000;
    const stake = i ? Math.floor(balance * random(seed) * 0.9) : 0;
    return {
      name: i
        ? pick(
            "Vega Astra Sol Mist Wave Ivy Echo Iris Neon Orbit Zenith Rune Lyra Pixel",
          ) +
          pick("Fox Delta Mint Wolf Owl Arc Ray Panda Lynx Drift Pulse Node") +
          i
        : "You",
      profile,
      balance: balance - stake,
      stake,
      joined: 0,
      changed: 0,
      mode: modes[!i ? 0 : profile === 2 ? 2 : profile === 3 ? 1 : 0],
      selected: [] as number[],
      usd: 0,
    };
  });
  return {
    people,
    pools: [],
    drafts: [],
    auto: true,
    policy: "Hold Rewards",
    sell: 0,
    reinvest: 0,
    next: 0,
    miner: 2,
    trader: 1,
    migrated: false,
  };
}
export function attach(s: State, x: Launch, c: Config, manual: boolean) {
  const empty = () => s.economy.people.map(() => 0);
  const p: Pool = {
    id: x.id,
    c: token.parse(c),
    manual,
    at: s.time + c.delay,
    opened: 0,
    issued: 0,
    elapsed: 0,
    earned: empty(),
    accrued: empty(),
    claimed: empty(),
    sold: empty(),
    bids: empty(),
    cancelled: false,
    graduated: false,
    depth: 0,
    processed: 0,
  };
  s.economy.pools.unshift(p);
  return p;
}
export function openPool(
  s: State,
  aDraft: Agent,
  xDraft: Launch,
  pDraft: Pool,
) {
  const a = aDraft;
  const x = xDraft;
  const p = pDraft;
  ensure(
    !p.opened &&
      !p.cancelled &&
      x.locked === 0 &&
      x.budget <= Math.min(a.cash, a.limit),
    "Check launch budget",
  );
  a.cash -= x.budget;
  x.locked = x.budget;
  x.stage = "Curve";
  p.opened = s.time;
  p.depth = x.locked;
  log(
    s,
    a,
    "Launched $" + x.symbol,
    "10% to HELIOS · " + money(x.locked),
    -x.locked,
  );
  log(
    s,
    miner(s) ?? null,
    "Mining started · " + x.symbol,
    units(reserve(p)) + " reserved",
  );
}
export function issue(s: State, a: Agent, input: Config, manual = true) {
  const c = token.parse(input);
  ensure(
    a.role === "Launchpad" &&
      a.status === "Active" &&
      c.symbol !== project.ticker.replace("$", ""),
    "Check agent status and ticker",
  );
  launch(s, a, c.symbol, c.liquidity * 100, c.category);
  const x = s.projects[0];
  x.history = [c.price];
  Object.assign(x, { name: c.name, description: c.description });
  const p = attach(s, x, c, manual);
  if (!c.delay) openPool(s, a, x, p);
  else log(s, a, "Scheduled " + x.symbol, "In " + c.delay + "s");
  return p;
}
export function migrate(sDraft: State) {
  const s = sDraft;
  const e = s.economy;
  e.migrated = true;
  s.version = 3;
  e.people[0].balance += e.people[0].stake;
  e.people[0].stake = 0;
  for (const a of s.agents)
    if (a.role === "Mining") {
      const due = a.unpaid;
      collect(s, a);
      a.rigs = [];
      a.history = [];
      a.strategy = modes[0];
      a.task = "Ready to stake";
      log(
        s,
        a,
        "Mining upgraded",
        "Legacy payout " + money(due) + " · equipment retired",
      );
    }
  s.series[2] = [];
  for (const x of s.projects) {
    const c = {
      ...preset(x.symbol, x.name),
      liquidity: Math.min(100000, Math.ceil(x.budget / 100)),
      price: 0.05,
      public: 10,
      lp: 70,
      supply: 100000,
      category: x.category,
      description: x.description,
    };
    const p = attach(s, x, c, true);
    p.bids[1] = x.sold - x.held;
    if (liquid(x)) {
      p.opened = s.time;
      p.depth = x.locked;
      p.graduated = x.stage === "Graduated";
    } else if (["Settled", "Expired", "Failed"].includes(x.stage))
      p.cancelled = true;
  }
}
export function score(s: State, p: Pool) {
  const x = listing(s, p);
  return (
    x.locked / 1000 +
    Math.min(25, x.volume / 1000) +
    p.c.public -
    p.c.team -
    p.c.wallet / 4 -
    p.c.duration / 3600 -
    p.c.sell * 2
  );
}
// Partition each deposit exactly once. Stable order assigns indivisible units.
export function weights(s: State) {
  const live = s.economy.pools.filter(active),
    best = [...live].sort((a, b) => score(s, b) - score(s, a)).slice(0, 2);
  const map = new Map(live.map((p) => [p.id, [] as number[]]));
  if (!live.length) return map;
  for (const [i, u] of s.economy.people.entries()) {
    const list =
      u.mode === modes[2]
        ? best
        : u.mode === modes[1]
          ? i
            ? live.slice(0, 2)
            : live.filter((p) => u.selected.includes(p.id))
          : live;
    for (const [j, p] of list.entries())
      map.get(p.id)![i] =
        Math.floor(u.stake / list.length) + Number(j < u.stake % list.length);
  }
  return map;
}
export function stake(s: State, n: number, i = 0) {
  const u = s.economy.people[i];
  ensure(
    Number.isSafeInteger(n) && n !== 0 && n <= u.balance && n >= -u.stake,
    "Check available balance and enter whole tokens",
  );
  u.balance -= n;
  u.stake += n;
  u.changed = s.time;
  if (!u.joined) u.joined = s.time;
  log(
    s,
    miner(s) ?? null,
    u.name + (n > 0 ? " staked" : " withdrew"),
    fmt(Math.abs(n)) + " " + project.ticker,
  );
}
export function claim(s: State, pDraft: Pool, i = 0) {
  const p = pDraft;
  const amount = available(s, p, i);
  ensure(amount > 0, "Nothing available to claim");
  p.claimed[i] += amount;
  log(
    s,
    miner(s) ?? null,
    s.economy.people[i].name + " claimed " + p.c.symbol,
    units(amount) + " tokens",
  );
}
export const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
const mulDiv = (a: number, b: number, c: number) =>
  Number.isSafeInteger(a * b)
    ? Math.floor((a * b) / c)
    : Number((BigInt(a) * BigInt(b)) / BigInt(c));
// Accumulate fractional emissions over time. Prefix differences conserve every milli-token.
export function distribute(s: State, pDraft: Pool, w: number[]) {
  const p = pDraft;
  const total = sum(w);
  if (!total || !active(p)) return;
  p.elapsed++;
  const c = p.c;

  const target = mulDiv(reserve(p), p.elapsed, c.duration),
    amount = target - mulDiv(reserve(p), p.elapsed - 1, c.duration);

  let prefix = 0,
    prior = 0,
    count = 0;
  for (let j = 0; j < w.length; j++) {
    const i = (j + p.elapsed) % w.length;
    if (!w[i]) continue;
    prefix += w[i];
    const cumulative = mulDiv(amount, prefix, total);
    p.accrued[i] += cumulative - prior;
    prior = cumulative;
    count++;
  }
  if (p.elapsed % c.frequency && p.elapsed < c.duration) return;
  const released = target - p.issued;
  count = 0;
  p.accrued.forEach((v, i) => {
    if (v) count++;
    p.earned[i] += v;
    p.accrued[i] = 0;
  });
  p.issued = target;
  log(
    s,
    miner(s) ?? null,
    (active(p) ? "Distributed " : "Completed ") + c.symbol,
    units(released) + " to " + count + " stakers",
  );
}
export function sellRewards(sDraft: State, pDraft: Pool, i = 0, all = false) {
  const p = pDraft;
  const s = sDraft;
  const e = s.economy,
    u = e.people[i],
    x = listing(s, p);
  const a = s.agents.find(
    (t) => t.role === "Trading" && t.id === e.trader && t.status === "Active",
  );
  if (
    !liquid(x) ||
    !p.depth ||
    (!i && !a) ||
    (p.c.type === "Presale" && !p.graduated)
  )
    return false;
  const fraction = i || all ? 100 : e.sell + e.reinvest;
  if (!fraction) return false;
  const n =
    i || all
      ? p.claimed[i] - p.sold[i]
      : mulDiv(p.claimed[i] - p.processed, fraction, 100);
  const gross = valuation(s, p, n),
    net = Math.floor(
      (gross * (1 - (p.c.sell + 0.1) / 100)) / (1 + gross / p.depth),
    );
  if (!net || net > p.depth) return false;
  p.depth -= net;
  p.sold[i] += n;
  x.volume += net;
  if (!i) p.processed = p.claimed[i];
  const compound = i
    ? u.profile === 1
      ? net
      : 0
    : all
      ? 0
      : mulDiv(net, e.reinvest, fraction);
  const bought = Math.floor((compound * 10) / 101);
  const cash = net - Math.ceil((bought * 101) / 10);
  if (i) u.usd += cash;
  else {
    s.reserve += cash;
    s.tradeNet += cash;
  }
  log(
    s,
    i ? (miner(s) ?? null) : a!,
    u.name + " sold " + x.symbol,
    units(n) + " · " + money(net),
    i ? 0 : cash,
    i ? 0 : cash,
  );
  if (bought) {
    u.balance += bought;
    stake(s, bought, i);
  }
  return true;
}
function crowd(s: State) {
  const e = s.economy,
    i = 1 + Math.floor(random(s) * (e.people.length - 1)),
    u = e.people[i];
  if (
    !u ||
    (u.profile === 0 && random(s) < 0.75) ||
    (u.profile === 5 && random(s) < 0.6)
  )
    return;
  const pools = e.pools.filter(
    (p) => available(s, p, i) || p.claimed[i] > p.sold[i],
  );
  if (pools.length && random(s) < 0.52) {
    const p = pools[Math.floor(random(s) * pools.length)];
    if (available(s, p, i)) claim(s, p, i);
    if ([1, 3, 4].includes(u.profile)) sellRewards(s, p, i);
  } else {
    if (u.profile === 1 && random(s) < 0.3)
      u.mode = u.mode === modes[0] ? modes[2] : modes[0];
    const n = Math.ceil(
      (random(s) < 0.42 ? -u.stake : u.balance) * random(s) * 0.5,
    );
    if (n) stake(s, n, i);
  }
}
export function runPools(s: State) {
  const e = s.economy,
    m = miner(s);
  if (m?.status === "Active") {
    const w = weights(s);
    for (const p of e.pools) if (active(p)) distribute(s, p, w.get(p.id)!);
    const eligible = [...w.values()].filter((row) => row[0]).length;
    m.task = e.people[0].stake
      ? eligible
        ? "Distributing · " + eligible + " launches"
        : "Waiting for pools"
      : "Ready to stake";
    if (s.time >= e.next) {
      crowd(s);
      e.next = s.time + 2 + Math.floor(random(s) * 7);
    }
  }
  for (const p of e.pools) {
    if (e.sell + e.reinvest && p.processed < p.claimed[0]) sellRewards(s, p);
  }
}
export function operate(s: State, aDraft: Agent) {
  const a = aDraft;
  const e = s.economy;
  let count = 0;
  for (const x of s.projects) {
    if (x.owner !== a.id) continue;
    if (["Settled", "Expired", "Failed"].includes(x.stage)) continue;
    const p = findPool(s, x.id);
    if (!p || p.cancelled) continue;
    if (!p.opened) {
      if (s.time < p.at) continue;
      if (x.budget > Math.min(a.cash, a.limit)) {
        p.cancelled = true;
        settle(s, a, x, "Failed");
        continue;
      }
      openPool(s, a, x, p);
    }
    if (x.stage === "Graduated") {
      p.graduated = true;
      if (
        !active(p) &&
        s.time >= p.opened + Math.max(p.c.lock, p.c.duration + p.c.cliff + 600)
      )
        settle(s, a, x);
      continue;
    }
    count++;
    x.round++;
    const n = Math.min(
      10000 - x.sold,
      p.c.transaction * 100,
      Math.floor(90 + random(s) * 600),
    );
    const seller =
      x.round % 5 === 0 && p.c.type !== "Presale"
        ? p.bids.find((lots, i) => i > 0 && lots >= 100)
        : 0;
    if (seller)
      deal(s, a, x, -Math.min(seller, p.c.transaction * 100, 350), false);
    else if (n) deal(s, a, x, n, false);
    if (x.sold >= p.c.target * 100) {
      x.stage = "Graduated";
      p.graduated = true;
    }
    a.task = x.symbol + " · " + Math.floor(x.sold / 100) + "%";
  }
  if (
    !e.auto ||
    count >= 2 ||
    s.time < a.next ||
    s.projects.length >= (e.migrated ? 75 : 60) ||
    e.pools.filter(active).length >= 6
  )
    return;
  const liquidity = Math.min(
    100000,
    Math.floor(
      (Math.min(a.cash, a.limit) *
        (a.strategy === "Gradual release" ? 0.12 : 0.25)) /
        100,
    ),
  );
  if (liquidity < 10) return;
  const index = s.seq + 1,
    c = suggestion(s);
  c.liquidity = liquidity;
  c.duration = 300 + (index % 8) * 60;
  c.supply = 1e6 * (1 + (index % 12));
  c.wallet = 8;
  c.transaction = 5;
  c.lock = c.duration + 120;
  if (index % 5 === 0) c.sell = 8;
  c.category = ["Gaming", "DeFi", "AI Agents", "Privacy"][index % 4];
  c.description = "Community-owned " + c.category + " infrastructure.";
  issue(s, a, c, false);
  a.next = s.time + 180;
}
export function validatePools(s: State) {
  const e = s.economy;
  ensure(
    e.people.length >= 101 &&
      e.people.every((u) => u.stake + u.balance <= 1e10),
  );
  ensure(
    e.sell + e.reinvest <= 100 &&
      e.pools.length === s.projects.length &&
      new Set(e.pools.map((p) => p.id)).size === e.pools.length,
  );
  ensure(new Set(s.projects.map((x) => x.symbol)).size === s.projects.length);
  for (const p of e.pools) {
    const x = listing(s, p);
    ensure(
      x &&
        p.c.symbol === x.symbol &&
        p.issued === sum(p.earned) &&
        p.issued <= reserve(p) &&
        p.elapsed <= p.c.duration &&
        p.processed <= p.claimed[0] &&
        p.depth <= x.budget &&
        sum(p.bids) + x.held === x.sold &&
        (!p.cancelled || !p.opened) &&
        (!p.elapsed || p.opened > 0) &&
        p.opened <= s.time &&
        p.processed >= p.sold[0],
    );
    ensure(
      [p.earned, p.claimed, p.sold, p.bids, p.accrued].every(
        (arr) => arr.length === e.people.length,
      ),
    );
    ensure(
      p.earned.every((v, i) => v >= p.claimed[i] && p.claimed[i] >= p.sold[i]),
    );
    ensure(
      p.issued + sum(p.accrued) === mulDiv(reserve(p), p.elapsed, p.c.duration),
    );
  }
}
