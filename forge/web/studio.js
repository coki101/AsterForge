import { panel, resetLab, attachLab } from "./lab.js";
import { brand, repository, publicOrigin } from "./config.ts";
import { templates, parseDraft, formats } from "../contract.ts";
import { missions, steps, tools } from "./catalog.js";
import { landing } from "./landing.js";
import logo from "./mark.svg?raw";
import research from "./researcher.svg?raw";
import dev from "./developer.svg?raw";
import analyst from "./analyst.svg?raw";

const roles = Object.keys(templates),
  icons = [research, dev, analyst];
const $ = (q) => document.querySelector(q);
const key = "forge.agents.v2";
const legacy = "forge.draft.v1";
const pages = ["Agents", "Templates", "Runs", "Automations", "Settings"];
const fresh = (r = 0) => ({
  id: crypto.randomUUID(),
  role: roles[r],
  name: roles[r],
  goal: templates[roles[r]],
  format: "Brief",
  tone: "Concise",
  memory: "",
  cap: 0,
  minutes: 10,
  access: [],
  archived: false,
  target: "",
  activity: false,
});
import {
  api,
  signed,
  login,
  forget,
  historyPanel,
  wallet,
  followCore,
} from "./remote.js";
let user = "",
  prior = null,
  submitting = false;
const scope = () =>
  draft.role === "Solana Analyst"
    ? "Public Solana address"
    : draft.role === "Developer"
      ? "GitHub pull request or commit URL"
      : "GitHub owner/repository";
let saved = [],
  draft = fresh(),
  warning = "",
  dirty = false,
  snapshot;
function validate(d) {
  const core = parseDraft({ role: d.role, goal: d.goal, format: d.format });
  if (
    ![d.name, d.memory, d.tone].every((x) => typeof x === "string") ||
    !d.name.trim() ||
    d.name.length > 70 ||
    d.memory.length > 700 ||
    d.tone.length > 200 ||
    !Number.isInteger(d.minutes) ||
    d.minutes < 1 ||
    d.minutes > 120 ||
    !Number.isFinite(d.cap) ||
    d.cap < 0 ||
    d.cap > 1000 ||
    !Array.isArray(d.access) ||
    !d.access.every((n) => [2, 3, 4, 5].includes(n)) ||
    typeof d.id !== "string" ||
    typeof d.archived !== "boolean"
  )
    throw Error("Check name, time and budget limits.");
  for (const field of [d.name, d.memory, d.tone, d.goal, d.target || ""]) {
    if (field.trim()) parseDraft({ ...core, goal: field });
    if (
      /(?:password|token|key|secret)\s*[:=]|bearer\s+\S+|(?:secret|seed phrase|private key)\s*[:=]|:\/\/[^/\s]+:[^/\s]+@|\b[A-Fa-f0-9]{64}\b|\b[A-Za-z0-9_-]{80,}/i.test(
        field,
      )
    )
      throw Error("Remove credentials from this draft.");
  }
  return { ...d, ...core };
}
try {
  snapshot = localStorage.getItem(key);
  if (snapshot) {
    const data = JSON.parse(snapshot);
    saved = data.items.map(validate);
    draft = structuredClone(
      saved.find((a) => !a.archived && a.id === data.active) ||
        saved.find((a) => !a.archived) ||
        draft,
    );
  } else if (localStorage.getItem(legacy)) {
    draft = validate({
      ...draft,
      ...parseDraft(JSON.parse(localStorage.getItem(legacy))),
    });
    draft.name = draft.role;
    saved = [structuredClone(draft)];
  }
} catch {
  warning =
    "Could not read local drafts. Export your work and check browser storage.";
}
function persist(items, active) {
  if (warning || localStorage.getItem(key) !== snapshot)
    throw Error(
      "Storage changed or unavailable. Export your mission and reload.",
    );
  const next = JSON.stringify({ items, active });
  localStorage.setItem(key, next);
  snapshot = next;
  saved = items;
}
function say(message) {
  $("output").textContent = message;
}
async function save() {
  if (signed()) {
    const clean = validate(draft);
    const stored = await api("/agents", clean);
    saved = [stored, ...saved.filter((x) => x.id !== stored.id)];
    draft = structuredClone(stored);
    dirty = false;
    say(
      "Private version " + stored.version + " saved. Existing schedule paused.",
    );
    return;
  }
  const clean = validate(draft);
  persist([...saved.filter((a) => a.id !== clean.id), clean], clean.id);
  dirty = false;
  say("Draft saved on this device.");
}
function select(next) {
  if (dirty && !confirm("Discard unsaved changes?")) return;
  draft = structuredClone(next);
  dirty = !saved.some((a) => a.id === draft.id);
  location.hash = "studio";
  render();
  scrollTo(0, 0);
}
const route = () => location.hash.slice(1).toLowerCase();
const nav = () =>
  pages
    .map(
      (p) =>
        `<a href="#${p.toLowerCase()}" class="${p.toLowerCase() === route() ? "selected" : ""}">${p}</a>`,
    )
    .join("");
