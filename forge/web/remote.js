import { addAnalysis } from "./analysis.js";
import { endpoint, links } from "./config.ts";
const $ = (q) => document.querySelector(q);
let token = "";
export const signed = () => Boolean(token);
export const forget = () => {
  token = "";
};
export async function api(path, data, session = token, signal) {
  const r = await fetch(endpoint + path, {
    method: data ? "POST" : "GET",
    headers: {
      ...(data ? { "Content-Type": "application/json" } : {}),
      ...(session ? { Authorization: "Bearer " + session } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(130000)])
      : AbortSignal.timeout(65000),
    cache: "no-store",
    redirect: "error",
  });
  if (path.includes("/events") && r.ok)
    return (await r.text())
      .split("\n")
      .filter((x) => x.startsWith("data: "))
      .map((x) => JSON.parse(x.slice(6)));
  const result = await r.json();
  if (!r.ok) {
    if (r.status === 401 && session && token === session) {
      forget();
      location.reload();
    }
    throw Error(result.error || "Request failed");
  }
  return result;
}
export async function login(path, data) {
  const result = await api(path, data, "");
  token = result.token;
  return result.name;
}
export function wallet() {
  const b = $("#phantom"),
    s = $("#wallet");
  let connected = false,
    provider;
  // This opt-in checklist lives only in this tab. Never send wallet events to the API.
  const guide = document.createElement("div");
  guide.id = "phantom-check";
  guide.setAttribute("role", "status");
  s.after(guide);
  const completed = new Set();
  const instructions = [
    "Click Connect Phantom and decline the connection in Phantom.",
    "Connect again and approve read-only access.",
    "Choose a different account in Phantom while connected.",
    "Click Disconnect Phantom.",
  ];
  function refresh() {
    guide.hidden = window.location.hash !== "#phantom-check";
    if (guide.hidden) {
      completed.clear();
      return;
    }
    const next = instructions.find((_, i) => !completed.has(i));
    guide.textContent =
      "Phantom check · " +
      completed.size +
      " of 4. " +
      (next || "All connection events observed. No signature requested.");
  }
  function observed(step) {
    if (!guide.hidden) {
      completed.add(step);
      refresh();
    }
  }
  window.addEventListener("hashchange", refresh);
  refresh();
  let currentKey = "";
  function change(key) {
    currentKey = key?.toString() || "";
    connected = !!key;
    b.textContent = connected ? "Disconnect Phantom" : "Connect Phantom";
    s.textContent = key ? "Read only · " + key.toString() : "Disconnected";
  }
  b.onclick = async () => {
    const p = window.phantom?.solana;
    if (!p?.isPhantom) {
      s.textContent =
        "Phantom not detected. Use the extension or Phantom browser. Wallet optional.";
      return;
    }
    if (provider !== p) {
      provider = p;
      p.on("accountChanged", (key) => {
        if (provider !== p || !connected) return;
        if (key && key.toString() !== currentKey) observed(2);
        change(key);
      });
      p.on("disconnect", () => {
        if (provider !== p) return;
        if (connected) observed(3);
        change(null);
      });
    }
    b.disabled = true;
    try {
      if (connected) {
        await p.disconnect();
        observed(3);
        change(null);
      } else {
        const { publicKey } = await p.connect();
        if (!publicKey) throw Error("Missing public key");
        change(publicKey);
        observed(1);
      }
    } catch (e) {
      if (!connected && e?.code === 4001) observed(0);
      s.textContent =
        e?.code === 4001
          ? "Request declined."
          : "Wallet unavailable. Retry in Phantom.";
    } finally {
      b.disabled = false;
    }
  };
  const header = document.querySelector("#connect");
  if (header) {
    header.onclick = () => b.click();
    const mirror = new MutationObserver(() => {
      header.disabled = b.disabled;
      header.lastChild.textContent = connected
        ? "Disconnect"
        : "Connect Wallet";
      const message = document.querySelector("#notice");
      message.textContent = s.textContent;
      clearTimeout(header.timer);
      header.timer = setTimeout(() => (message.textContent = ""), 5500);
    });
    mirror.observe(s, { childList: true });
    mirror.observe(b, { attributes: true, attributeFilter: ["disabled"] });
    if (
      location.protocol === "https:" &&
      /Android|iPhone|iPad/i.test(navigator.userAgent) &&
      !window.phantom?.solana
    ) {
      const open = document.createElement("a");
      open.href =
        "https://phantom.com/ul/browse/" +
        encodeURIComponent(location.origin + "/") +
        "?ref=" +
        encodeURIComponent(location.origin);
      open.textContent = "Open in Phantom";
      b.after(open);
    }
  }
  if (!links.mint) return;
  const mint = $("#mint");
  async function verify() {
    mint.textContent = "Verifying Mainnet…";
    try {
      const result = await api("/mint", null, "");
      if (
        !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(links.mint) ||
        result.mint !== links.mint ||
        !Number.isFinite(result.at) ||
        Math.abs(Date.now() - result.at) > 90000
      )
        throw Error();
      const buy = document.createElement("a"),
        copy = document.createElement("button");
      buy.href = links.buy + result.mint;
      buy.textContent = "BUY-IN";
      buy.onclick = (e) => {
        if (Math.abs(Date.now() - result.at) > 90000) {
          e.preventDefault();
          verify();
        }
      };
      copy.textContent = "Copy CA";
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(result.mint);
          copy.textContent = "Copied";
        } catch {
          copy.textContent = "Copy manually";
        }
      };
      mint.replaceChildren(result.mint, copy, buy);
    } catch {
      mint.textContent = "Mint unverified · Buy unavailable";
    }
  }
  verify();
  setInterval(() => {
    if (!document.hidden) verify();
  }, 65000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) verify();
  });
}
function button(label, fn) {
  const b = document.createElement("button");
  b.className = "outline";
  b.textContent = label;
  b.onclick = async () => {
    b.disabled = true;
    try {
      await fn();
    } catch (e) {
      $("output").textContent = e.message;
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
function download(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export async function historyPanel(host, selectPrior) {
  const list = await api("/runs");
  host.textContent = list.length ? "" : "No checks yet.";
  for (const j of list)
    host.append(
      button(
        new Date(j.created).toLocaleString() +
          " · v" +
          j.version +
          " · " +
          j.status,
        () => watch(host, j.id, selectPrior),
      ),
    );
  if (list.length && ["running", "queued"].includes(list[0].status))
    await watch(host, list[0].id, selectPrior);
}
export async function watch(host, id, selectPrior) {
  const panel = document.createElement("section"),
    log = document.createElement("pre"),
    controls = document.createElement("div");
  panel.className = "report";
  panel.append(log, controls);
  host.replaceChildren(panel);
  const path = "/runs/" + id;
  const core = document.getElementById("core");
  let cursor = 0,
    failures = 0;
  controls.append(button("Cancel", () => api(path + "/cancel", {})));
  while (panel.isConnected) {
    try {
      const r = await api(path);
      if (!panel.isConnected) return;
      if (core)
        core.dataset.watch = ["running", "queued"].includes(r.status) ? id : "";
      const events = await api(path + "/events?after=" + cursor);
      for (const e of events)
        if (Number(e.seq) > cursor) {
          cursor = Number(e.seq);
          log.textContent +=
            new Date(e.at).toLocaleTimeString() + " · " + e.action + "\n";
        }
      failures = 0;
      if (["queued", "running", "awaiting_approval"].includes(r.status)) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }
      controls.replaceChildren();
      const { diff, ...report } = r.report || {};
      if (r.report) log.textContent += JSON.stringify(report, null, 2);
      if (diff)
        controls.append(
          button("Download original diff", () => download("change.diff", diff)),
        );
      if (r.status === "completed") {
        addAnalysis({ panel, controls, run: r, report, path, api, button });
        controls.append(
          button("Download report", () =>
            download("report.json", JSON.stringify(report, null, 2)),
          ),
          button("Use sources in next check", () => selectPrior(id)),
        );
        if (r.share) {
          const link = document.createElement("a");
          link.href = endpoint + "/public/" + r.share;
          link.textContent = "Open public summary";
          link.target = "_blank";
          link.rel = "noreferrer";
          controls.append(
            link,
            button("Revoke link", async () => {
              await api(path + "/revoke", {});
              await watch(host, id, selectPrior);
            }),
          );
        } else
          controls.append(
            button("Preview sharing", async () => {
              if (
                confirm(
                  "Publish only these fields?\n" +
                    JSON.stringify(r.preview, null, 2),
                )
              ) {
                await api(path + "/share", { confirm: true });
                await watch(host, id, selectPrior);
              }
            }),
          );
      } else
        controls.append(
          button("Retry", async () => {
            const next = await api(path + "/retry", {});
            await watch(host, next.id, selectPrior);
          }),
        );
      controls.append(
        button("Back to history", () => historyPanel(host, selectPrior)),
      );
      return;
    } catch (e) {
      if (++failures > 3) throw e;
      await new Promise((resolve) => setTimeout(resolve, 1000 * failures));
    }
  }
}

// Refresh only an observed, still active run while the owner is looking at Home.
export function followCore() {
  const core = document.querySelector("#core");
  const indicator = document.querySelector(".legend span");
  let timer,
    generation = 0;
  async function check() {
    clearTimeout(timer);
    const seq = ++generation;
    core.dataset.running = "false";
    indicator.textContent = "ASTER CORE";
    const id = core.dataset.watch;
    if (
      !id ||
      !signed() ||
      document.hidden ||
      document.body.classList.contains("wide")
    )
      return;
    try {
      const run = await api("/runs/" + id);
      if (seq !== generation || !signed()) return;
      if (!["queued", "running"].includes(run.status)) {
        delete core.dataset.watch;
        return;
      }
      core.dataset.running = "true";
      indicator.textContent = "CHECK · " + run.status.toUpperCase();
      timer = setTimeout(check, 4500);
    } catch {
      /* Leave the decorative state on network failure. */
    }
  }
  window.addEventListener("hashchange", check);
  document.addEventListener("visibilitychange", check);
}
