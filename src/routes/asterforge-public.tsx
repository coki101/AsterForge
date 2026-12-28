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
  { title: "AsterForge | AI Token Launchpad on Solana" },
  {
    name: "description",
    content:
      "Discover the AsterForge launch model. Four AI agents manage token launches, risk screening, trading and distribution, with 10% of each supply reserved for stakers.",
  },
];
const topics = {
  Platform:
    "Creators set the terms of each launch. GENESIS brings the token to market, SENTINEL screens it for risk, and NEXUS trades eligible tokens. HELIOS distributes the staking allocation over time. Current trades and rewards are virtual.",
  Agents: "Choose an agent to see its current task and explore its decisions.",
  "How Mining Works": `A launch of one million tokens reserves 100,000 for ${project.ticker} stakers. HELIOS releases them over time. If you hold 2% of the stake in that pool, you receive 2% of each release while that share holds. All rewards are virtual.`,
  "Quick Start":
    "Open Launchpad, choose Create Token and set your supply, fees and liquidity. After launch, check the project in Security Center and follow its trades in Trading Terminal. Your progress stays in this browser. You can start without a wallet.",
};
const activityTitle = "Agents in action";
const navigation = {
  mining: "Open Mining Center",
  launchpad: "Open Launchpad",
  home: "Open Command Center",
  trading: "Open Trading Terminal",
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
  const destination =
    paths[role] ??
    (panel === "How Mining Works"
      ? "mining"
      : panel === "Quick Start"
        ? "launchpad"
        : "home");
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
          <strong>{miningLabels.launchNetwork}</strong>
          <h1>
            {miningLabels.launchHeadline}
            <br />
            <span>{miningLabels.launchSubhead}</span>
          </h1>
          <p>{miningLabels.launchOverview(project.ticker)}</p>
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
          <h2>{activityTitle}</h2>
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
                <Link className="df-primary" to={"/app/" + destination}>
                  {navigation[destination as keyof typeof navigation]}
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
