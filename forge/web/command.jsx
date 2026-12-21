import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  LibraryBig,
  Boxes,
  Workflow,
  Radio,
  Network,
  AlarmClock,
  BookOpen,
  History,
  Plug,
  Settings,
  Bell,
  Search,
  PanelLeft,
  LogOut,
  Plus,
  Wallet,
  UserRound,
} from "lucide-react";
import { api, signed, forget } from "./remote";
import { brand } from "./config.ts";
import mark from "./mark.svg";
import css from "./command.css?inline";
import { href, go, options, date, Library, Wizard } from "./library";
import { Overview, Events } from "./overview";
import { Results, Report, Find, Instances, request } from "./records";
const nav = [
  ["overview", "Overview", LayoutDashboard],
  ["library", "Agent Library", LibraryBig],
  ["agents", "My Agents", Boxes],
  ["studio", "Agent Studio", Workflow],
  ["missions", "Mission Control", Radio],
  ["network", "Agent Network", Network],
  ["plans", "Automations", AlarmClock],
  ["knowledge", "Knowledge Base", BookOpen],
  ["history", "Execution History", History],
  ["integrations", "Integrations", Plug],
  ["settings", "Settings", Settings],
];
const categories = [
  "Information",
  "Completed",
  "Error",
  "Automation",
  "Security",
  "Services",
];
const url = (p) => (p === "studio" ? "#studio" : href(p));

const uuid = (s) => /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const getRoute = () =>
  location.hash.slice(1).split("/").slice(1).join("/") || "overview";
