import { labels } from "#/asterforge/demo/labels";
import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, Copy, Menu, XSocial, Check } from "#/asterforge/icons";
import { Badge, Brand, Mini, Modal } from "#/asterforge/demo/common";
import { sample, project } from "#/asterforge/demo/data";

export const meta = () => [
  { title: "AsterForge — The Autonomous Crypto Economy" },
  {
    name: "description",
    content:
      "Explore virtual trading, mining and token launches with three agents in one simulated economy.",
  },
];
const topics = {
  Platform:
    "Explore a shared portfolio in Command Center. Each agent has its own role and controls. The demo uses an illustrative snapshot.",
  Agents: "Select an agent to explore its workspace.",
  Economy:
    "Trading positions, virtual mining rewards and liquidity reserves share one treasury. All balances are illustrative. No funds move and no device performs mining.",
  Docs: "Open the dashboard to inspect a chart, filter activity or create a preview agent. Changes last until you leave the demo. Workspace opens the original AsterForge tools.",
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
  const selected = sample.agents.find((a) => a.name === panel);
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
          <strong>{labels.aIAGENTPLATFORM}</strong>
          <h1>
            {labels.theAutonomous}
            <br />
            <span>{labels.cryptoEconomy}</span>
          </h1>
          <p>{labels.deployAIAgentsToTradeMineAndLaunchDigit}</p>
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
          {sample.agents.map((a) => (
            <Mini key={a.id} agent={a} open={() => setPanel(a.name)} />
          ))}
        </div>
      </section>
      {panel && (
        <Modal title={panel} close={() => setPanel("")}>
          {panel === "Menu" ? (
            <nav>{nav}</nav>
          ) : (
            <>
              <p>{selected?.detail || topics[panel as keyof typeof topics]}</p>
              {panel === "Agents" ? (
                sample.agents.map((a) => (
                  <Mini key={a.id} agent={a} open={() => setPanel(a.name)} />
                ))
              ) : (
                <Link
                  className="df-primary"
                  to={
                    "/app/" +
                    (selected?.path ||
                      (panel === "Economy" ? "treasury" : "home"))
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
