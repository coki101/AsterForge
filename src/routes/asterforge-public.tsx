import { useState } from "react";
import { tokenCA } from "#/asterforge/token-config";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Copy,
  Cpu,
  Play,
  Server,
  Workflow,
  XSocial,
} from "#/asterforge/icons";
import { Link } from "react-router";
import { ModuleArt, type ModuleArtwork } from "#/asterforge/artwork";
import { AsterForgeBrand, AsterForgeSymbol } from "#/asterforge/components";
import "#/asterforge/asterforge.css";

export const meta = () => [
  { title: "AsterForge — Build. Orchestrate. Automate." },
  {
    name: "description",
    content:
      "Create specialized AI agents, connect their tools and manage their work from one workspace.",
  },
];

const capabilities = [
  {
    module: "neural-chat" as ModuleArtwork,
    number: "01",
    title: "Neural Chat",
    text: "A focused space for conversations with the models you choose.",
  },
  {
    module: "agent-builder" as ModuleArtwork,
    number: "02",
    title: "AI Agent Builder",
    text: "Shape specialised agents with clear roles, tools and instructions.",
  },
  {
    module: "ai-flows" as ModuleArtwork,
    number: "03",
    title: "AI Flows",
    text: "Connect steps into repeatable workflows you can inspect and refine.",
  },
  {
    module: "infrastructure" as ModuleArtwork,
    number: "04",
    title: "Infrastructure",
    text: "Keep your model endpoints and runtime environment in view.",
  },
  {
    module: "library" as ModuleArtwork,
    number: "05",
    title: "Knowledge Library",
    text: "Bring prompts, files and reusable knowledge into one workspace.",
  },
  {
    module: "command-center" as ModuleArtwork,
    number: "06",
    title: "Command Center",
    text: "A single place to understand and navigate your AI workspace.",
  },
];
const steps = [
  [
    "01",
    "Connect your AI models",
    "Choose the model environment you want to work with.",
  ],
  [
    "02",
    "Create intelligent agents",
    "Define focused assistants around a task and a purpose.",
  ],
  [
    "03",
    "Build automated workflows",
    "Arrange connected steps into a repeatable process.",
  ],
  [
    "04",
    "Manage your infrastructure",
    "Keep the moving parts of your workspace organised.",
  ],
];

function TokenBar() {
  const [notice, setNotice] = useState("");
  return (
    <div className="af-token-bar">
      <span>CONTRACT ADDRESS</span>
      <code>{tokenCA || "Not configured"}</code>
      {tokenCA && (
        <div className="af-hero__actions">
          <button
            className="af-button af-button--secondary"
            onClick={() =>
              void navigator.clipboard
                .writeText(tokenCA)
                .then(() => setNotice("Copied"))
                .catch(() => setNotice("Copy unavailable"))
            }
          >
            <Copy size={15} /> Copy CA
          </button>
          <a
            className="af-button af-button--primary"
            href={"https://jup.ag/swap/SOL-" + tokenCA}
            target="_blank"
            rel="noopener noreferrer"
          >
            BUY-IN <ArrowUpRight size={14} />
          </a>
        </div>
      )}
      <small role="status">{notice}</small>
    </div>
  );
}
function ProductVisual() {
  return (
    <figure className="studio-team">
      <img
        src="/asterforge/studio/team-960.webp"
        srcSet="/asterforge/studio/team-560.webp 560w, /asterforge/studio/team-960.webp 960w, /asterforge/studio/team-1536.webp 1536w"
        sizes="(max-width:760px) 100vw, (max-width:1600px) 58vw, 960px"
        width="1536"
        height="1024"
        fetchPriority="high"
        alt="Three AI agents reviewing documents, developing software and analysing results together"
      />
    </figure>
  );
}
function OfficialX() {
  const configured = import.meta.env.VITE_ASTERFORGE_X_URL;
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (
      url.protocol !== "https:" ||
      !["x.com", "twitter.com", "www.x.com", "www.twitter.com"].includes(
        url.hostname,
      ) ||
      url.pathname === "/"
    )
      return null;
    return (
      <a
        className="af-official-x"
        href={url.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="AsterForge on X"
      >
        <XSocial size={19} />
      </a>
    );
  } catch {
    return null;
  }
}

