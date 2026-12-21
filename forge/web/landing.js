import { header, hero, icon } from "./components.js";
import { missions, steps, tools, faq } from "./catalog.js";
import { brand, repository, links } from "./config.ts";
const symbols = [
  "M13 6H9V16L5 20 9 24V34H13M27 6H31V16L35 20 31 24V34H27",
  "M5 9Q20 -1 35 9V31Q20 41 5 31ZM5 9Q20 20 35 9M5 20Q20 31 35 20",
  "M10 7V26Q10 32 16 32H29M10 19H22Q29 19 29 12V6M5 7H15M24 6H34M24 32H34",
  "M20 3A17 17 0 1 1 19.9 3M3 20H37M20 3Q4 20 20 37Q36 20 20 3",
  "M15 5H25M18 5V17L6 34H34L22 17V5M13 25H27",
  "M9 7H36L31 12H4ZM4 18H31L36 23H9ZM9 29H36L31 34H4Z",
  "M4 6H36V34H4ZM14 6V34M14 15H36",
  "M20 3 35 11V29L20 37 5 29V11ZM5 11 20 20 35 11M20 20V37",
  "M20 4A16 16 0 1 1 19.9 4M20 10V20L28 25",
  "M4 10Q20 -1 36 10V30Q20 41 4 30ZM4 10Q20 21 36 10M4 20Q20 31 36 20",
  "M20 3 35 28H5ZM5 12H35L20 37Z",
];
export function landing(roles, icons, logo) {
  const forward = icon("M5 19 19 5M6 5h13v13");
  const cta =
    '<a class="primary" href="#command">LAUNCH ' +
    brand.toUpperCase() +
    " " +
    forward +
    "</a>";
  const word = `<a class="brand" href="#home">${logo}${brand}</a>`;
  const cards = (numbers) =>
    missions
      .map(
        ([name, r, , goal], i) => `
 <button data-task="${i}">${numbers ? "<em>0" + (i + 1) + ' <span><svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></span></em>' : icons[r]}
 <strong>${name}</strong><p>${goal}</p>${numbers ? "" : "<small>" + roles[r] + "</small>"}</button>`,
      )
      .join("");
  return `${header(word)}
 <main id="home">${hero(logo)}
 <div id="studio" class="panel"><h1 class="studioTitle">Agent studio</h1><h2 class="editorTitle">Agent configuration</h2><div class="bar">Agent studio <a href="#command">Command Center</a><a id="identity" href="#account">Sign in</a><a href="#home" class="back">Home</a></div>
 <div class="layout"><aside></aside><article></article></div></div>
 </main>
 <div id="tour" role="region" aria-label="Explore the platform">
 <section id="ecosystem"><small>Specialties</small><h2>Agent Ecosystem</h2><div class="tracks">
 ${roles.map((r, i) => `<article class="outline"><div class="portrait">${icons[i]}</div><h3>${r}</h3><p>${["Compare a public repository’s README with branch metadata and recent commits.", "Inspect a public commit or pull request for whitespace errors and conflict markers.", "Check a finalized Mainnet snapshot, mint authorities and recent signatures."][i]}</p><button class="outline" data-task="${i}">Configure agent ${forward}</button></article>`).join("")}</div></section>
 <section id="templates" class="dots"><h2>Start with a mission.<br>Make it your own.</h2><p>Choose a starting point, add your sources and define what a useful answer looks like.</p>
 <div class="row"><a class="primary" href="#cases">Explore all missions</a><button id="pause">Pause</button></div>
 <div class="list" aria-label="Mission templates" tabindex="0">${cards(false)}</div></section>
 <section class="light split" id="workflow"><div><small>Workflow guide</small><h2>How It Works</h2><p id="explain" aria-live="polite">${steps[0][1]}</p></div>
 <div class="flow"><svg hidden viewBox="0 0 400 400"><path d="M200 45 334 122V278L200 355 66 278V122Z" stroke="currentColor" stroke-dasharray="4 5" fill="#00000006"/></svg>
 ${steps.map(([name], i) => `<button data-step="${i}" aria-pressed="${i === 0}">0${i + 1}　${name}</button>`).join("")}</div></section>
 <section id="cases"><small>Use cases</small><h2>What would you like<br>to find out?</h2><p>Choose a task to see its required inputs and edit the expected result.</p><div class="grid">${cards(true)}</div></section>
 <section id="tools" class="outline"><h2>Technology &amp; Integrations</h2><p>GitHub, Solana and PostgreSQL support signed-in checks. Use hosted SmolLM2 and QuickJS after signing in, or run QuickJS in this browser. Local OpenHands uses Qwen.</p>
 <div class="mosaic">${tools.map(([name], i) => `<button data-tool="${i}"><svg viewBox="0 0 40 40"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="${symbols[i]}"/></g></svg>0${i + 1}　${name}</button>`).join("")}</div></section>
 <section id="stack" class="split"><div><small>Configuration</small><h2>Your agent. Your tools.<br>Your limits.</h2><p>Choose a specialty for your draft. Public checks use a fixed workflow. Open the editor for hosted or local generation or isolated JavaScript tests.</p></div>
 <div class="panel"><div class="bar">● ● ●　 Your stack</div><article>Specialty<div class="choices">${roles.map((r, i) => `<button data-role="${i}">${r}</button>`).join("")}</div>Model<div class="choices"><button disabled>Hosted SmolLM2 · Local OpenHands</button></div>Environment<div class="choices"><button aria-pressed="true" disabled>Read-only checks</button><button disabled>JavaScript sandbox</button></div><a href="#studio" class="primary">Open editor <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a></article></div></section>
 <section class="light dots split"><div><h2>Follow the evidence.</h2><p>Ask for a link, revision or signature for every claim. Check the original source before sharing a conclusion.</p></div>
 <div><small>Report structure · Sample outline</small><h3>Question and scope</h3><hr>Sources and retrieval dates<hr>Findings and supporting evidence<hr>Unresolved questions</div></section>
 <section class="panel split"><div><small>Agent controls</small><h2>Decide where your agent stops.</h2><p>Review requested tools and set a budget. These limits are saved with the draft. Only explicitly authorized public reads can run.</p>
 <div class="row"><a href="#settings" class="outline">Tools & budget</a><a href="#runs">Action log <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a></div></div>
 <svg id="cube" tabindex="0" role="img" aria-label="Permission boundary" viewBox="-250 -200 500 400"><g stroke="currentColor" fill="none">
 ${Array.from({ length: 12 }, (_, i) => `<path opacity=".23" transform="rotate(${i * 30})" d="M120 0 240 0"/>`).join("")}
 <g id="volume"><path d="M-94 -54 0 -108 94 -54V54L0 108 -94 54ZM-94 -54 0 0 94 -54M0 0V108"/><path opacity=".3" stroke-dasharray="4" d="M0 -108V0L94 54M0 0 -94 54"/></g></g></svg></section>
 <section id="faq" class="split"><div><h2>FAQs</h2><p>Drafts, access and privacy.</p><a href="#settings" class="outline">Open settings</a></div><div>${faq.map(([q, a], i) => `<details id="q${i}"><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></section>
 </div><footer class="dots"><h2>Build the intelligence that works for you.</h2><p>Start with a question you want answered.</p>${cta}${word}
 <div class="row"><a href="${repository}">GitHub</a><a href="#q3">Privacy</a><a href="${repository.replace("/tree/", "/blob/")}/LICENSE">Attributions</a><a href="${links.x || "https://x.com/intent/post?text=" + encodeURIComponent(brand)}">${links.x ? "X" : "Share on X"} <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a></div></footer>
 <dialog aria-labelledby="modalHeading"><h3 id="modalHeading"></h3><p></p><button class="primary">Close</button></dialog>`;
}
