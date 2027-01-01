import { tokenCA } from "./token-config.ts";
export const ASTERFORGE_CONFIG = {
  brand: {name:"AsterForge", tokenName:"AsterForge", tokenSymbol:"ASTERF"},
  token: {mint:tokenCA, network:"mainnet-beta"},
  social: {x:"", github:"https://github.com/coki101/AsterForge"},
  platform: {name:"ASTER CORE", agents:["prometheus","genesis","sentinel","helios","nexus"]},
} as const;
const {brand,token,social}=ASTERFORGE_CONFIG;
export const identity = {
  name: brand.name.toUpperCase(),
  ticker: "$"+brand.tokenSymbol,
  network: "Solana",
  cluster: token.network,
  ca: tokenCA,
  domain: "https://asterforge.onrender.com",
  github: social.github,
  explorer: "https://explorer.solana.com/address/" + tokenCA,
  pump: "https://pump.fun/coin/" + tokenCA,
  dex: "https://dexscreener.com/solana/" + tokenCA,
  jupiter: "https://jup.ag/swap/SOL-" + tokenCA,
};
export function publicConfig(profile: string = social.x) {
  return {
    ...identity,
    buy: identity.ca ? identity.jupiter : "",
    x: /^https:\/\/(www\.)?x\.com\/[a-zA-Z0-9_]{1,15}\/?$/.test(profile)
      ? profile
      : "",
  };
}
