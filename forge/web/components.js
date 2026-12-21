import { schematic } from "./fallback.js";
import { brand, repository, links } from "./config.ts";
export const icon = (path) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const arrow = icon("M5 12h14m-6-6 6 6-6 6"),
  wallet = icon("M19 8V5H5a2 2 0 000 4h16v11H5a2 2 0 01-2-2V7m18 6h-5v3h5");
const social = `<a href="${links.x || "https://x.com/intent/post?text=" + encodeURIComponent(brand)}" aria-label="${links.x ? "Twitter / X" : "Share on X"}" title="${links.x ? "Twitter / X" : "Share on X"}">${icon("M3 3h5l13 18h-5zM21 3l-7.5 8M3 21l7.5-8")}</a>`;
export function header(word) {
  return `<header>${word}<button id="toggle" aria-expanded="false" aria-controls="links" aria-label="Navigation menu">${icon("M3 6h18M3 12h18M3 18h18")}</button>
<div id="links"><nav aria-label="Main"><a href="#workflow">Platform</a><a href="#ecosystem">Agents</a><a href="#studio">Studio</a><a href="#templates">Missions</a><a href="${repository.replace("/tree/", "/blob/")}/forge/ENTREGA.md">Documentation</a></nav>
<div class="account">${social}<button id="connect" class="outline">${wallet}Connect Wallet</button><a id="session" href="#account">Sign In</a><a class="primary" href="#command">Launch App ${icon("M5 19 19 5M6 5h13v13")}</a></div></div></header><div id="notice"></div>`;
}
export function hero(logo) {
  return `<div class="fold"><div class="stage">
<div class="pitch"><div class="kicker"><b>${brand.toUpperCase()}</b><i></i>THE AUTONOMOUS INTELLIGENCE FACTORY</div>
<h1>Intelligence,<br>engineered<br><em>to act.</em></h1>
<p>Create specialized agents, connect powerful tools and turn complex missions into actionable results.</p>
<div class="actions"><button id="create" class="primary">CREATE AGENT ${arrow}</button><a class="outline" href="#templates">${icon("M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z")} EXPLORE MISSIONS</a></div></div>
<div class="instrument"><div id="core" role="img" aria-label="Aster Core, illustrative processor with floating circuits and orbital nodes">${schematic(logo)}</div>
<div class="legend"><span>ASTER CORE</span><button id="motion" aria-label="Toggle core animation">Pause</button></div></div></div>
<div class="web3"><div id="chain">${logo}<strong>${links.token || brand} ${links.ticker || ""}</strong>
<span id="mint">${links.mint ? "Verifying Mainnet…" : "Contract not set <button disabled>Copy CA</button><button disabled>BUY-IN</button>"}</span>
<button id="phantom">${wallet}Connect Phantom</button>${social}</div>
<div class="messages"><div id="wallet" role="status"></div></div></div></div>`;
}
