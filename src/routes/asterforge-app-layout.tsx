import Console from "./asterforge-core";
import { Demo, isDemo } from "#/asterforge/demo/console";
import { copyText } from "#/asterforge/messages";
import { useState, useEffect, useRef, type KeyboardEvent } from "react";
import { NavLink, Outlet, useLocation, Link, useNavigate } from "react-router";
import { House, Bell, Menu, Search, X, ExternalLink } from "#/asterforge/icons";
import { useStorageStatus } from "#/asterforge/use-persistent-state";
import { useOllama } from "#/asterforge/use-ollama";
import { ModuleArt, type ModuleArtwork } from "#/asterforge/artwork";
import { AsterForgeBrand } from "#/asterforge/components";
import "#/asterforge/asterforge.css";

const groups = [
  {
    label: "WORKSPACE",
    items: [
      { to: "/app/home", label: "Crypto demo" },
      { to: "/app/workspace", label: "Dashboard" },
      { to: "/app/command-center", label: "Command Center" },
      { to: "/app/neural-chat", label: "Neural Chat" },
      { to: "/app/agent-builder", label: "Agent Builder" },
      { to: "/app/ai-flows", label: "AI Flows" },
    ],
  },
  {
    label: "SYSTEM",
    items: [
      { to: "/app/infrastructure", label: "Infrastructure" },
      { to: "/app/library", label: "Library" },
      { to: "/app/configuration", label: "Configuration" },
    ],
  },
];
const titles = Object.fromEntries(
  groups.flatMap((g) => g.items.map((i) => [i.to, i.label])),
);
export default function AsterForgeAppLayout() {
  const location = useLocation();
  return isDemo(location.pathname) ? (import.meta.env.DEV && import.meta.env.VITE_PAPER_TRADING==="true" ? <Demo/> : <Console/>) : <Workspace/>;
}
function Workspace() {
  const ollama = useOllama();
  const storage = useStorageStatus();
  const [menuOpen, setMenuOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    viewport.current?.scrollTo(0, 0);
  }, [location.pathname]);
  const runGlobalSearch = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    const query = globalQuery.trim().toLowerCase();
    if (!query) return;
    const match = groups
      .flatMap((group) => group.items)
      .find((item) => item.label.toLowerCase().includes(query));
    if (match) {
      navigate(match.to);
      setGlobalQuery("");
    }
  };
  const current = titles[location.pathname] || "Dashboard";
  return (
    <div className="af-theme af-app-shell">
      <aside className={"af-app-sidebar " + (menuOpen ? "is-open" : "")}>
        <div className="af-app-brand">
          <Link to="/" aria-label={copyText.asterforgeHome}>
            <AsterForgeBrand />
          </Link>
          <button
            className="af-mobile-close"
            onClick={() => setMenuOpen(false)}
            aria-label={copyText.closeNavigation}
          >
            <X />
          </button>
        </div>
        {groups.map((group) => (
          <div className="af-app-nav-group" key={group.label}>
            <span>{group.label}</span>
            {group.items.map((item) => {
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/app/home"}
                  onClick={() => setMenuOpen(false)}
                >
                  <ModuleArt
                    module={item.to.split("/").at(-1) as ModuleArtwork}
                  />
                  {item.label}
                </NavLink>
              );
            })}
          </div>
        ))}
        <div className="af-app-sidebar-bottom">
          <div className="af-app-runtime">
            <span className="af-live-dot" data-status={ollama.status} />{" "}
            {copyText.ollama} <b>{ollama.status.toUpperCase()}</b>
          </div>
          <Link to="/conversations" className="af-agent-canvas-link">
            <ExternalLink size={14} /> {copyText.openAgentCanvas}
          </Link>
          <div className="af-app-profile">
            <span>{copyText.af}</span>
            <div>
              <b>{copyText.localWorkspace}</b>
              <small>{copyText.personalEnvironment}</small>
            </div>
          </div>
        </div>
      </aside>
      {menuOpen && (
        <button
          className="af-app-scrim"
          onClick={() => setMenuOpen(false)}
          aria-label={copyText.closeNavigation}
        />
      )}
      <div ref={viewport} className="af-app-main">
        <header className="af-app-header">
          <button
            className="af-mobile-menu"
            onClick={() => setMenuOpen(true)}
            aria-label={copyText.openNavigation}
          >
            <Menu />
          </button>
          <div className="af-app-breadcrumb">
            <span>{copyText.asterforge}</span>
            <b>/</b>
            {current}
          </div>
          <div className="af-app-header-actions">
            <label className="af-app-search">
              <Search size={15} />
              <input
                aria-label={copyText.searchWorkspaceSectionsAndPressEnter}
                placeholder={copyText.searchWorkspace}
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                onKeyDown={runGlobalSearch}
              />
              <kbd>{copyText.k}</kbd>
            </label>
            <button
              className="af-app-icon-button"
              aria-label={copyText.notificationsUnavailable}
              title={copyText.notificationsAreNotConnected}
              disabled
            >
              <Bell size={17} />
            </button>
            <span className="af-app-system-status">
              <span className="af-live-dot" data-status={ollama.status} />{" "}
              {ollama.status}
            </span>
            <Link className="af-return" to="/" aria-label={copyText.backToHome}>
              <House size={21} aria-hidden />
              {copyText.home}
            </Link>
          </div>
        </header>
        <div className="af-app-content">
          <Outlet />
        </div>
        <footer className="af-app-footer">
          <span>{copyText.asterforgeWorkspace}</span>
          <span role="status">
            {storage} {copyText.ollama2} {ollama.status.toUpperCase()}
          </span>
        </footer>
      </div>
    </div>
  );
}
