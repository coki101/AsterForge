import { SentinelCard } from "#/asterforge/demo/sentinel";
import { WalletButton } from "#/asterforge/demo/wallet";
import { miningLabels } from "#/asterforge/demo/miningLabels";
import { labels } from "#/asterforge/demo/labels";
import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, Copy, Menu, XSocial, Check } from "#/asterforge/icons";
import { Badge, Brand, Mini, Modal } from "#/asterforge/demo/common";
import { useSimulation } from "#/asterforge/demo/store";
import { project, roles, details, paths } from "#/asterforge/demo/data";

export const meta = () => [
  { title: "AsterForge — The Autonomous Crypto Economy" },
  {
    name: "description",
    content:
      "Explore virtual trading, mining and token launches with four agents in one simulated economy.",
  },
];
const topics = {
  Platform:
    "Explore a shared portfolio in Command Center. Each agent has its own role and controls. The first visit replays 75 virtual seconds. The simulation runs locally in this browser.",
  Agents: "Select an agent to explore its workspace.",
  "How Mining Works":
    "1. Stake AsterForge.  2. Discover new launches.  3. Mine new tokens.  4. Claim rewards. In this simulation, each launch reserves 10% of its supply for stakers. Your share depends on your stake in each pool. No real funds or device mining.",
  Docs: "Open the dashboard to inspect a chart, filter activity or configure an agent. This browser saves simulation progress locally. Workspace opens the original AsterForge tools.",
};
function Token() {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(project.ca);
      setMessage("Copied");
    } catch {
      setMessage("Select the address to copy");
    }
  }
  return (
    <div className="df-token">
      <b>
        <img alt="" src="/asterforge/demo/token.png" />
        {project.ticker}
      </b>
      <span>{labels.contractAddress}</span>
      <code>{project.ca || labels.pendingLaunch}</code>
      <span role="status">{message}</span>
      <button aria-label={labels.copyCA} disabled={!project.ca} onClick={copy}>
        {message === "Copied" ? <Check /> : <Copy />}
      </button>
      {project.buy ? (
        <a
          className="df-primary"
          href={project.buy}
          target="_blank"
          rel="noreferrer"
        >
          {labels.buy}
        </a>
      ) : (
        <button className="df-primary" disabled>
          {labels.buy}
        </button>
      )}
    </div>
  );
}
export default function Landing() {
  const [panel, setPanel] = useState("");
  const { s } = useSimulation();
  const featured = roles
    .map((role) =>
      s.agents.find((a) => a.role === role && a.status !== "Archived"),
    )
    .filter((a) => !!a);
  const selected = featured.find((a) => String(a.id) === panel);
  const role = selected ? roles.indexOf(selected.role) : -1;
  const openApp = (
    <Link className="df-primary" to="/app/home">
      {labels.launchApp}
      <ArrowUpRight />
    </Link>
  );
  const nav = Object.keys(topics).map((topic) => (
    <button key={topic} onClick={() => setPanel(topic)}>
      {topic}
    </button>
  ));
  return (
    <main className="df df-site">
      <header>
        <Brand />
        <nav>{nav}</nav>
        <div>
          {project.x ? (
            <a href={project.x} aria-label="X" rel="noreferrer" target="_blank">
              <XSocial />
            </a>
          ) : (
            <button
              disabled
              title={labels.xProfilePending}
              aria-label={labels.xProfilePending}
            >
              <XSocial />
            </button>
          )}
          <WalletButton />
          {openApp}
          <button
            className="df-menu"
            aria-label={labels.menu}
            onClick={() => setPanel("Menu")}
          >
            <Menu />
          </button>
        </div>
      </header>
      <section className="df-hero">
        <div className="df-art">
          <img
            fetchPriority="high"
            src="/asterforge/demo/office.webp"
            srcSet="/asterforge/demo/office-small.webp 900w, /asterforge/demo/office.webp 1774w"
            sizes="(max-width:760px) 100vw, 65vw"
            width="1774"
            height="887"
            alt={labels.threeAndroidsWorkingAtTradingAndMiningT}
          />
        </div>
        <div className="df-copy">
          <strong>{miningLabels.label10OFEVERYTOKENLAUNCH}</strong>
          <h1>
            {miningLabels.threeAIAgents}
            <br />
            <span>{miningLabels.oneAutonomousEconomy}</span>
          </h1>
          <p>{miningLabels.launchProjectsStakeAsterForgeAndMineNew}</p>
          <div>
            {openApp}
            <button className="df-outline" onClick={() => setPanel("Agents")}>
              {labels.exploreAgents}
            </button>
          </div>
        </div>
      </section>
      <Token />
      <section className="df-strip" id="capabilities">
        <div className="df-row">
          <h2>{labels.agentActivity}</h2>
          <Badge />
        </div>
        <div className="df-grid">
          {featured.map((a) => (
            <Mini
              key={a.id}
              agent={s.paused ? { ...a, status: "Paused" } : a}
              open={() => setPanel(String(a.id))}
            />
          ))}
          <SentinelCard s={s} mini />
        </div>
      </section>
      {panel && (
        <Modal title={selected?.name ?? panel} close={() => setPanel("")}>
          {panel === "Menu" ? (
            <nav>{nav}</nav>
          ) : (
            <>
              <p>{details[role] || topics[panel as keyof typeof topics]}</p>
              {panel === "Agents" ? (
                <>
                  {" "}
                  {featured.map((a) => (
                    <Mini
                      key={a.id}
                      agent={s.paused ? { ...a, status: "Paused" } : a}
                      open={() => setPanel(String(a.id))}
                    />
                  ))}
                  <SentinelCard s={s} mini />
                </>
              ) : (
                <Link
                  className="df-primary"
                  to={
                    "/app/" +
                    (paths[role] ||
                      (panel === "How Mining Works" ? "mining" : "home"))
                  }
                >
                  {labels.open}
                  {selected?.role || labels.workspaceAlt}
                  <ArrowUpRight />
                </Link>
              )}
            </>
          )}
        </Modal>
      )}
    </main>
  );
}
