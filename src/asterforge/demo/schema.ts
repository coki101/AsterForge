import { economy } from "./economy-schema";
import { z } from "zod";
import { names, roles, markets, risks, strategies, intervals } from "./data";
const num = z.number().finite().min(0).max(1e14),
  count = z.int().min(0).max(1e12),
  signed = z.int().min(-1e12).max(1e12),
  text = z.string().max(180);
const asset = z.enum(markets);
export type Asset = z.infer<typeof asset>;
const bar = z
  .object({
    time: count,
    open: num,
    high: num,
    low: num,
    close: num,
    volume: num,
  })
  .refine(
    (c) =>
      c.low > 0 &&
      c.low <= Math.min(c.open, c.close) &&
      c.high >= Math.max(c.open, c.close),
  );
export type Bar = z.infer<typeof bar>;
const series = z.record(
  z.enum(intervals),
  z
    .array(bar)
    .min(1)
    .max(240)
    .refine((a) => a.every((b, i) => !i || a[i - 1].time < b.time)),
);
const rig = z.object({
  power: count.min(1).max(256),
  temp: num,
  wear: num,
  enabled: z.boolean(),
  until: count,
  seconds: count,
  sats: num,
});
export type Rig = z.infer<typeof rig>;
const position = z.object({
  cost: count.min(1),
  units: num.positive(),
  entry: num.positive(),
  stop: num,
  target: num,
  peak: num,
});
const trend = z.array(num).max(64);
const agentSchema = z
  .object({
    id: count.min(1),
    name: z.string().trim().min(1).max(18),
    avatar: z.enum(names),
    role: z.enum(roles),
    asset,
    risk: z.enum(risks),
    strategy: text,
    status: z.enum(["Active", "Paused", "Stopped", "Archived"]),
    task: text,
    frequency: count.min(3).max(120),
    reinvest: z.boolean(),
    limit: count.min(1),
    floor: count,
    cash: count,
    initial: count,
    next: count,
    position: position.nullable(),
    realized: signed,
    wins: count,
    trades: count,
    day: count,
    loss: count,
    rigs: z.array(rig).max(12),
    sats: num,
    unpaid: count,
    earned: count,
    energy: num,
    spent: count,
    elapsed: count,
    fees: count,
    history: z.array(z.number().finite()).max(64),
    rewardHistory: trend,
  })
  .refine(
    (a) =>
      (strategies[roles.indexOf(a.role)].includes(a.strategy) ||
        (a.role === "Mining" &&
          ["Eco", "Balanced", "Performance"].includes(a.strategy))) &&
      (!a.position || a.role === "Trading") &&
      (a.role === "Mining" || !a.rigs.length),
  );
export type Agent = z.infer<typeof agentSchema>;
const project = z
  .object({
    id: count,
    owner: count,
    symbol: z.string().regex(/^[A-Z][A-Z0-9]{0,7}$/),
    name: text,
    category: text,
    description: text,
    created: count,
    stage: z.enum([
      "Research",
      "Creation",
      "Configuration",
      "Allocation",
      "Curve",
      "Graduated",
      "Expired",
      "Failed",
      "Settled",
    ]),
    locked: count,
    budget: count.min(1),
    sold: count.max(10000),
    held: count,
    invested: count,
    volume: count,
    history: trend,
    round: count,
    demand: num,
  })
  .refine((p) => p.held <= p.sold);
export type Launch = z.infer<typeof project>;
const event = z.object({
  id: count,
  at: count,
  marketAt: count.optional(),
  agent: text,
  owner: count,
  role: text,
  title: text,
  detail: text,
  amount: signed,
  delta: signed,
  asset: text,
  price: num,
});
export type Entry = z.infer<typeof event>;
export const deskSchema = z.object({
  enabled: z.boolean(),
  priority: z.boolean(),
  minimum: count.min(60).max(100),
  next: count,
  entry: count,
  realized: signed,
  visited: z.array(count).max(90),
  positions: z
    .array(
      z.object({
        id: count,
        owner: count,
        lots: count.positive().max(10000),
        cost: count.positive(),
        opened: count,
      }),
    )
    .max(3),
  reports: z
    .array(
      z.object({
        id: count,
        score: count.max(100),
        at: count,
        verdict: z.enum(["Eligible", "Blocked", "Watch", "Closed", "Pending"]),
      }),
    )
    .max(90),
});
export const newDesk = (): z.infer<typeof deskSchema> => ({
  enabled: true,
  priority: true,
  minimum: 80,
  next: 0,
  entry: 0,
  realized: 0,
  visited: [],
  positions: [],
  reports: [],
});
export const schema = z.object({
  desk: deskSchema.default(newDesk),
  version: z.union([z.literal(2), z.literal(3)]),
  economy,
  time: count.min(1000000000).max(4102444800),
  seed: count,
  seq: count,
  reserve: count,
  paused: z.boolean(),
  motion: z.boolean(),
  speed: z.union([z.literal(1), z.literal(2), z.literal(5), z.literal(10)]),
  agents: z.array(agentSchema).max(18),
  events: z.array(event).max(400),
  projects: z.array(project).max(90),
  prices: z.record(asset, series),
  spot: z
    .object({
      bars: z
        .array(bar)
        .min(60)
        .max(240)
        .refine((rows) =>
          rows.every(
            (b, i) =>
              b.time % 60 === 0 &&
              (!i || b.time - rows[i - 1].time === 60) &&
              b.low > 0.01 &&
              b.high < 1e6,
          ),
        ),
      source: z.enum(["Binance", "Kraken"]),
      at: z.int().positive(),
    })
    .optional(),
  base: signed,
  tradeNet: signed,
  mineNet: signed,
  launchNet: signed,
  series: z.array(z.array(z.number().finite()).max(64)).length(4),
});
export type State = z.infer<typeof schema>;