const roleButtons = () =>
  roles
    .map((r, i) => `<button data-role="${i}">${icons[i]}${r}</button>`)
    .join("");
const commands = `<div class="row"><button id="save" class="primary">Save draft</button><button id="export" class="outline">Export JSON</button></div>`;
function fields() {
  return `<small>Mission editor</small><h3>${icons[roles.indexOf(draft.role)]}${draft.role}</h3>
 <label>What should your agent do?<textarea id="goal" maxlength="1500" rows="4"></textarea></label>
 Output format<div class="choices">${formats.map((f) => `<button data-format="${f}">${f}</button>`).join("")}</div>
 <p class="note">${signed() ? "Private versioned storage · " + user : "Keep secrets out of drafts. Stored on this device only."}</p>${commands}`;
}
function settings() {
  return `<label>Agent name<input id="name" maxlength="70"></label>
 Avatar & specialty<div class="choices">${roleButtons()}</div>
 <label>${scope()}<input id="target" maxlength="250"></label><label>Personality<input id="tone" maxlength="200"></label>
 <label>Optional memory<textarea id="memory" maxlength="700" rows="2"></textarea></label>
 <button id="clear">Clear memory</button>
 <label>Model<select disabled><option>Hosted SmolLM2 or local OpenHands</option></select></label>
 <fieldset><legend>Requested tools · Read only · No remote writes</legend>
 ${[2, 3, 4, 5].map((i) => `<label><input type="checkbox" data-access="${i}" ${draft.access.includes(i) ? "checked" : ""}>${tools[i][0]} — ${tools[i][1]}</label>`).join("")}</fieldset>
 <label>Budget limit (USD, 0–1000)<input type="number" id="cap" min="0" max="1000" step=".01"></label>
 <label>Time limit (1–120 minutes)<input id="minutes" type="number" min="1" max="120"></label>
 <div class="row"><a class="outline" href="#studio">Edit mission</a><button id="review">Review access <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></button></div>`;
}
let command,
  returnTo = "";
