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
      <button onClick={() => set("Platform")}>Platform</button>
      <button onClick={() => set("Agents")}>
        Agents <PiCaretDown size={14} />
      </button>
      <Link to="/app/forge">The Forge</Link>
      <a href={project.github + "/tree/main/docs"}>Docs</a>
    </>
  );
  const running = !!now && !s.paused;
  const latest = s.events.find((e) => e.role === "Launchpad");
  return (
    <main className="venture landing">
      <header className="row">
        <Logo />
        <nav className="row">{links}</nav>
        <button className="hamb" aria-label="Menu" onClick={() => set("Menu")}>
          <PiList size={23} />
        </button>
        <div className="right net">
          <em />
          Solana Testnet
        </div>
        <Link className="btn" to="/app/home">
          Open app <PiArrowUpRight />
        </Link>
      </header>
      <div className="hero">
        <div className="art" />
        <div className="intro">
          <div className="row tiny tag">
            <PiStack size={20} /> AUTONOMOUS VENTURE STUDIO
          </div>
          <h1>
            One idea.
            <br />
            Five agents.
            <br />
            <span>One launch.</span>
          </h1>
          <p>
            Build your product, design a token and follow every decision your AI
            team makes on Solana.
          </p>
          <div className="row">
            <Link className="btn" to="/app/forge/create">
              Start building <PiArrowRight />
            </Link>
            <Link className="btn dark" to="/app/home">
              <PiPlayFill size={17} /> Watch agents
            </Link>
          </div>
          <div style={{ marginTop: 16 }} className="sub">
            Free to explore · No wallet required
          </div>
        </div>
        <div className="transfer">
          {team.slice(0, 2).map(([name, task, url, color], j) => (
            <Link className="float" to={"/app/" + url} key={name}>
              <Face id={j} />
              <div>
                <strong style={{ color }}>{name}</strong>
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
          <h2>Testnet</h2>
          <span className="sub">/ Agent workflow</span>
          <span className="row live">
            {running ? (
              <>
                <em />
                Live
              </>
            ) : now ? (
              "Paused"
            ) : (
              "Connecting"
            )}
          </span>
          <Link className="right row" to="/app/home">
            Open command center <PiArrowUpRight />
          </Link>
        </div>
        <div className="steps">
          {team.map(([name, task, url, color], j) => (
            <Link className="step row" key={name} to={"/app/" + url}>
              <Face id={j} size={61} />
              <div>
                <b style={{ color }}>{name}</b>
                <small>{task}</small>
              </div>
              {j < 4 && <span className="path" />}
            </Link>
          ))}
        </div>
      </section>
      <div className="ca">
        <b>{project.ticker}</b>
        <span>Contract address</span>
        <code>{project.ca || "Pending"}</code>
        <button
          aria-label="Copy CA"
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
        <button className="right" onClick={() => set("Token scanner")}>
          <PiMagnifyingGlass /> Analyze
        </button>
        {project.x && (
          <a href={project.x} aria-label="X">
            <PiXLogo />
          </a>
        )}
        Solana Mainnet{" "}
        {project.ca && (
          <>
            <a href={project.pump}>
              <b>
                View token <PiArrowUpRight />
              </b>
            </a>
            <a href={project.buy}>Buy</a>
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
                <p>
                  Start with one sentence. Plan with PROMETHEUS, review your
                  token with GENESIS and check risks with SENTINEL. Explore
                  virtual trading and staking with NEXUS and HELIOS. Testnet
                  balances stay in this browser.
                </p>
                <Link to="/app/forge/create">Start building</Link>
                <Link to="/app/launchpad">Explore launches</Link>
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
        {error || "Analyze any Solana token."}
      </label>
      <input
        id="sentinel-search"
        name="address"
        placeholder="Paste token address or URL"
        maxLength={512}
        required
        onChange={() => set("")}
      />
      <button className="df-primary">Analyze</button>
    </form>
  );
}
