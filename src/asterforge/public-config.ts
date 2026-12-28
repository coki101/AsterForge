import { tokenCA } from "./token-config.ts";
export const identity = {
  name: "ASTERFORGE",
  ticker: "$AFORGE",
  network: "Solana",
  cluster: "mainnet-beta",
  ca: tokenCA,
  domain: "https://asterforge.onrender.com",
  github: "https://github.com/coki101/AsterForge",
  explorer: "https://explorer.solana.com/address/" + tokenCA,
  pump: "https://pump.fun/coin/" + tokenCA,
  dex: "https://dexscreener.com/solana/" + tokenCA,
  jupiter: "https://jup.ag/swap/SOL-" + tokenCA,
};
export function publicConfig(profile = "") {
  return {
    ...identity,
    buy: identity.ca ? identity.jupiter : "",
    x: /^https:\/\/(www\.)?x\.com\/[a-zA-Z0-9_]{1,15}\/?$/.test(profile)
      ? profile
      : "",
  };
}