function App({ bridge }) {
  const [guestCompact, Guest] = useState(false);
  const [route, Route] = useState(getRoute),
    [data, D] = useState(),
    [tick, T] = useState(0),
    [err, E] = useState(""),
    [menu, M] = useState(false),
    [busy, B] = useState(false),
    [services, H] = useState(),
    [cat, F] = useState("All"),
    [wallet, W] = useState(""),
    [offline, O] = useState(!navigator.onLine);
  const [part, id] = route.split("/");
  const title =
    nav.find((x) => x[0] === part)?.[1] ||
    {
      search: "Search",
      notifications: "Notifications",
      create: "Create Agent",
      edit: "Edit Agent",
      "history-agent": "Agent history",
    }[part] ||
    "Overview";
  const prefs = data?.preferences || {},
    muted = prefs.muted || [],
    compact = data ? prefs.compact : guestCompact;
  const tickNow = () => T((t) => t + 1);
  const main = useRef(),
    lock = useRef(false);
  async function act(fn) {
    if (lock.current) return;
    lock.current = true;
    B(true);
    E("");
    try {
      await fn();
      tickNow();
    } catch (e) {
      E(e.message);
    } finally {
      lock.current = false;
      B(false);
    }
  }
  const save = (d) =>
    act(async () => {
      const r = await api("/agents", d);
      await bridge.sync();
      go("agents/" + r.id);
    });
  const pref = (changes) =>
    act(async () => {
      const r = await request("preferences", {
        compact: !!compact,
        muted,
        ...changes,
      });
      D({ ...data, ...r });
    });
  useEffect(() => {
    const change = () => {
      Route(getRoute());
      M(false);
      E("");
      tickNow();
      main.current?.scrollTo(0, 0);
      main.current?.focus();
    };
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        go("search");
      }
      if (e.key === "Escape") {
        M(false);
        main.current?.getRootNode().querySelector("header button")?.focus();
      }
    };
    const online = () => {
      O(!navigator.onLine);
      if (navigator.onLine) change();
    };
    const watchWallet = new MutationObserver(() =>
      W(document.querySelector("#wallet").textContent),
    );
    watchWallet.observe(document.querySelector("#wallet"), { childList: true });
    const listeners = {
      hashchange: change,
      keydown: key,
      online,
      offline: online,
    };
    for (const [k, v] of Object.entries(listeners))
      window.addEventListener(k, v);
    return () => {
      watchWallet.disconnect();
      for (const [k, v] of Object.entries(listeners))
        window.removeEventListener(k, v);
    };
  }, []);
  useEffect(() => {
    if (!signed()) return;
    let active = true;
    const load = () =>
      api("/command")
        .then((r) => {
          if (active) D(r);
        })
        .catch((e) => {
          if (active) {
            E(e.message);
            D(null);
          }
        });
    load();
    const interval = setInterval(
      () => {
        if (!document.hidden && navigator.onLine) tickNow();
      },
      data?.totals.active ? 6000 : 45000,
    );
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [tick, !!data?.totals.active]);
  useEffect(() => {
    if (!signed()) return;
    let live = true;
    const check = () =>
      request("services")
        .then((r) => live && H(r))
        .catch(() => live && H(null));
    check();
    const interval = setInterval(() => {
      if (!document.hidden) check();
    }, 180000);
    return () => {
      live = false;
      clearInterval(interval);
    };
  }, []);
  useEffect(() => {
    if (menu) main.current.getRootNode().querySelector("aside nav a")?.focus();
    const resize = () => {
      if (innerWidth > 900) M(false);
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [menu]);
  const status = {
    [brand + " API"]: data ? "Operational" : "Offline",
    "Neon PostgreSQL": data ? "Operational" : "Offline",
    ...services,
    OpenHands: "Local only",
    "Qwen model": "Local only",
    Phantom: window.phantom?.solana?.isPhantom
      ? document.querySelector("#phantom").textContent.includes("Disconnect")
        ? "Operational"
        : "Requires authorization"
      : "Not configured",
  };
  const count =
    !offline && services
      ? Object.values(status).filter((s) => s === "Operational").length
      : null;
  const read = (seq) => act(() => request("read", { seq }));
  const actions = { save, act, bridge, tick, busy };
  const content = () => {
    if (part === "library")
      return <Library id={id} model={data?.state.model} />;
    if (!signed())
      return (
        <section className="card gate">
          <small>Private workspace</small>
          <h2>Your intelligence network starts here.</h2>
          <p>
            Sign in or create an account to see private missions, reports and
            saved agents. No wallet required.
          </p>
          <div className="row">
            <button className="primary" onClick={bridge.signIn}>
              Sign in or register
            </button>
            <a className="btn" href={href("library")}>
              Browse library
            </a>
          </div>
        </section>
      );
    if (!data)
      return !err ? (
        <div className="skeleton" />
      ) : part === "integrations" ? (
        <p>API unavailable · database and runtime state unknown.</p>
      ) : null;
    if (
      ["agents", "edit", "history-agent", "history"].includes(part) &&
      id &&
      !uuid(id)
    )
      return "Invalid resource.";
    switch (part) {
      case "create":
        return (
          <Wizard
            index={["1", "2"].includes(id) ? Number(id) : 0}
            {...actions}
          />
        );
      case "agents":
      case "edit":
        return (
          <>
            {!id && (
              <div className="row">
                <a className="btn primary" href={href("create")}>
                  {data.totals.agents ? "New agent" : "CREATE YOUR FIRST AGENT"}
                </a>
                {data.totals.agents > 0 && (
                  <a href={href("search")}>Search agents</a>
                )}
              </div>
            )}
            <Instances id={id} edit={part === "edit"} {...actions} />
          </>
        );
      case "history":
        return id ? (
          <Report id={id} bridge={bridge} />
        ) : (
          <Find part={part} tick={tick} />
        );
      case "missions":
      case "knowledge":
      case "history-agent":
      case "search":
        return (
          <Find
            part={part === "history-agent" ? "history" : part}
            id={id}
            tick={tick}
          />
        );
      case "network":
        return (
          <section className="card">
            <h2>Agent Network</h2>
            <p>
              Multi-agent coordination is in development. To chain evidence
              manually, open a completed report and choose “Use sources in next
              check”.
            </p>
            <a href={href("history")}>Choose a report ↗</a>
          </section>
        );
      case "plans":
        return (
          <section className="card">
            <a className="btn primary" href="#automations">
              Manage schedules ↗
            </a>
            <p>
              Daily checks use your chosen time zone. Saving a new version
              pauses its schedule. Jobs may start late when the service sleeps.
            </p>
            <Results endpoint="agents" params={{}} tick={tick}>
              {(rows) =>
                rows.map((r) => (
                  <p key={r.config.id}>
                    {r.config.name} ·{" "}
                    {r.paused
                      ? "Paused"
                      : r.due
                        ? date(r.due)
                        : "Not scheduled"}
                  </p>
                ))
              }
            </Results>
          </section>
        );
      case "notifications":
        return (
          <section className="card">
            <div className="row">
              <select
                aria-label="Category"
                value={cat}
                onChange={(e) => F(e.target.value)}
              >
                {options(["All", ...categories])}
              </select>
              <button onClick={() => read("all")}>Mark all read</button>
              <a href={href("settings")}>Preferences</a>
            </div>
            <Results
              endpoint="inbox"
              params={{ category: cat === "All" ? null : cat }}
              tick={tick}
            >
              {(rows) => <Events rows={rows} read={read} />}
            </Results>
          </section>
        );
      case "settings":
        return (
          <section className="card">
            <h2>Notification badges</h2>
            <p>Choose categories to count. The full log remains private.</p>
            {categories.map((c) => (
              <label key={c}>
                <input
                  type="checkbox"
                  checked={!muted.includes(c)}
                  onChange={() =>
                    pref({
                      muted: muted.includes(c)
                        ? muted.filter((x) => x !== c)
                        : [...muted, c],
                    })
                  }
                />
                {c}
              </label>
            ))}
            <a className="btn" href="#account">
              Account & deletion
            </a>{" "}
            <a className="btn" href="#settings">
              Studio settings
            </a>
          </section>
        );
      case "integrations":
        return (
          <section className="card">
            <p>
              API and storage reflect the last workspace query. Provider probes
              refresh every three minutes. A reachable endpoint does not
              guarantee quota or mission success. Local components are not
              probed.
            </p>
            {services === null
              ? "Provider checks unavailable"
              : !services && "Checking providers…"}
            {Object.entries(status).map(([k, v]) => (
              <div className="between service" key={k}>
                {k}
                <small>{v}</small>
              </div>
            ))}
            <button onClick={() => document.querySelector("#phantom").click()}>
              Connect / disconnect Phantom
            </button>
          </section>
        );
      default:
        return <Overview {...{ data, count, tick }} />;
    }
  };
  return (
    <div
      className={"shell" + (compact ? " compact" : "") + (menu ? " open" : "")}
    >
      {menu && (
        <button
          className="scrim"
          aria-label="Close menu"
          onClick={() => M(false)}
        />
      )}
      <aside>
        <a className="brand" href="#home" title="Home">
          <img src={mark} alt="" />
          <span>{brand}</span>
        </a>
        <nav aria-label="Workspace">
          {nav.map(([key, label, Icon]) => (
            <a
              key={key}
              href={url(key)}
              title={label}
              aria-label={label}
              onClick={() => M(false)}
              aria-current={key === part ? "page" : undefined}
            >
              <Icon />
              <span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="bottom">
          <a href={href("integrations")}>
            <Radio />
            <span>
              {offline ? "Offline" : data ? "API connected" : "No session"}
            </span>
          </a>
          <a href={href("settings")} title="Preferences">
            <UserRound />
            <span>{data?.name || "Guest"}</span>
          </a>
          {signed() ? (
            <button
              title="Sign out"
              onClick={() =>
                act(async () => {
                  await api("/logout", {});
                  forget();
                  location.reload();
                })
              }
            >
              <LogOut />
              <span>Sign out</span>
            </button>
          ) : (
            <button onClick={bridge.signIn}>
              <UserRound />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </aside>
      <header inert={menu}>
        <button
          aria-label="Toggle sidebar"
          aria-expanded={menu || (!compact && innerWidth > 900)}
          onClick={() =>
            innerWidth <= 900
              ? M(!menu)
              : data
                ? pref({ compact: !compact })
                : Guest(!guestCompact)
          }
        >
          <PanelLeft />
        </button>
        <a className="crumb" href={href("overview")}>
          Command Center
        </a>
        <span className="trail">/　{title}</span>
        <button
          className="search"
          aria-label="Global search"
          onClick={() => go("search")}
        >
          <Search />
          <span>Search　 ⌘ K</span>
        </button>
        <a title="Services" aria-label="Services" href={href("integrations")}>
          <Radio />
        </a>
        <a
          title="Notifications"
          aria-label="Notifications"
          href={href("notifications")}
        >
          <Bell />
          {!!data?.totals.unread && <b>{data.totals.unread}</b>}
        </a>
        <a
          className="btn primary"
          aria-label="Create Agent"
          href={href("create")}
        >
          <Plus />
          <span>Create Agent</span>
        </a>
        <button
          aria-label="Phantom"
          title="Phantom"
          onClick={() => document.querySelector("#phantom").click()}
        >
          <Wallet />
        </button>
        <a className="avatar" aria-label="Profile" href={href("settings")}>
          {data?.name[0]?.toUpperCase() || <UserRound />}
        </a>
      </header>
      <main inert={menu} ref={main} tabIndex={-1}>
        <div className="wrap">
          <div className="between">
            <div>
              <small>ASTER / COMMAND CENTER</small>
              <h1>{title}</h1>
            </div>
            {busy && <small role="status">Saving…</small>}
          </div>
          {(err || offline) && (
            <div role="alert">
              {offline ? "Offline · reconnect to refresh" : err}{" "}
              <button
                onClick={() => {
                  E("");
                  tickNow();
                }}
              >
                Retry
              </button>
            </div>
          )}
          {wallet && (
            <p role="status">
              {wallet} <button onClick={() => W("")}>Dismiss</button>
            </p>
          )}
          <div className="stack" key={route}>
            {content()}
          </div>
        </div>
      </main>
      <footer>
        <span>
          {offline ? "Offline" : data ? "● Connected" : "○ Private access"}
        </span>
        <span>{data ? "PostgreSQL · Ready" : "Session required"}</span>
        <span>{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
      </footer>
    </div>
  );
}
export function mount(host, bridge) {
  const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
  const style = new CSSStyleSheet();
  style.replaceSync(css);
  shadow.adoptedStyleSheets = [style];
  const root = createRoot(shadow);
  root.render(<App bridge={bridge} />);
  return root;
}
