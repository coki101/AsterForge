import { copyText } from "#/asterforge/messages";
import { useState } from "react";
import { tokenCA } from "#/asterforge/token-config";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Copy,
  Fingerprint,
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
  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(tokenCA);
      setNotice("Copied");
    } catch {
      setNotice("Select the address to copy it manually.");
    }
  }
  return (
    <section
      className="af-token-bar"
      aria-label={copyText.solanaContractAddress}
    >
      <div className="af-contract-heading">
        <Fingerprint size={22} aria-hidden />
        {copyText.contractAddress} <span>{copyText.solana}</span>
      </div>
      <code>{tokenCA || copyText.caPendingPublication}</code>
      <div className="af-contract-actions">
        <button
          className="af-button af-button--secondary"
          type="button"
          disabled={!tokenCA}
          onClick={() => void copyAddress()}
        >
          <Copy size={18} aria-hidden />
          {copyText.copyCa}
        </button>
        {tokenCA ? (
          <a
            className="af-button af-button--primary"
            href={"https://jup.ag/swap/SOL-" + tokenCA}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copyText.buyIn} <ArrowUpRight size={17} aria-hidden />
          </a>
        ) : (
          <button
            className="af-button af-button--primary"
            type="button"
            disabled
          >
            {copyText.buyIn} <ArrowUpRight size={17} aria-hidden />
          </button>
        )}
        <small role="status">{notice}</small>
      </div>
    </section>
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
        alt={
          copyText.threeAiAgentsReviewingDocumentsDevelopingSoftwareAndAnalysingResults
        }
      />
    </figure>
  );
}
function officialProfile() {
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
    return url.href;
  } catch {
    return null;
  }
}

