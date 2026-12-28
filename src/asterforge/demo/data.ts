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

export const usd = (v: number) =>
  v.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const money = (cents: number) => usd(cents / 100);
export const periods = {
  "1m": 60,
  "5m": 300,
  "1h": 3600,
  "4h": 14400,
  "1D": 86400,
};
export type Period = keyof typeof periods;
export const intervals = Object.keys(periods) as Period[];
export const roles = ["Trading", "Mining", "Launchpad"] as const;
export const names = ["NEXUS", "HELIOS", "GENESIS"] as const;
export const paths = ["trading", "mining", "launchpad"];
export const markets = ["SOL", "BTC", "ETH"] as const;
export const strategies = [
  ["Momentum", "Mean Reversion", "Trend Following", "Breakout", "DCA"],
  ["Auto Mining", "Selective Mining", "Smart Mining"],
  ["Gradual release", "Fixed allocation"],
];
export const risks = ["Conservative", "Balanced", "Aggressive"] as const;
export const categories = [
  "Artificial Intelligence",
  "AI Agents",
  "Gaming",
  "DeFi",
  "Infrastructure",
  "Computing",
  "Robotics",
  "Data Networks",
  "Privacy",
  "Energy",
];
export const details = [
  "NEXUS prioritizes launches that pass screening. Set your trading limits and review each simulated entry, exit and result.",
  "HELIOS distributes new tokens to stakers over time. Choose your pools and track the virtual rewards available to claim.",
  "GENESIS turns your launch plan into a token. Set the supply, liquidity and fees, then review how tokens are allocated before launch.",
];