const deskHost = document.createElement("div");
document.body.append(deskHost);
function render() {
  const active =
    /^#command(\/|$)/.test(location.hash) && location.protocol !== "file:";
  const root = $("#root");
  root.style.display = active ? "none" : "";
  if (active) {
    resetLab();
    if (!command)
      import("./command.jsx")
        .then(({ mount }) => {
          if (!command && root.style.display === "none")
            command = mount(deskHost, {
              signIn() {
                returnTo = location.hash;
                location.hash = "account";
              },
              async sync() {
                saved = await api("/agents");
                if (!dirty && draft.version)
                  draft = structuredClone(
                    saved.find((a) => a.id === draft.id) || fresh(),
                  );
              },
              edit: select,
              prior(id) {
                prior = id;
                location.hash = "agents";
              },
            });
        })
        .catch(() => {
          deskHost.innerHTML =
            '<a href="#studio">Command Center unavailable. Open Studio</a>';
        });
    return;
  }
  command?.unmount();
  command = null;
  deskHost.replaceChildren();
  if (route() !== "account") returnTo = "";

  resetLab();
  const page = route();
  $("#identity").textContent = signed() ? "Agents" : "Sign in";
  $("#identity").href = signed() ? "#agents" : "#account";
  $("#session").textContent = signed() ? "My agents" : "Sign In";
  $("#session").href = signed() ? "#agents" : "#account";
  if (!signed()) delete $("#core").dataset.watch;
  const account = signed()
    ? '<button id="logout">Sign out</button>'
    : '<button id="signin">Sign in</button>';
  const wide =
    page === "account" ||
    page === "studio" ||
    (page !== "templates" && pages.some((p) => p.toLowerCase() === page));
  document.body.classList.toggle("wide", wide);
  document.querySelector("nav a:nth-child(2)").href = wide
    ? "#agents"
    : "#ecosystem";
  $("aside").innerHTML = wide
    ? nav() +
      '<a href="#studio">Editor</a><button id="new">+ New agent</button><a href="http://localhost:8000/" rel="noreferrer" target="_blank" title="Requires local npm run dev">Local Canvas <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a>'
    : "<small>Specialty</small>" +
      roleButtons() +
      '<a href="#settings">Settings <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a>';
  if (wide) $("aside").insertAdjacentHTML("beforeend", account);
  $("#studio .bar")
    .querySelectorAll(".drawer")
    .forEach((e) => e.remove());
  if (wide)
    $("#studio .bar").insertAdjacentHTML(
      "afterbegin",
      '<button class="drawer" aria-expanded="false" aria-controls="side">Menu</button>',
    );
  $("aside").id = "side";
  $("aside").classList.remove("open");
  let html = "";
  if (page === "account") {
    html = signed()
      ? '<h3>Private storage</h3><button id="erase">Delete my account and all data</button>'
      : `<h3>Private workspace</h3><p>Your draft stays open. Use a unique password. There is no password recovery.</p>
 <label>Username<input id="username" autocomplete="username" maxlength="32"></label><label>Password · 12–128 characters<input type="password" id="pass" autocomplete="current-password" maxlength="128"></label>
 <div class="row"><button id="login" class="primary">Sign in</button><button id="register" class="outline">Create account</button></div>`;
  } else if (page === "agents") {
    html =
      "<h3>Saved agents</h3>" +
      (saved.length
        ? saved.map((a, i) => `<button data-load="${i}"></button>`).join("")
        : "<p>No saved agents yet. Open the editor to save one.</p>");
  } else if (["runs", "automations"].includes(page)) {
    html = `<h3>${page === "runs" ? "Runs & action log" : "Daily checks"}</h3>${signed() ? '<div id="remote">Loading…</div>' : "<p>Sign in to manage private checks.</p>"}`;
  } else if (page === "settings")
    html =
      "<h3>Settings</h3>" +
      settings() +
      commands +
      (signed() ? '<a href="#account">Account & deletion</a>' : "");
  else
    html =
      fields() +
      (wide
        ? `<hr><h3>Public evidence check</h3>
 <p>${description()} The check uses the target below. For custom instructions, use hosted AI below. Only the local model receives optional memory.</p>
 <label>${scope()}<input id="target" maxlength="250"></label>
 ${draft.role === "Solana Analyst" ? '<label><input id="activity" type="checkbox">Include the latest ten signatures</label>' : ""}
 <label><input type="checkbox" data-access="${draft.role === "Solana Analyst" ? 5 : 2}" ${draft.access.includes(draft.role === "Solana Analyst" ? 5 : 2) ? "checked" : ""}>Allow this public read</label>
 <button class="primary" id="run">${signed() ? "Review & run" : "Sign in to run"}</button>
 ${prior ? '<button id="unlink">Remove previous sources</button>' : ""}`
        : "") +
      (wide
        ? `<div class="row"><a href="#settings">Settings <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></a><button id="duplicate">Duplicate</button><button id="archive">Archive</button><button id="review">Review access <svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M4 3H13V12" stroke="currentColor" fill="none" stroke-width="1.5"/></svg></button></div>`
        : "");
  if (page === "studio") html += panel;
  $("article").innerHTML = html + '<output aria-live="polite"></output>';
  document.querySelectorAll("[data-load]").forEach((b) => {
    const a = saved[+b.dataset.load];
    b.textContent = a.archived ? "Restore · " + a.name : a.name;
  });
  if (page === "studio")
    attachLab(() => validate(draft), repository, api, signed);
  if ($("#activity")) $("#activity").checked = !!draft.activity;
  if ($("#remote"))
    loadRemote(page, $("#remote")).catch((e) => {
      if ($("#remote")) $("#remote").textContent = e.message;
    });
  for (const k of [
    "target",
    "goal",
    "name",
    "tone",
    "memory",
    "minutes",
    "cap",
  ])
    if ($("#" + k)) $("#" + k).value = draft[k] ?? "";
  sync();
  say(warning);
  if (page === "q3") $("#q3").open = true;
  if (wide) scrollTo(0, 0);
  else if (
    [
      "home",
      "ecosystem",
      "templates",
      "faq",
      "workflow",
      "cases",
      "tools",
      "q3",
    ].includes(page)
  )
    document.getElementById(page).scrollIntoView();
}
function sync() {
  document
    .querySelectorAll("[data-role]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", roles[b.dataset.role] === draft.role),
    );
  document
    .querySelectorAll("[data-format]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.format === draft.format),
    );
}
function show(title, message) {
  $("dialog h3").textContent = title;
  $("dialog p").textContent = message;
  $("dialog").showModal();
}
async function handle(b) {
  const { task, role, format, step, tool, load } = b.dataset;
  if (task !== undefined) {
    const [name, r, input, goal, format] = missions[task];
    select({
      ...fresh(r),
      name,
      goal: input + ": […]\n" + goal,
      format,
      access: +task === 4 ? [4] : [],
      activity: +task === 5,
    });
  } else if (role !== undefined) {
    if (draft.goal === templates[draft.role])
      draft.goal = templates[roles[role]];
    if (roles.includes(draft.name)) draft.name = roles[role];
    if (draft.role !== roles[role]) {
      draft.target = "";
      draft.access = [];
      draft.activity = false;
    }
    draft.role = roles[role];
    dirty = true;
    render();
  } else if (format) {
    draft.format = format;
    dirty = true;
    sync();
  } else if (load !== undefined) {
    const a = saved[load];
    if (a.archived && signed()) {
      const r = await api("/agents", { ...a, archived: false });
      saved[load] = r;
      render();
      say("Restored.");
      return;
    } else if (a.archived) {
      persist(
        saved.map((x) => (x === a ? { ...x, archived: false } : x)),
        draft.id,
      );
      render();
      say("Restored.");
    } else select(a);
  } else if (step !== undefined) {
    $("#explain").textContent = steps[step][1];
    document
      .querySelectorAll("[data-step]")
      .forEach((x) => x.setAttribute("aria-pressed", x === b));
  } else if (tool !== undefined) {
    const [name, access, help] = tools[tool];
    show(
      name,
      ([0, 1, 4, 6, 7, 10].includes(+tool)
        ? "Available locally"
        : +tool === 9
          ? "Private storage"
          : [2, 5].includes(+tool)
            ? "Public checks with sign-in"
            : +tool === 8
              ? "Daily public checks"
              : "Not connected") +
        " · " +
        access +
        ". " +
        help,
    );
  } else
    switch (b.id) {
      case "save":
        await save();
        break;
      case "signin":
        location.hash = "account";
        break;
      case "login":
      case "register": {
        say("Connecting…");
        const name = await login("/" + b.id, {
          name: $("#username").value,
          password: $("#pass").value,
        });
        user = name;
        try {
          saved = await api("/agents");
          draft = { ...draft, id: crypto.randomUUID(), version: undefined };
          dirty = false;
          location.hash = returnTo || "studio";
          returnTo = "";
          render();
        } catch (e) {
          forget();
          throw e;
        }
        break;
      }
      case "erase":
        if (
          !confirm(
            "Delete your private versions, runs, sessions and links permanently?",
          )
        )
          break;
        await api("/delete", {});
        forget();
        location.reload();
        break;
      case "logout":
        await api("/logout", {});
        forget();
        location.reload();
        break;
      case "unlink":
        prior = null;
        render();
        break;
      case "run": {
        if (!signed()) {
          location.hash = "account";
          return;
        }
        validate(draft);
        if (
          !draft.target?.trim() ||
          !draft.access.includes(draft.role === "Solana Analyst" ? 5 : 2)
        )
          throw Error("Enter a target and allow the public read.");
        if (draft.access.includes(4))
          throw Error(
            "Remote tests are blocked. Uncheck Tests and use the JavaScript sandbox below.",
          );
        if (
          !confirm(
            description() +
              "\n" +
              draft.target +
              "\nRead only · 30 seconds · No model calls." +
              (prior ? " Attach previous source links." : "") +
              " Save private version if needed and run?",
          )
        )
          return;
        if (dirty || !draft.version) await save();
        const request = {
          agent: draft.id,
          version: draft.version,
          key: crypto.randomUUID(),
          previous: prior,
        };
        try {
          await api("/runs", request);
        } catch (e) {
          if (e instanceof TypeError || e.name === "TimeoutError")
            await api("/runs", request);
          else throw e;
        }
        prior = null;
        location.hash = "runs";
        break;
      }
      case "plan":
        await plan();
        break;
      case "create":
      case "new":
        select(fresh());
        break;
      case "duplicate":
        draft = {
          ...validate(draft),
          version: undefined,
          id: crypto.randomUUID(),
          name: draft.name.slice(0, 63) + " copy",
        };
        dirty = true;
        render();
        say("Copy created. Save to keep it.");
        break;
      case "archive": {
        const a = validate(draft);
        if (signed()) {
          const r = await api("/agents", { ...a, archived: true });
          saved = [r, ...saved.filter((x) => x.id !== a.id)];
        } else
          persist(
            [...saved.filter((x) => x.id !== a.id), { ...a, archived: true }],
            null,
          );
        draft = fresh();
        dirty = false;
        render();
        say("Archived. Restore from Agents.");
        break;
      }
      case "clear": {
        if (signed()) {
          draft.memory = "";
          $("#memory").value = "";
          await save();
          say("Memory cleared in this version. Previous versions retained.");
          break;
        }
        persist(
          saved.map((a) => (a.id === draft.id ? { ...a, memory: "" } : a)),
          draft.id,
        );
        draft.memory = "";
        $("#memory").value = "";
        say("Memory cleared.");
        break;
      }
      case "review":
        validate(draft);
        show(
          "Requested access",
          (draft.access.map((i) => tools[i][1]).join(", ") || "No tools") +
            " · $" +
            draft.cap +
            " maximum · " +
            draft.minutes +
            " min. Public checks are read only. AI drafts and isolated JavaScript run separately.",
        );
        break;
      case "export": {
        const { role, goal, format } = validate(draft);
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify({ role, goal, format }, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = "mission.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        break;
      }
    }
}
document.title = brand + " · Agent studio";
$("#root").innerHTML = landing(roles, icons, logo);
if (location.protocol === "file:")
  document
    .querySelectorAll('a[href="#command"]')
    .forEach((a) => (a.href = "#studio"));
wallet();
render();
window.addEventListener("hashchange", render);
followCore();
document.addEventListener("input", ({ target: t }) => {
  if (t.id === "sourceCode") return;
  if (t.id === "activity") draft.activity = t.checked;
  else if (t.dataset.access) {
    const i = +t.dataset.access;
    draft.access = t.checked
      ? [...new Set([...draft.access, i])]
      : draft.access.filter((n) => n !== i);
  } else if (t.id && Object.hasOwn(draft, t.id))
    draft[t.id] = t.type === "number" ? t.valueAsNumber : t.value;
  else return;
  dirty = true;
  say("");
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.closest(".lab, .report, #chain, header, #motion")) return;
  if (b.classList.contains("drawer")) {
    toggleDrawer();
    return;
  }
  if (submitting) return;
  submitting = true;
  try {
    const pending = handle(b);
    if (
      [
        "save",
        "run",
        "login",
        "register",
        "archive",
        "plan",
        "logout",
      ].includes(b.id)
    ) {
      b.disabled = true;
      document
        .querySelectorAll("article input, article textarea")
        .forEach((el) => (el.readOnly = true));
    }
    await pending;
  } catch (err) {
    say(err.message);
  } finally {
    b.disabled = false;
    document
      .querySelectorAll("article input, article textarea")
      .forEach((el) => (el.readOnly = false));
    submitting = false;
  }
});
$("dialog button").onclick = () => $("dialog").close();
import { enhance, visuals } from "./motion.js";
enhance();
visuals();