export default function AsterForgePublic() {
  return (
    <main className="af-theme af-page af-public">
      <div className="af-ambient af-ambient--one" />
      <div className="af-ambient af-ambient--two" />
      <header className="af-public-header">
        <div className="af-public-header__inner">
          <Link to="/" aria-label="AsterForge home">
            <AsterForgeBrand />
          </Link>
          <nav aria-label="Main navigation">
            <a href="#platform">Platform</a>
            <a href="#capabilities">Features</a>
            <a href="#infrastructure">Infrastructure</a>
            <a href="https://github.com/coki101/AsterForge/blob/feature/asterforge-design-system/docs/asterforge-dashboard.md">
              Documentation
            </a>
          </nav>
          <div className="af-public-header__actions">
            <Link className="af-public-signin" to="/app/home">
              Workspace
            </Link>
            <Link
              className="af-button af-button--primary af-button--sm"
              to="/app/home"
            >
              Get started <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </header>
      <section className="af-container af-public-hero" id="platform">
        <div className="af-public-hero__copy">
          <p className="af-kicker">
            <span className="af-kicker__line" /> THE UNIFIED AI WORKSPACE
          </p>
          <h1>
            BUILD.
            <br />
            ORCHESTRATE.
            <br />
            <span>AUTOMATE.</span>
          </h1>
          <p className="af-hero__lead">
            Create specialized AI agents, connect their tools and manage their
            work from one workspace.
          </p>
          <div className="af-hero__actions">
            <Link
              className="af-button af-button--primary af-button--lg"
              to="/app/home"
            >
              Explore AsterForge <ArrowRight size={16} />
            </Link>
            <a
              className="af-button af-button--secondary af-button--lg"
              href="#capabilities"
            >
              Discover the platform <Play size={14} />
            </a>
          </div>
          <TokenBar />
          <OfficialX />
        </div>
        <ProductVisual />
      </section>
      <section className="af-public-strip">
        <div className="af-container">
          <span>ONE ENVIRONMENT.</span>
          <b>Many possibilities.</b>
          <small>Designed to bring your AI work together.</small>
        </div>
      </section>
      <section className="af-container af-public-section" id="capabilities">
        <div className="af-section-heading">
          <div>
            <p className="af-eyebrow">01 / PLATFORM CAPABILITIES</p>
            <h2>
              Everything works
              <br />
              better together.
            </h2>
            <p className="af-section-heading__description">
              A connected set of tools for the full lifecycle of your AI
              projects.
            </p>
          </div>
          <span className="af-public-index">01 — 06</span>
        </div>
        <div className="af-public-capabilities">
          {capabilities.map((item) => (
            <Link
              to={"/app/" + item.module}
              className="af-public-capability"
              key={item.number}
            >
              <span className="af-public-capability__number">
                {item.number}
              </span>
              <div className="af-public-capability__icon">
                <ModuleArt variant="card" module={item.module} loading="lazy" />
              </div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <ArrowUpRight className="af-public-capability__arrow" size={17} />
            </Link>
          ))}
        </div>
      </section>
      <section className="af-public-product" id="infrastructure">
        <div className="af-container af-public-product__inner">
          <div className="af-public-product__copy">
            <p className="af-eyebrow">02 / THE WORKSPACE</p>
            <h2>Clarity for complex work.</h2>
            <p>
              Move from a single conversation to a coordinated workspace.
              AsterForge gives each part of your AI toolkit a clear place to
              live.
            </p>
            <ul>
              <li>
                <span>01</span> A focused home for your work
              </li>
              <li>
                <span>02</span> Navigation that stays out of the way
              </li>
              <li>
                <span>03</span> Honest system and connection states
              </li>
            </ul>
            <Link className="af-button af-button--secondary" to="/app/home">
              Enter the workspace <ArrowRight size={15} />
            </Link>
          </div>
          <div className="studio-links">
            {capabilities.map((item) => (
              <Link key={item.module} to={"/app/" + item.module}>
                <ModuleArt module={item.module} />
                {item.title}
                <ArrowUpRight size={16} />
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="af-container af-public-section af-public-how">
        <div className="af-section-heading">
          <div>
            <p className="af-eyebrow">03 / HOW IT COMES TOGETHER</p>
            <h2>
              From building blocks
              <br />
              to intelligent systems.
            </h2>
          </div>
        </div>
        <div className="af-public-steps">
          {steps.map(([number, title, description], i) => (
            <article key={number}>
              <span>{number}</span>
              <div className="af-public-step-icon">
                {
                  [
                    <Cpu key="cpu" />,
                    <Bot key="bot" />,
                    <Workflow key="flow" />,
                    <Server key="server" />,
                  ][i]
                }
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="af-public-advantages">
        <div className="af-container">
          <div className="af-section-heading">
            <div>
              <p className="af-eyebrow">04 / WHY ASTERFORGE</p>
              <h2>
                One workspace.
                <br />
                More room to think.
              </h2>
            </div>
          </div>
          <div className="af-public-adv-grid">
            {[
              "Unified AI workspace",
              "Local AI model integration",
              "Agent orchestration",
              "Workflow automation",
              "Infrastructure control",
              "Extensible architecture",
            ].map((item, i) => (
              <div key={item}>
                <span>0{i + 1}</span>
                <b>{item}</b>
                <ArrowUpRight size={15} />
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="af-container af-public-cta">
        <div>
          <AsterForgeSymbol size={36} />
          <p className="af-eyebrow">YOUR NEXT IDEA STARTS HERE</p>
          <h2>
            Make room for
            <br />
            <span>what’s next.</span>
          </h2>
          <p>
            Bring your models, agents and workflows into one connected
            environment.
          </p>
          <Link
            className="af-button af-button--primary af-button--lg"
            to="/app/home"
          >
            Open AsterForge <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <footer className="af-public-footer" id="footer">
        <div className="af-container">
          <div className="af-public-footer__top">
            <div>
              <AsterForgeBrand />
              <p>A unified workspace for building with AI.</p>
            </div>
            <div>
              <b>PRODUCT</b>
              <a href="#capabilities">Platform</a>
              <Link to="/app/home">Workspace</Link>
              <Link to="/design-system">Design system</Link>
            </div>
            <div>
              <b>RESOURCES</b>
              <a href="#infrastructure">Infrastructure</a>
              <a href="https://github.com/coki101/AsterForge/blob/feature/asterforge-design-system/docs/asterforge-dashboard.md">
                Documentation
              </a>
              <a href="#footer">Community — coming soon</a>
            </div>
            <div>
              <b>INFORMATION</b>
              <a href="#footer">Privacy — to be completed</a>
              <a href="#footer">Terms — to be completed</a>
            </div>
          </div>
          <div className="af-public-footer__bottom">
            <span>© {new Date().getFullYear()} AsterForge</span>
            <span>
              BUILT WITH INTENTION <AsterForgeSymbol size={15} />
            </span>
          </div>
        </div>
      </footer>
    </main>
  );
}
