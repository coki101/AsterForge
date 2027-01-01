import { ventureText } from "#/asterforge/venture-text";
import { Testnet } from "../asterforge/demo/console";
const Global = lazy(() => import("../asterforge/global"));
const Launchpad = lazy(() => import("../asterforge/genesis/launchpad"));
const Terminal = lazy(() => import("../asterforge/nexus/terminal"));
const Security = lazy(() => import("../asterforge/sentinel/security"));

const Forge = lazy(() => import("../asterforge/forge/forge"));
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useParams, Navigate } from "react-router";

import {
  Bot,
  LayoutDashboard,
  Rocket,
  Wallet,
  Activity,
  Settings2,
  Home,
  Menu,
} from "#/asterforge/icons";
import { Logo } from "../asterforge/team";
import {
  PiFire,
  PiShieldCheck,
  PiSidebar,
  PiChartLine,
  PiFolderSimple,
  PiStack,
  PiBell,
  PiCoins,
} from "react-icons/pi";
import { Portrait } from "#/asterforge/demo/common";
import { copyPhase } from "#/asterforge/demo/copyPhase";
import { WalletButton } from "#/asterforge/demo/wallet";
import { CorePanel } from "#/asterforge/core-panel";
import { api, useSession } from "#/asterforge/core-client";
import { ASTERFORGE_CONFIG } from "#/asterforge/public-config";
const Administration = lazy(() => import("../asterforge/admin"));
const nav = [
  ["admin", "Administration", PiShieldCheck],
  ["home", "Overview", LayoutDashboard],
  ["my-agents", "Agents", Bot],
  ["projects", "Projects", PiFolderSimple],
  ["forge", "The Forge", PiStack],

  ["launchpad", "Launchpad", Rocket],
  ["trading", "Trading", PiChartLine],
  ["security", "Security", PiShieldCheck],
  ["mining", "Staking", PiCoins],
  ["treasury", "Portfolio", Wallet],
  ["prometheus", "PROMETHEUS", PiFire],
  ["activity", "Activity", Activity],
  ["settings", "Settings", Settings2],
] as const;