function description() {
  return draft.role === "Researcher"
    ? "Compare README branch references with GitHub metadata and the last three commits."
    : draft.role === "Developer"
      ? "Check the public diff for whitespace and conflict markers. No code execution."
      : "Read a finalized Mainnet snapshot.";
}
function toggleDrawer() {
  const open = $("aside").classList.toggle("open");
  $(".drawer").setAttribute("aria-expanded", open);
  if (open) $("aside a").focus();
  else $(".drawer").focus();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("aside.open")) toggleDrawer();
  if (e.key === "Enter" && e.target.id === "pass") $("#login")?.click();
});
async function loadRemote(page, host) {
  if (page === "runs")
    return historyPanel(host, (id) => {
      prior = id;
      location.hash = "agents";
    });
  const plans = await api("/plans");
  if (!host.isConnected) return;
  host.innerHTML = `<p>Daily checks use the saved version and may start late when this free service sleeps. Saving changes pauses the schedule.</p>
 <label>Saved agent<select id="scheduleAgent"></select></label>
 <label>Time zone<input id="zone" maxlength="64"></label>
 <label>Hour (0–23)<input type="number" id="hour" min="0" max="23" value="9"></label>
 <label><input id="paused" type="checkbox">Paused</label>
 <p id="next"></p><button class="primary" id="plan">Save schedule</button>`;
  const agents = saved.filter((a) => !a.archived);
  if (!agents.length) {
    host.textContent = "Save a private agent to schedule checks.";
    return;
  }
  for (const a of agents) $("#scheduleAgent").add(new Option(a.name, a.id));
  function refresh() {
    const p = plans.find((x) => x.agent === $("#scheduleAgent").value);
    $("#zone").value =
      p?.zone || Intl.DateTimeFormat().resolvedOptions().timeZone;
    $("#hour").value = p?.hour ?? 9;
    $("#paused").checked = p?.paused ?? false;
    $("#next").textContent = p
      ? p.paused
        ? "Paused"
        : "Next · " + new Date(p.due).toLocaleString()
      : "No schedule";
  }
  $("#scheduleAgent").onchange = refresh;
  refresh();
}
async function plan() {
  const a = saved.find((x) => x.id === $("#scheduleAgent").value);
  if (
    !confirm(
      "Schedule public reads for " + a.target + "? No model calls or writes.",
    )
  )
    return;
  await api("/plans", {
    agent: a.id,
    version: a.version,
    hour: $("#hour").valueAsNumber,
    zone: $("#zone").value,
    paused: $("#paused").checked,
  });
  render();
}

if (publicOrigin) {
  const canonical = document.createElement("link");
  canonical.rel = "canonical";
  canonical.href = new URL("/", publicOrigin).href;
  document.head.append(canonical);
}
