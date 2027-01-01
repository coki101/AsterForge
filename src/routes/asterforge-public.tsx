import type { CSSProperties } from "react";
import { ventureText } from "#/asterforge/venture-text";
import { useState } from "react";
import { Link } from "react-router";
import {
  PiArrowUpRight,
  PiCaretDown,
  PiArrowRight,
  PiStack,
  PiPlayFill,
  PiCube,
  PiLightbulb,
  PiPulse,
  PiList,
  PiCopy,
  PiCheck,
  PiMagnifyingGlass,
  PiXLogo,
} from "react-icons/pi";
import { Face, Logo, team } from "#/asterforge/team";
import { Modal } from "#/asterforge/demo/common";
import { api } from "#/asterforge/core-client";
import { project } from "#/asterforge/demo/data";
import { useSimulation } from "#/asterforge/demo/store";
export const meta = () => [
  { title: "AsterForge | One idea. Five agents. One launch." },
  {
    name: "description",
    content:
      "Build your product and follow five specialist agents on Solana Testnet.",
  },
];
export default function Landing() {
  const [panel, set] = useState(""),
    [message, say] = useState("");
  const { s, now } = useSimulation();
  const links = (
    <>
      <button onClick={() => set("Platform")}>{ventureText.platform}</button>
      <button onClick={() => set("Agents")}>
        {ventureText.agents}
        <PiCaretDown size={14} />
      </button>
      <Link to="/app/forge">{ventureText.theForge}</Link>
      <a href={project.github + "/tree/main/docs"}>{ventureText.docs}</a>
    </>
  );
  const running = !!now && !s.paused;
  const latest = s.events.find((e) => e.role === "Launchpad");
  return (
    <main className="venture landing">
      <header className="row">
        <Logo />
        <nav className="row">{links}</nav>
        <button
          className="hamb"
          aria-label={ventureText.menu}
          onClick={() => set("Menu")}
        >
          <PiList size={23} />
        </button>
        <div className="af-right net">
          <em />
          {ventureText.solanaTestnet}
        </div>
        <Link className="btn" to="/app/home">
          {ventureText.openApp}
          <PiArrowUpRight />
        </Link>
      </header>
      <div className="hero">
        <div className="art" />
        <div className="intro">
          <div className="row tiny tag">
            <PiStack size={20} />
            {ventureText.textAutonomousVentureStudio}
          </div>
          <h1>
            {ventureText.oneIdea}
            <br />
            {ventureText.fiveAgents}
            <br />
            <span>{ventureText.oneLaunch}</span>
          </h1>
          <p>{ventureText.buildYourProductDesignATokenAndFollowEvery}</p>
          <div className="row">
            <Link className="btn" to="/app/forge/create">
              {ventureText.startBuilding2}
              <PiArrowRight />
            </Link>
            <Link className="btn dark" to="/app/home">
              <PiPlayFill size={17} />
              {ventureText.textWatchAgents}
            </Link>
          </div>
          <div className="sub">{ventureText.freeToExploreNoWalletRequired}</div>
        </div>
        <div className="transfer">
          {team.slice(0, 2).map(([name, task, url, color], j) => (
            <Link className="af-float" to={"/app/" + url} key={name}>
              <Face id={j} />
              <div>
                <strong
                  className="af-tone"
                  style={{ "--tone": color } as CSSProperties}
                >
                  {name}
                </strong>
                <small>{j && now && latest ? latest.title : task}</small>
              </div>
              {j ? <PiCube /> : <PiLightbulb />}
            </Link>
          ))}
        </div>
      </div>
      <section className="panel flow">
        <div className="row">
          <b className="pulse">
            <PiPulse size={30} />
          </b>
          <h2>{ventureText.testnet3}</h2>
          <span className="sub">{ventureText.textAgentWorkflow}</span>
          <span className="row live">
            {running ? (
              <>
                <em />
                {ventureText.live}
              </>
            ) : now ? (
              ventureText.paused
            ) : (
              ventureText.connecting2
            )}
          </span>
          <Link className="af-right row" to="/app/home">
            {ventureText.openCommandCenter}
            <PiArrowUpRight />
          </Link>
        </div>
        <div className="steps">
          {team.map(([name, task, url, color], j) => (
            <Link className="step row" key={name} to={"/app/" + url}>
              <Face id={j} size={61} />
              <div>
                <b
                  className="af-tone"
                  style={{ "--tone": color } as CSSProperties}
                >
                  {name}
                </b>
                <small>{task}</small>
              </div>
              {j < 4 && <span className="path" />}
            </Link>
          ))}
        </div>
      </section>
      <div className="ca">
        <b>{project.ticker}</b>
        <span>{ventureText.contractAddress}</span>
        <code>{project.ca || ventureText.pending}</code>
        <button
          aria-label={ventureText.copyCa}
          disabled={!project.ca}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(project.ca);
              say("Copied");
            } catch {
              say("Select the address to copy");
            }
          }}
        >
          {message === "Copied" ? <PiCheck /> : <PiCopy />}
          <span role="status">{message}</span>
        </button>
        <button className="af-right" onClick={() => set("Token scanner")}>
          <PiMagnifyingGlass />
          {ventureText.textAnalyze}
        </button>
        {project.x && (
          <a href={project.x} aria-label="X">
            <PiXLogo />
          </a>
        )}
        {ventureText.solanaMainnet}{" "}
        {project.ca && (
          <>
            <a href={project.pump}>
              <b>
                {ventureText.viewToken}
                <PiArrowUpRight />
              </b>
            </a>
            <a href={project.buy}>{ventureText.buy}</a>
          </>
        )}
      </div>
      {panel && (
        <div className="df af-dialog">
          <Modal title={panel} close={() => set("")}>
            {panel === "Menu" ? (
              links
            ) : panel === "Agents" ? (
              team.map(([n, t, u]) => (
                <Link key={n} to={"/app/" + u}>
                  {n} · {t}
                </Link>
              ))
            ) : panel === "Token scanner" ? (
              <SentinelSearch />
            ) : (
              <>
                <p>{ventureText.startWithOneSentencePlanWithPrometheusRevi}</p>
                <Link to="/app/forge/create">{ventureText.startBuilding3}</Link>
                <Link to="/app/launchpad">{ventureText.exploreLaunches}</Link>
              </>
            )}
          </Modal>
        </div>
      )}
    </main>
  );
}
function SentinelSearch() {
  const [error, set] = useState("");
  return (
    <form
      className="sentinel-search"
      onSubmit={async (e) => {
        e.preventDefault();
        const input = new FormData(e.currentTarget).get("address");
        try {
          const x = await api<{ mint: string }>(
            "security/analyze/resolve?input=" +
              encodeURIComponent(String(input).trim()),
          );
          location.assign("/app/security/token/" + x.mint);
        } catch {
          set("Check mint or URL");
        }
      }}
    >
      <label htmlFor="sentinel-search">
        {error || ventureText.analyzeAnySolanaToken}
      </label>
      <input
        id="sentinel-search"
        name="address"
        placeholder={ventureText.pasteTokenAddressOrUrl}
        maxLength={512}
        required
        onChange={() => set("")}
      />
      <button className="df-primary">{ventureText.analyze}</button>
    </form>
  );
}