function OfficialX() {
  const href = officialProfile();
  if (!href) return null;
  return (
    <a
      className="af-official-x"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={copyText.asterforgeOnX}
    >
      <XSocial size={19} />
    </a>
  );
}
export default function AsterForgePublic() {
  return (
    <main className="af-theme af-page af-public">
      <div className="af-ambient af-ambient--one" />
      <div className="af-ambient af-ambient--two" />
      <header className="af-public-header">
        <div className="af-public-header__inner">
          <Link to="/" aria-label={copyText.asterforgeHome}>
            <AsterForgeBrand />
          </Link>
          <nav aria-label={copyText.mainNavigation}>
            <a href="#platform">{copyText.platform}</a>
            <a href="#capabilities">{copyText.features}</a>
            <a href="#infrastructure">{copyText.infrastructure}</a>
            <a href="https://github.com/coki101/AsterForge/blob/feature/asterforge-design-system/docs/asterforge-dashboard.md">
              {copyText.documentation}
            </a>
          </nav>
          <div className="af-public-header__actions">
            <Link className="af-public-signin" to="/app/home">
              {copyText.workspace}
            </Link>
            <Link
              className="af-button af-button--primary af-button--sm"
              to="/app/home"
            >
              {copyText.getStarted} <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </header>
      <section className="af-container af-public-hero" id="platform">
        <div className="af-public-hero__copy">
          <p className="af-kicker">
            <span className="af-kicker__line" />{" "}
            {copyText.theUnifiedAiWorkspace}
          </p>
          <h1>
            {copyText.build}
            <br />
            {copyText.orchestrate}
            <br />
            <span>{copyText.automate}</span>
          </h1>
          <p className="af-hero__lead">
            {copyText.createSpecializedAiAgentsConnectTheirToolsAndManageTheir}
          </p>
          <div className="af-hero__actions">
            <Link
              className="af-button af-button--primary af-button--lg"
              to="/app/home"
            >
              {copyText.exploreAsterforge} <ArrowRight size={16} />
            </Link>
            <a
              className="af-button af-button--secondary af-button--lg"
              href="#capabilities"
            >
              {copyText.discoverThePlatform} <Play size={14} />
            </a>
          </div>
          <TokenBar />
          <OfficialX />
        </div>
        <ProductVisual />
      </section>
      <section className="af-public-strip">
        <div className="af-container">
          <span>{copyText.oneEnvironment}</span>
          <b>{copyText.manyPossibilities}</b>
          <small>{copyText.designedToBringYourAiWorkTogether}</small>
        </div>
      </section>
      <section className="af-container af-public-section" id="capabilities">
        <div className="af-section-heading">
          <div>
            <p className="af-eyebrow">{copyText.label01PlatformCapabilities}</p>
            <h2>
              {copyText.everythingWorks}
              <br />
              {copyText.betterTogether}
            </h2>
            <p className="af-section-heading__description">
              {copyText.aConnectedSetOfToolsForTheFullLifecycleOf}
            </p>
          </div>
          <span className="af-public-index">{copyText.featureRange}</span>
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
            <p className="af-eyebrow">{copyText.label02TheWorkspace}</p>
            <h2>{copyText.clarityForComplexWork}</h2>
            <p>
              {
                copyText.moveFromASingleConversationToACoordinatedWorkspaceAsterforge
              }
            </p>
            <ul>
              <li>
                <span>01</span> {copyText.aFocusedHomeForYourWork}
              </li>
              <li>
                <span>02</span> {copyText.navigationThatStaysOutOfTheWay}
              </li>
              <li>
                <span>03</span> {copyText.honestSystemAndConnectionStates}
              </li>
            </ul>
            <Link className="af-button af-button--secondary" to="/app/home">
              {copyText.enterTheWorkspace} <ArrowRight size={15} />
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
            <p className="af-eyebrow">{copyText.label03HowItComesTogether}</p>
            <h2>
              {copyText.fromBuildingBlocks}
              <br />
              {copyText.toIntelligentSystems}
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
              <p className="af-eyebrow">{copyText.label04WhyAsterforge}</p>
              <h2>
                {copyText.oneWorkspace}
                <br />
                {copyText.moreRoomToThink}
              </h2>
            </div>
          </div>
          <div className="af-public-adv-grid">
            {[
              copyText.unifiedAiWorkspace,
              copyText.localAiModelIntegration,
              copyText.agentOrchestration,
              copyText.workflowAutomation,
              copyText.infrastructureControl,
              copyText.extensibleArchitecture,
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
          <p className="af-eyebrow">{copyText.yourNextIdeaStartsHere}</p>
          <h2>
            {copyText.makeRoomFor}
            <br />
            <span>{copyText.whatsNext}</span>
          </h2>
          <p>
            {
              copyText.bringYourModelsAgentsAndWorkflowsIntoOneConnectedEnvironment
            }
          </p>
          <Link
            className="af-button af-button--primary af-button--lg"
            to="/app/home"
          >
            {copyText.openAsterforge} <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <footer className="af-public-footer" id="footer">
        <div className="af-container">
          <div className="af-public-footer__top">
            <div>
              <AsterForgeBrand />
              <p>{copyText.aUnifiedWorkspaceForBuildingWithAi}</p>
            </div>
            <div>
              <b>{copyText.product}</b>
              <a href="#capabilities">{copyText.platform}</a>
              <Link to="/app/home">{copyText.workspace}</Link>
              <Link to="/design-system">{copyText.designSystem}</Link>
            </div>
            <div>
              <b>{copyText.resources}</b>
              <a href="#infrastructure">{copyText.infrastructure}</a>
              <a href="https://github.com/coki101/AsterForge/blob/feature/asterforge-design-system/docs/asterforge-dashboard.md">
                {copyText.documentation}
              </a>
              <a href="#footer">{copyText.communityComingSoon}</a>
            </div>
            <div>
              <b>{copyText.information}</b>
              <a href="#footer">{copyText.privacyToBeCompleted}</a>
              <a href="#footer">{copyText.termsToBeCompleted}</a>
            </div>
          </div>
          <div className="af-public-footer__bottom">
            <span>
              © {new Date().getFullYear()} {copyText.asterforge2}
            </span>
            <span>
              {copyText.builtWithIntention} <AsterForgeSymbol size={15} />
            </span>
          </div>
        </div>
      </footer>
    </main>
  );
}
