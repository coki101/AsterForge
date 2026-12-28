import { tokenCA } from "../token-config";
const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function validAddress(key: string) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(key)) return false;
  const n = Array.from(key).reduce(
    (v, d) => v * 58n + BigInt(alphabet.indexOf(d)),
    0n,
  );
  return (
    (key.match(/^1*/)?.[0].length ?? 0) +
      (n === 0n ? 0 : Math.ceil(n.toString(16).length / 2)) ===
    32
  );
}
const ca = validAddress(tokenCA) ? tokenCA : "";
const profile = import.meta.env.VITE_ASTERFORGE_X_URL || "";
export const project = {
  name: "ASTERFORGE",
  ticker: "$AFORGE",
  network: "Solana",
  ca,
  buy: ca ? "https://jup.ag/swap/SOL-" + ca : "",
  x: /^https:\/\/(www\.)?(x|twitter)\.com\/[a-zA-Z0-9_]{1,15}\/?$/.test(profile)
    ? profile
    : "",
  simulationMode: true,
};

export type Role = "Trading" | "Mining" | "Launchpad";
export type AgentStatus = "Preview" | "Paused" | "Draft";
export interface AgentConfiguration {
  name: string;
  role: Role;
  avatar: string;
  capital: number;
  risk: string;
  strategy: string;
}
export interface Agent extends AgentConfiguration {
  id: string;
  status: AgentStatus;
  task: string;
  detail: string;
  path: string;
}
export interface TradingPosition {
  pair: string;
  quantity: number;
  entry: number;
}
export interface TradingOrder extends TradingPosition {
  side: "Buy" | "Sell";
  time: string;
}
export interface MarketCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
export interface MiningMetrics {
  hashrate: number;
  uptime: number;
  rigs: number;
}
export interface MiningReward {
  time: string;
  btc: number;
}
export interface LiquidityPool {
  pair: string;
  tvl: number;
}
export interface LaunchProject {
  symbol: string;
  progress: number;
  pools: LiquidityPool[];
}
export interface TreasuryTransaction {
  time: string;
  agent: string;
  description: string;
  usd: number;
}
export interface TreasuryBalance {
  cash: number;
  assets: number;
  reserved: number;
}
export interface ActivityEvent {
  time: string;
  agent: string;
  title: string;
  description: string;
}
export interface SimulationState {
  agents: Agent[];
  orders: TradingOrder[];
  positions: TradingPosition[];
  mining: MiningMetrics;
  rewards: MiningReward[];
  launch: LaunchProject;
  treasury: TreasuryBalance;
  ledger: TreasuryTransaction[];
  events: ActivityEvent[];
  pnl: number;
  winRate: number;
}
export const roles: Role[] = ["Trading", "Mining", "Launchpad"];
export const paths = ["trading", "mining", "launchpad"];
export const names = ["NEXUS", "HELIOS", "GENESIS"];
export const strategies = [
  ["Momentum", "Mean reversion"],
  ["Efficiency", "Throughput"],
  ["Gradual release", "Fixed allocation"],
];
// One illustrative snapshot. No balances or transactions are fetched or submitted.
const orders: TradingOrder[] = [
  { pair: "SOL/USDC", quantity: 12, entry: 147.98, side: "Buy", time: "22:14" },
  { pair: "SOL/USDC", quantity: 8, entry: 150.21, side: "Sell", time: "18:09" },
];
const rewards = [
  { time: "21:32", btc: 0.0000387 },
  { time: "16:00", btc: 0.0000391 },
];
const launch = {
  symbol: "ORBIT",
  progress: 68,
  pools: [{ pair: "ORBIT / USDC", tvl: 5000 }],
};
export const sample: SimulationState = {
  agents: roles.map((role, i) => ({
    id: paths[i],
    name: names[i],
    role,
    avatar: names[i],
    path: paths[i],
    status: "Preview",
    risk: "Balanced",
    strategy: strategies[i][0],
    capital: [10000, 3000, 5000][i],
    task: [
      "Analyzing SOL / USDC",
      "Optimizing hashrate",
      "Preparing liquidity",
    ][i],
    detail: [
      "Compares price momentum and tracks virtual SOL positions.",
      "Monitors virtual rigs and estimates mining rewards.",
      "Stages a token launch and allocates virtual liquidity.",
    ][i],
  })),
  orders,
  positions: [orders[0]],
  rewards,
  launch,
  mining: { hashrate: 128, uptime: 99.98, rigs: 4 },
  pnl: 348.2,
  winRate: 68.4,
  treasury: { cash: 18077.06, assets: 1783.44, reserved: 5000 },
  ledger: [
    ...orders.map((o) => ({
      agent: names[0],
      time: o.time,
      description: o.side + " SOL",
      usd: o.entry * o.quantity * (o.side === "Buy" ? -1 : 1),
    })),
    {
      agent: names[2],
      time: "20:47",
      description: "Liquidity reserve",
      usd: -5000,
    },
  ].sort((a, b) => b.time.localeCompare(a.time)),
  events: [
    ...orders.map((o) => ({
      time: o.time,
      agent: names[0],
      title: o.side + " · " + o.quantity + " SOL",
      description: "SOL / USDC · $" + o.entry,
    })),
    ...rewards.map((r) => ({
      time: r.time,
      agent: names[1],
      title: "Mining reward",
      description: "+" + r.btc.toFixed(7) + " BTC",
    })),
    {
      time: "20:47",
      agent: names[2],
      title: "Liquidity reserved",
      description: "ORBIT / USDC · $5,000",
    },
  ].sort((a, b) => b.time.localeCompare(a.time)),
};
export const usd = (v: number) =>
  v.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const periods = {
  "1m": 60,
  "5m": 300,
  "1h": 3600,
  "4h": 14400,
  "1D": 86400,
};
export type Period = keyof typeof periods;
// Fixed educational series independent of the clock. Replace with market adapter in phase two.
export function candles(period: Period): MarketCandle[] {
  const step = periods[period],
    end = 1798416000;
  const price = (n: number) =>
    148.62 +
    Math.sin(n / 11) * 2.1 +
    Math.sin(n / 2.1) * 0.52 +
    Math.sin(n * step) * 0.45 +
    n * 0.037;
  return Array.from({ length: 210 }, (_, i) => {
    const n = i - 209,
      open = price(n - 1),
      close = price(n);
    return {
      time: end + n * step,
      open,
      close,
      high: Math.max(open, close) + 0.32,
      low: Math.min(open, close) - 0.24,
      volume: Math.round(100 + Math.abs(open - close) * 370),
    };
  });
}