const routes: Record<string, string> = {
  prometheus: "prometheus",
  trading: "nexus",
  mining: "helios",
  launchpad: "genesis",
  security: "sentinel",
  treasury: "nexus",
};
type System = { configured: boolean; features: Record<string, boolean> };
export default function Console() {
  const params = useParams();
  const location = useLocation();
  const section = location.pathname.split("/")[2];
  const page =
    section === "staking"
      ? "mining"
      : section === "launchpad" || /^\/(launch|token)\//.test(location.pathname)
        ? "launchpad"
        : section === "forge"
          ? "forge"
          : section === "trading"
            ? "trading"
            : section === "security" || location.pathname.startsWith("/report/")
              ? "security"
              : params.section || "home";
  const [menu, setMenu] = useState(false),
    [fold, setFold] = useState(false);
  const [system, setSystem] = useState<System | null>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    void api<System>("system")
      .then(setSystem)
      .catch(() => fail(true));
  }, []);
  const user = useSession();
  if (section === "studio") return <Navigate to="/app/forge" replace />;
  if (section === "mining" || section === "launchpool")
    return <Navigate to="/app/staking" replace />;
  if (!nav.some(([slug]) => slug === page))
    return <Navigate to="/app/home" replace />;
  const agent = routes[page];
  const query = new URLSearchParams(location.search);
  const advanced: Record<string, string> = {
    home: "Workspace",
    projects: "Cloud projects",
    "my-agents": "Private agents",
    trading: "Market data",
    mining: "Staking",
    launchpad: "Launch tools",
    security: "Token lookup",
    treasury: "Account",
    activity: "Account history",
    settings: "Account settings",
  };
  const path = location.pathname.replace(/\/$/, "");
  const core =
    query.get("view") === "core" &&
    !["mining", "launchpad", "trading", "security"].includes(page);
  const routeFor = (key: string) =>
    "/app/" + (key === "mining" ? "staking" : key);
  const modules: Record<
    string,
    typeof Launchpad | typeof Terminal | typeof Security
  > = {
    launchpad: Launchpad,
    trading: Terminal,

    security: Security,
  };
  const Module = Object.hasOwn(modules, page) ? modules[page] : null;
  const testnet =
    (page === "projects" || !core) &&
    Object.hasOwn(advanced, page) &&
    (path === "/app" ||
      path === "/app/" + page ||
      section === "staking" ||
      (!!Module && path.startsWith("/app/" + page + "/")));
  const tools = page !== "mining" && page !== "projects" && advanced[page] && (
    <Link
      className="af-tool-link"
      to={routeFor(page) + (testnet ? "?view=core" : "")}
    >
      {testnet ? advanced[page] : ventureText.testnet3}
    </Link>
  );
  const navItems = nav
    .filter(
      ([k]) =>
        k !== "admin" ||
        user?.roles.some((r) => r === "Administrator" || r === "Operator"),
    )
    .filter(([k]) => k !== "activity" && k !== "prometheus")
    .map(([key, label, Icon]) => (
      <NavLink
        key={key}
        to={routeFor(key) + (core && advanced[key] ? "?view=core" : "")}
        title={label}
        onClick={() => setMenu(false)}
      >
        <Icon />
        <span>{label}</span>
      </NavLink>
    ));
  const header = (
    <>
      <button
        className="df-menu"
        aria-label={copyPhase.menu}
        onClick={() => setMenu(true)}
      >
        <Menu />
      </button>
      <button
        className="df-fold"
        aria-label={copyPhase.toggleSidebar}
        onClick={() => setFold(!fold)}
      >
        <PiSidebar />
      </button>
      <Link to="/app/home" className="crumb">
        {ventureText.workspace}
      </Link>
      <span className="crumb"> / </span>
      <h1>
        {page === "home"
          ? ventureText.overview
          : nav.find((n) => n[0] === page)?.[1]}
      </h1>
      <Link
        className="alerts"
        aria-label={ventureText.activity}
        to="/app/activity"
      >
        <PiBell />
      </Link>
    </>
  );
  return (
    <div
      className="df df-shell af-shell"
      data-menu={menu}
      data-fold={fold}
      data-motion="true"
    >
      <aside>
        <div className="venture">
          <Logo />
        </div>
        {navItems.slice(0, -1)}
        <footer>
          {navItems.at(-1)}
          <Link to="/" title={copyPhase.backToHome}>
            <Home />
            <span>{user?.profile.displayName || ventureText.home}</span>
          </Link>
        </footer>
      </aside>
      {menu && (
        <button
          className="df-shade"
          aria-label={copyPhase.closeMenu}
          onClick={() => setMenu(false)}
        />
      )}
      {testnet &&
      globalPages.includes(page) &&
      (path === "/app/" + page || path === "/app" || section === "staking") ? (
        <Suspense fallback={<p>Loading markets…</p>}>
          <Global
            key={page + (user?.id || "guest")}
            page={page}
            header={header}
            tools={
              <>
                {!Module && tools}
                {system?.configured && <WalletButton />}
              </>
            }
            advanced={Module ? <Module /> : null}
          />
        </Suspense>
      ) : testnet ? (
        <Testnet
          key={page}
          page={page}
          header={header}
          advanced={
            Module ? (
              <Suspense fallback={<p>Loading {agent?.toUpperCase()}…</p>}>
                <Module key={page === "trading" ? page : path} />
                {user && (
                  <details>
                    <summary>Private agent tools</summary>
                    <CorePanel page={page} initialAgent={agent} motion={true} />
                  </details>
                )}
              </Suspense>
            ) : null
          }
          tools={
            <>
              {!Module && page !== "home" && tools}
              {system?.configured && <WalletButton />}
            </>
          }
        />
      ) : (
        <main key={page} className="df-inner">
          <header>
            {header}
            {tools}
            <span>{ventureText.asterCore}</span>
            {system?.configured && <WalletButton />}
          </header>
          {page !== "admin" &&
            page !== "prometheus" &&
            page !== "forge" &&
            (!agent || !system?.features[agent]) &&
            page !== "settings" &&
            page !== "activity" && (
              <section className="df-panel df-info">
                <h3>
                  {agent ? agent.toUpperCase() : ventureText.agentDirectory}
                </h3>
                <div className="df-grid">
                  {ASTERFORGE_CONFIG.platform.agents.map((id) => {
                    const path = Object.keys(routes).find(
                      (key) => routes[key] === id,
                    )!;
                    return (
                      <Link key={id} className="df-mini" to={"/app/" + path}>
                        {id === "prometheus" ? (
                          <PiFire size={42} />
                        ) : (
                          <Portrait avatar={id.toUpperCase()} />
                        )}
                        <span>
                          <b>{id.toUpperCase()}</b>
                          <small>{nav.find((n) => n[0] === path)?.[1]}</small>
                          <small>
                            {failed
                              ? ventureText.unavailable
                              : !system
                                ? ventureText.connecting
                                : system.configured && system.features[id]
                                  ? ventureText.directTools
                                  : ventureText.notConfigured}
                          </small>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          {page === "prometheus" ? (
            <Suspense fallback={<p>Loading PROMETHEUS…</p>}>
              <Forge
                assistant
                enabled={!!system?.features.prometheus}
                configured={!!system?.configured}
              />
              {user && (
                <details>
                  <summary>{ventureText.privateAiChatAndHistory}</summary>
                  <CorePanel page={page} initialAgent="prometheus" motion />
                </details>
              )}
            </Suspense>
          ) : page === "admin" ? (
            <Suspense fallback={<p>Loading administration…</p>}>
              <Administration />
            </Suspense>
          ) : page === "launchpad" && system?.features.genesis ? (
            <>
              <Suspense fallback={<p>Loading GENESIS…</p>}>
                <Launchpad />
              </Suspense>
              <details>
                <summary>
                  {ventureText.genesisAiAgentHistoryAndDammV2Tools}
                </summary>
                <CorePanel page={page} initialAgent={agent} motion={true} />
              </details>
            </>
          ) : page === "trading" && system?.features.nexus ? (
            <>
              <Suspense fallback={<p>Loading markets…</p>}>
                <Terminal />
              </Suspense>
              <details id="nexus-ai">
                <summary>{ventureText.nexusAiPrivateAgentTools}</summary>
                <CorePanel page={page} initialAgent={agent} motion={true} />
              </details>
            </>
          ) : page === "security" ? (
            <>
              <Suspense fallback={<p>Loading SENTINEL…</p>}>
                <Security />
              </Suspense>
              {system?.configured && (
                <details>
                  <summary>{ventureText.privateAgentTools}</summary>
                  <CorePanel page={page} initialAgent={agent} motion={true} />
                </details>
              )}
            </>
          ) : page === "forge" ? (
            <Suspense fallback={<p>Loading THE FORGE…</p>}>
              <Forge
                enabled={!!system?.features.prometheus}
                configured={!!system?.configured}
              />
            </Suspense>
          ) : system?.configured ? (
            <CorePanel
              key={page}
              page={page}
              initialAgent={agent}
              motion={true}
            />
          ) : (
            <section role="status" className="df-panel df-info">
              <h3>{ventureText.privateWorkspace}</h3>
              <p>
                {failed
                  ? ventureText.asterCoreIsUnavailable
                  : system
                    ? ventureText.signInAndSavedActivityRequireServerConfigu
                    : ventureText.connectingToAsterCore}
              </p>
            </section>
          )}
        </main>
      )}
    </div>
  );
}

const globalPages = [
  "home",
  "launchpad",
  "trading",
  "treasury",
  "activity",
  "mining",
  "my-agents",
];
