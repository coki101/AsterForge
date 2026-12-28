import type { State } from "./schema";
import { preset } from "./economy-schema";
const brands = [
  ["LumaPay", "LUMA"],
  ["Ember Protocol", "EMBR"],
  ["Verdant Labs", "VRDT"],
  ["Driftwood Finance", "DRFT"],
  ["Arcadia Compute", "ARCA"],
  ["Cinder Network", "CNDR"],
  ["Meridian AI", "MRDN"],
  ["Harbor Vault", "HBR"],
  ["Kestrel Markets", "KSTR"],
  ["Bloom Ledger", "BLM"],
  ["Aurora Mesh", "AUM"],
  ["Quartz Relay", "QRTZ"],
];
const roots = [
  "Nival",
  "Velora",
  "Brisa",
  "Halcyon",
  "Altair",
  "Elara",
  "Coral",
  "Mistral",
  "Opaline",
  "Tidal",
  "Neon",
  "Asteria",
  "Juniper",
  "Lyric",
  "Sorrel",
];
const suffixes = [
  "Finance",
  "Network",
  "Labs",
  "Pay",
  "Compute",
  "Bridge",
  "Protocol",
  "Capital",
];
export function identity(index: number) {
  const n = index - brands.length;
  const [name, symbol] = brands[index] ?? [
    roots[n % roots.length] +
      " " +
      suffixes[Math.floor(n / roots.length) % suffixes.length],
    roots[n % roots.length].slice(0, 3).toUpperCase() +
      suffixes[Math.floor(n / roots.length) % suffixes.length]
        .slice(0, 2)
        .toUpperCase(),
  ];
  return preset(symbol, name);
}
export function suggestion(s: State) {
  const taken = new Set(
    [...s.projects, ...s.economy.drafts].map((x) => x.symbol),
  );
  for (let i = 0; i < 132; i++) {
    const c = identity(i);
    if (!taken.has(c.symbol)) return c;
  }
  throw Error("No names available");
}
// Only relabel known template projects. Preserve tickers used in balances and event history.
export function upgradeNames(state: State) {
  for (const [i, p] of state.economy.pools.entries()) {
    if (p.manual) continue;
    const x = state.projects.find((v) => v.id === p.id);
    if (
      !x ||
      !x.name.endsWith(" " + x.symbol) ||
      !/^A[A-Z0-9]+$/.test(x.symbol)
    )
      continue;
    x.name = p.c.name = identity(12 + i).name;
  }
}
