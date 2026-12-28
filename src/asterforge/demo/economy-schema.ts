import { z } from "zod";
import { categories } from "./data";
const n = z.int().nonnegative().max(1e14),
  pct = n.max(100),
  text = z.string().trim().max(160);
export const token = z
  .object({
    name: text.min(1).max(32),
    symbol: z.string().regex(/^[A-Z][A-Z0-9]{0,7}$/),
    description: text,
    category: z.enum(categories as [string, ...string[]]),
    logo: z
      .string()
      .max(24000)
      .regex(/^(data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+)?$/),
    website: text.regex(/^(https:\/\/[^ ]+)?$/),
    twitter: text.regex(/^(https:\/\/(www\.)?(x|twitter)\.com\/\w{1,15})?$/),
    supply: n.min(10000).max(1e9).multipleOf(100),
    price: z.number().min(0.000001).max(1),
    liquidity: n.min(10).max(100000),
    public: pct.min(1),
    team: pct,
    treasury: pct,
    lp: pct,
    vesting: n.max(31536000),
    lock: n.max(31536000),
    buy: pct.max(20),
    sell: pct.max(20),
    creator: pct.max(10),
    type: z.enum(["Bonding Curve", "Fixed Price", "Fair Launch", "Presale"]),
    target: pct.min(1),
    wallet: pct.min(1),
    transaction: pct.min(1),
    duration: n.min(10).max(31536000),
    frequency: n.min(1),
    cliff: n.max(31536000),
    delay: n.max(31536000),
  })
  .refine(
    (c) =>
      c.public + c.team + c.treasury + c.lp === 90 &&
      c.transaction <= c.wallet &&
      c.frequency <= c.duration,
    "Check allocation, limits and reward frequency",
  );
export type Config = z.infer<typeof token>;
export function preset(symbol = "NOVA", name = symbol + " Labs"): Config {
  return {
    symbol,
    name,
    description: "A community of autonomous agents.",
    category: categories[1],
    logo: "",
    website: "",
    twitter: "",
    supply: 10000000,
    price: 0.001,
    liquidity: 250,
    public: 70,
    team: 5,
    treasury: 5,
    lp: 10,
    vesting: 3600,
    lock: 60,
    buy: 1,
    sell: 1,
    creator: 1,
    type: "Bonding Curve",
    target: 100,
    wallet: 100,
    transaction: 100,
    duration: 900,
    frequency: 10,
    cliff: 0,
    delay: 0,
  };
}
const amounts = z.array(n).max(1001);
export const pool = z.object({
  id: n,
  c: token,
  at: n,
  opened: n,
  elapsed: n,
  issued: n,
  earned: amounts,
  accrued: amounts,
  claimed: amounts,
  sold: amounts,
  bids: amounts,
  manual: z.boolean(),
  cancelled: z.boolean(),
  graduated: z.boolean(),
  depth: n,
  processed: n,
});
export type Pool = z.infer<typeof pool>;
export const modes = [
  "Auto Mining",
  "Selective Mining",
  "Smart Mining",
] as const;
export const policies = [
  "Hold Rewards",
  "Sell Rewards",
  "Partial Take Profit",
  "Auto Reinvest",
  "Custom Strategy",
] as const;
export const economy = z.object({
  people: z
    .array(
      z.object({
        name: text.min(1).max(30),
        profile: n.max(5),
        balance: n,
        stake: n,
        joined: n,
        changed: n,
        mode: z.enum(modes),
        selected: amounts,
        usd: n,
      }),
    )
    .min(1)
    .max(1001),
  pools: z.array(pool).max(90),
  drafts: z.array(token).max(20),
  auto: z.boolean(),
  policy: z.enum(policies),
  sell: pct,
  reinvest: pct,
  next: n,
  miner: n,
  trader: n,
  migrated: z.boolean(),
});
export type Economy = z.infer<typeof economy>;
