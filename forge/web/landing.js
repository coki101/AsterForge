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
];
export function landing(roles, icons, logo) {
  const cta =
    '<a class="primary" href="#studio">Create Agent <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a>';
  const word = `<a class="brand" href="#home">${logo}${brand}</a>`;
  const cards = (numbers) =>
    missions
      .map(
        ([name, r, input, goal], i) => `
 <button data-task="${i}">${numbers ? "<em>0" + (i + 1) + ' <span><svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></span></em>' : icons[r]}
 <strong>${name}</strong><p>${goal}</p>${numbers ? "" : "<small>" + roles[r] + "</small>"}</button>`,
      )
      .join("");
  return `<header>${word}<nav><a href="#templates">Templates</a><a href="#workflow">Workflow</a><a href="#cases">Use cases</a><a href="#tools">Integrations</a><a href="#faq">FAQs</a></nav>
 <a class="source" href="${repository}">GitHub <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a>${cta}</header>
 <main id="home" class="dots">
 <div class="intro"><h1>Create your agent.<br>Give it a mission.<br><em>Watch it work.</em></h1>
 <div class="row">${cta}<a class="outline" href="#templates">Explore Templates ↓</a></div>
 <div id="chain" class="row"><button id="phantom" class="outline">Connect Phantom</button><span id="mint"></span><a id="social" href="${links.x || "https://x.com/intent/post?text=" + encodeURIComponent(brand)}">${links.x ? "X" : "Share on X"} <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a></div>
 <div id="wallet" role="status"></div><div class="hint">${icons.join("")} Public checks · Local AI · Sandbox</div></div>
 <div id="studio" class="panel"><div class="bar">● ● ●　 Agent studio <a id="identity" href="#account">Sign in</a><a href="#home" class="back">← Home</a></div>
 <div class="layout"><aside></aside><article></article></div></div>
 <div class="strip"><small>Available locally</small><b>Mission editor</b><b>Browser storage</b><b>JSON export</b><b>Draft archive</b></div></main>
 <div id="tour">
 <section id="templates" class="dots"><h2>Start with a mission.<br>Make it your own.</h2><p>Choose a starting point, add your sources and define what a useful answer looks like.</p>
 <div class="row"><a class="primary" href="#cases">Explore all missions</a><button id="pause">Pause</button></div>
 <div class="list" aria-label="Mission templates" tabindex="0">${cards(false)}</div></section>
 <section class="light split" id="workflow"><div><small>Workflow guide</small><h2>From a question<br>to a report.</h2><p id="explain" aria-live="polite">${steps[0][1]}</p></div>
 <div class="circuit"><svg viewBox="0 0 400 400"><path d="M200 45 334 122V278L200 355 66 278V122Z" stroke="currentColor" stroke-dasharray="4 5" fill="#00000006"/></svg>
 ${steps.map(([name], i) => `<button data-step="${i}" aria-pressed="${i === 0}">${name}</button>`).join("")}</div></section>
 <section id="cases"><small>Use cases</small><h2>What would you like<br>to find out?</h2><p>Choose a task to see its required inputs and edit the expected result.</p><div class="grid">${cards(true)}</div></section>
 <section id="tools" class="outline"><h2>Know what each tool can access.</h2><p>Open a tile to check availability, permissions and setup.</p>
 <div class="mosaic">${tools.map(([name], i) => `<button data-tool="${i}"><svg viewBox="0 0 40 40"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="${symbols[i]}"/></g></svg>${name}</button>`).join("")}</div></section>
 <section id="stack" class="split"><div><small>Configuration</small><h2>Your agent. Your tools.<br>Your limits.</h2><p>Choose a specialty for your draft. Public checks use a fixed workflow. Open the editor for local generation or isolated JavaScript tests.</p></div>
 <div class="panel"><div class="bar">● ● ●　 Your stack</div><article>Specialty<div class="choices">${roles.map((r, i) => `<button data-role="${i}">${r}</button>`).join("")}</div>Model<div class="choices"><button disabled>OpenHands + local Qwen (optional)</button></div>Environment<div class="choices"><button aria-pressed="true" disabled>Read-only checks</button><button disabled>JavaScript sandbox</button></div><a href="#studio" class="primary">Open editor <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a></article></div></section>
 <section class="light dots split"><div><h2>Follow the evidence.</h2><p>Ask for a link, revision or signature for every claim. Check the original source before sharing a conclusion.</p></div>
 <div><small>Report structure · Sample outline</small><h3>Question and scope</h3><hr>Sources and retrieval dates<hr>Findings and supporting evidence<hr>Unresolved questions</div></section>
 <section class="tracks"><div><h2>One studio.<br>Three specialties.</h2><p>Start with the kind of evidence you need.</p></div>
 ${roles.map((r, i) => `<article class="outline">${icons[i]}<small>${r}</small><h3>${missions[i][0]}</h3><p>${missions[i][3]}</p><button class="primary" data-task="${i}">Create draft <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></button></article>`).join("")}</section>
 <section class="panel split"><div><small>Agent controls</small><h2>Decide where your agent stops.</h2><p>Review requested tools and set a budget. These limits are saved with the draft. Only explicitly authorized public reads can run.</p>
 <div class="row"><a href="#settings" class="outline">Tools & budget</a><a href="#runs">Action log <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a></div></div>
 <svg id="cube" tabindex="0" role="img" aria-label="Permission boundary" viewBox="-250 -200 500 400"><g stroke="currentColor" fill="none">
 ${Array.from({ length: 12 }, (_, i) => `<path opacity=".23" transform="rotate(${i * 30})" d="M120 0 240 0"/>`).join("")}
 <g id="volume"><path d="M-94 -54 0 -108 94 -54V54L0 108 -94 54ZM-94 -54 0 0 94 -54M0 0V108"/><path opacity=".3" stroke-dasharray="4" d="M0 -108V0L94 54M0 0 -94 54"/></g></g></svg></section>
 <section id="faq" class="split"><div><h2>FAQs</h2><p>Drafts, access and privacy.</p><a href="#settings" class="outline">Open settings</a></div><div>${faq.map(([q, a], i) => `<details id="q${i}"><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></section>
 <footer class="dots"><h2>Give your first agent a mission.</h2><p>Start with a question you want answered.</p>${cta}${word}
 <div class="row"><a href="#q3">Privacy</a><a href="${repository.replace("/tree/", "/blob/")}/LICENSE">Attributions</a><a href="${links.x || "https://x.com/intent/post?text=" + encodeURIComponent(brand)}">${links.x ? "X" : "Share on X"} <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a></div></footer></div>
 <dialog><h3></h3><p></p><button class="primary">Close</button></dialog>`;
}
