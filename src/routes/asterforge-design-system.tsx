import { copyText } from "#/asterforge/messages";
import { useState } from "react";
import { ModuleArt, type ModuleArtwork } from "#/asterforge/artwork";
import type { MetaFunction } from "react-router";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Command,
  Cpu,
  Database,
  Home,
  Layers3,
  MessageSquare,
  Play,
  Plus,
  Rocket,
  Server,
  Settings2,
  ShieldCheck,
  Sparkles,
  Workflow,
  Zap,
} from "#/asterforge/icons";
import {
  AFButton,
  AFCard,
  AFEmptyState,
  AFFeedback,
  AFMetricCard,
  AFSectionHeader,
  AFStatusPill,
  AsterForgeBrand,
  AsterForgeSymbol,
} from "#/asterforge/components";
import "#/asterforge/asterforge.css";

export const meta: MetaFunction = () => [
  { title: "AsterForge Design System — Visual Foundations" },
  {
    name: "description",
    content:
      "The visual identity, reusable components and design foundations of AsterForge.",
  },
];

const workspaces = [
  { name: "Home", detail: "Your AI hub", icon: Home },
  { name: "Command Center", detail: "Monitor and control", icon: Command },
  { name: "Neural Chat", detail: "Chat with AI", icon: MessageSquare },
  { name: "Agent Builder", detail: "Create agents", icon: Bot },
  { name: "AI Flows", detail: "Automate workflows", icon: Workflow },
  { name: "Infrastructure", detail: "Scale effortlessly", icon: Server },
  { name: "Library", detail: "Explore and share", icon: BookOpen },
  {
    name: "Configuration",
    detail: "Customise your experience",
    icon: Settings2,
  },
];

const palette = [
  {
    name: "Obsidian",
    role: "Primary canvas",
    value: "#070914",
    color: "#070914",
  },
  {
    name: "Deep Space",
    role: "Raised surface",
    value: "#0D1020",
    color: "#0D1020",
  },
  {
    name: "Graphite",
    role: "Panel surface",
    value: "#171A2C",
    color: "#171A2C",
  },
  {
    name: "Aster Violet",
    role: "Primary action",
    value: "#8B5CF6",
    color: "#8B5CF6",
  },
  {
    name: "Ion Indigo",
    role: "Secondary accent",
    value: "#635BEE",
    color: "#635BEE",
  },
  {
    name: "Electric Blue",
    role: "Data accent",
    value: "#48A0FF",
    color: "#48A0FF",
  },
  {
    name: "Signal Green",
    role: "Healthy state",
    value: "#35D49A",
    color: "#35D49A",
  },
  {
    name: "Warm Amber",
    role: "Attention state",
    value: "#F5B84B",
    color: "#F5B84B",
  },
];

export default function AsterForgeDesignSystemPage() {
  const [activeWorkspace, setActiveWorkspace] = useState("Command Center");
  const [isRunning, setIsRunning] = useState(false);
  const [notice, setNotice] = useState("Components are ready to explore.");
  const [model, setModel] = useState("Aster-Reasoner");
  const active =
    workspaces.find((item) => item.name === activeWorkspace) ?? workspaces[1];

  return (
    <div className="af-theme af-page">
      <div className="af-ambient af-ambient--one" aria-hidden="true" />
      <div className="af-ambient af-ambient--two" aria-hidden="true" />
      <header className="af-header">
        <div className="af-header__inner">
          <a
            className="af-header__brand"
            href="#top"
            aria-label={copyText.asterforgeBackToTop}
          >
            <AsterForgeBrand />
          </a>
          <nav className="af-header__nav" aria-label={copyText.mainNavigation}>
            <a href="#platform">{copyText.platform}</a>
            <a href="#foundations">{copyText.foundations}</a>
            <a href="#components">{copyText.components}</a>
          </nav>
          <div className="af-header__actions">
            <span className="af-version">
              {copyText.foundations2} <b>1.0</b>
            </span>
            <a className="af-header__button" href="#components">
              {copyText.exploreSystem} <ArrowRight size={15} />
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="af-hero af-container">
          <div className="af-hero__copy">
            <p className="af-kicker">
              <span className="af-kicker__line" />{" "}
              {copyText.theVisualLanguageOfAsterforge}
            </p>
            <h1>
              {copyText.oneSystem}
              <br />
              <span>{copyText.infiniteIntelligence}</span>
            </h1>
            <p className="af-hero__lead">
              {
                copyText.aConsideredVisualFoundationForBuildingOrchestratingAndScalingAi
              }
            </p>
            <div className="af-hero__actions">
              <AFButton
                size="lg"
                trailingIcon={<ArrowRight size={17} />}
                onClick={() =>
                  document
                    .getElementById("foundations")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                {copyText.exploreTheFoundations}
              </AFButton>
              <a className="af-text-link" href="#platform">
                <span className="af-play-icon">
                  <Play size={12} fill="currentColor" />
                </span>{" "}
                {copyText.previewThePlatform}
              </a>
            </div>
            <div className="af-hero__meta">
              <AFStatusPill tone="success" pulse>
                {copyText.systemActive}
              </AFStatusPill>
              <span>{copyText.designTokensComponentsBrandAssets}</span>
            </div>
          </div>

          <div
            className="af-hero__visual"
            aria-label={copyText.asterforgeApplicationPreview}
          >
            <div className="af-orbit af-orbit--outer" />
            <div className="af-orbit af-orbit--inner" />
            <div className="af-orb af-orb--large" />
            <div className="af-orb af-orb--small" />
            <div className="af-hero-star">
              <AsterForgeSymbol size={92} />
            </div>
            <div className="af-preview-window">
              <div className="af-preview-window__top">
                <div className="af-window-dots">
                  <i />
                  <i />
                  <i />
                </div>
                <span>{copyText.asterforgeCommandCenter}</span>
                <span className="af-preview-window__status">
                  <span /> {copyText.live}
                </span>
              </div>
              <div className="af-preview-window__body">
                <aside className="af-preview-side">
                  <div className="af-preview-side__logo">
                    <AsterForgeBrand compact />
                  </div>
                  {workspaces.slice(0, 6).map((item) => {
                    const Icon = item.icon;
                    return (
                      <span
                        key={item.name}
                        className={
                          item.name === "Command Center" ? "is-current" : ""
                        }
                      >
                        <Icon size={15} />
                        <small>{item.name}</small>
                      </span>
                    );
                  })}
                </aside>
                <div className="af-preview-content">
                  <div className="af-preview-welcome">
                    <div>
                      <p className="af-eyebrow">{copyText.overview01}</p>
                      <h3>{copyText.commandCenter2}</h3>
                      <p>{copyText.yourAgentsAreReadyForWhatComesNext}</p>
                    </div>
                    <div className="af-preview-orbit">
                      <AsterForgeSymbol size={38} />
                    </div>
                  </div>
                  <div className="af-preview-metrics">
                    <AFMetricCard
                      label={copyText.activeAgents}
                      value="12"
                      delta="+2 today"
                      icon={<Bot size={17} />}
                      accent="violet"
                    />
                    <AFMetricCard
                      label={copyText.tasksCompleted}
                      value="8.4K"
                      delta="+12.4%"
                      icon={<CheckCircle2 size={17} />}
                      accent="blue"
                    />
                  </div>
                  <div className="af-preview-bottom">
                    <div className="af-preview-bars">
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>
                    <div>
                      <small>{copyText.platformPerformance}</small>
                      <strong>99.9%</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="af-float-note af-float-note--top">
              <span className="af-float-note__icon">
                <Zap size={15} />
              </span>
              <span>
                <b>{copyText.agentOrchestration}</b>
                <small>{copyText.unifiedWorkflowLayer}</small>
              </span>
            </div>
            <div className="af-float-note af-float-note--bottom">
              <span className="af-live-dot" />
              <span>
                <b>{copyText.allSystemsOperational}</b>
                <small>{copyText.connectedAndSynchronised}</small>
              </span>
            </div>
          </div>
        </section>

        <section className="af-container af-platform" id="platform">
          <div className="af-platform__heading">
            <div>
              <p className="af-eyebrow">{copyText.onePlatformEightSurfaces}</p>
              <h2>
                {copyText.everyCapability}
                <br />
                <span>{copyText.oneCoherentExperience}</span>
              </h2>
            </div>
            <p>{copyText.theSameVisualLanguageAdaptsToEveryWorkspaceFromA}</p>
          </div>
          <div className="af-workspace-grid">
            {workspaces.map((item, index) => {
              return (
                <button
                  type="button"
                  key={item.name}
                  className={
                    "af-workspace-card " +
                    (activeWorkspace === item.name ? "is-selected" : "")
                  }
                  onClick={() => {
                    setActiveWorkspace(item.name);
                    setNotice(
                      item.name + " selected in the live platform preview.",
                    );
                  }}
                >
                  <span className="af-workspace-card__number">
                    0{index + 1}
                  </span>
                  <span className="af-workspace-card__icon">
                    <ModuleArt
                      module={
                        item.name
                          .toLowerCase()
                          .replaceAll(" ", "-") as ModuleArtwork
                      }
                    />
                  </span>
                  <b>{item.name}</b>
                  <small>{item.detail}</small>
                  <ArrowUpRight
                    size={15}
                    className="af-workspace-card__arrow"
                  />
                </button>
              );
            })}
          </div>
        </section>

        <section className="af-container af-showcase" id="foundations">
          <AFSectionHeader
            eyebrow="01 / DESIGN FOUNDATIONS"
            title={copyText.aSystemWithItsOwnGravity}
            description="A focused set of colour, type and surface tokens — tuned for clarity, depth and long sessions."
          />
          <div className="af-foundation-grid">
            <AFCard>
              <div className="af-card-heading">
                <div>
                  <span className="af-card-index">{copyText.a}</span>
                  <div>
                    <h3>{copyText.corePalette}</h3>
                    <p>{copyText.purposefulColourWithARestrainedGlow}</p>
                  </div>
                </div>
                <span className="af-caption">{copyText.label08Tokens}</span>
              </div>
              <div className="af-palette-grid">
                {palette.map((token) => (
                  <div key={token.name} className="af-swatch">
                    <span
                      className="af-swatch__chip"
                      style={{ "--swatch": token.color } as React.CSSProperties}
                    />
                    <span className="af-swatch__meta">
                      <b>{token.name}</b>
                      <small>{token.role}</small>
                      <code>{token.value}</code>
                    </span>
                  </div>
                ))}
              </div>
            </AFCard>
            <AFCard>
              <div className="af-card-heading">
                <div>
                  <span className="af-card-index">{copyText.b}</span>
                  <div>
                    <h3>{copyText.typography}</h3>
                    <p>{copyText.expressiveDisplayQuietlyPreciseUi}</p>
                  </div>
                </div>
                <span className="af-caption">{copyText.outfitSystem}</span>
              </div>
              <div className="af-type-specimen">
                <div className="af-type-label">
                  <span>{copyText.display48}</span>
                  <span>{copyText.label600004em}</span>
                </div>
                <div className="af-type-display">
                  {copyText.asterforge2}
                  <span>
                    <Sparkles size={24} />
                  </span>
                </div>
                <div className="af-type-label">
                  <span>{copyText.heading24}</span>
                  <span>{copyText.label600002em}</span>
                </div>
                <h3>{copyText.buildWithIntention}</h3>
                <div className="af-type-label">
                  <span>{copyText.body14}</span>
                  <span>{copyText.bodyMetrics}</span>
                </div>
                <p>
                  {
                    copyText.clearLanguageAndBalancedRhythmMakeComplexSystemsEasierTo
                  }
                </p>
                <div className="af-type-label">
                  <span>{copyText.mono12}</span>
                  <span>{copyText.ibmPlexMono}</span>
                </div>
                <code className="af-type-mono">
                  {copyText.agentRun}
                  {"{"}
                  {copyText.modeOrchestrate}
                  {"}"})
                </code>
              </div>
            </AFCard>
          </div>
          <div className="af-foundation-grid af-foundation-grid--lower">
            <AFCard>
              <div className="af-card-heading">
                <div>
                  <span className="af-card-index">{copyText.c}</span>
                  <div>
                    <h3>{copyText.depthSurfaces}</h3>
                    <p>{copyText.layeredPanelsAndSoftLuminousEdges}</p>
                  </div>
                </div>
              </div>
              <div className="af-surface-stack">
                <div className="af-surface-sample af-surface-sample--base">
                  <span>{copyText.base070914}</span>
                  <div className="af-surface-sample__inner">
                    {copyText.applicationCanvas}
                  </div>
                </div>
                <div className="af-surface-sample af-surface-sample--raised">
                  <span>{copyText.raised0d1020}</span>
                  <div className="af-surface-sample__inner">
                    {copyText.floatingSurface}
                  </div>
                </div>
                <div className="af-surface-sample af-surface-sample--glass">
                  <span>{copyText.glass72Opacity}</span>
                  <div className="af-surface-sample__inner">
                    {copyText.focusedWorkspace}
                  </div>
                </div>
              </div>
            </AFCard>
            <AFCard>
              <div className="af-card-heading">
                <div>
                  <span className="af-card-index">{copyText.d}</span>
                  <div>
                    <h3>{copyText.brandMarks}</h3>
                    <p>{copyText.oneSymbolTwoWordmarkTreatments}</p>
                  </div>
                </div>
              </div>
              <div className="af-brand-examples">
                <div className="af-brand-example af-brand-example--dark">
                  <AsterForgeBrand tone="light" />
                  <span>{copyText.onDark}</span>
                </div>
                <div className="af-brand-example af-brand-example--light">
                  <AsterForgeBrand tone="dark" />
                  <span>{copyText.onLight}</span>
                </div>
                <div className="af-brand-symbols">
                  <div>
                    <AsterForgeSymbol size={48} />
                    <small>{copyText.symbol}</small>
                  </div>
                  <div>
                    <AsterForgeSymbol size={32} />
                    <small>{copyText.appMark}</small>
                  </div>
                  <div>
                    <AsterForgeSymbol size={22} />
                    <small>{copyText.favicon}</small>
                  </div>
                </div>
              </div>
            </AFCard>
          </div>
        </section>

        <section className="af-container af-components" id="components">
          <AFSectionHeader
            eyebrow="02 / COMPONENT LIBRARY"
            title={copyText.primitivesThatFeelAtHome}
            description="A reusable component layer for the web experience and desktop workspace."
            action={
              <span className="af-component-count">
                <Layers3 size={15} /> {copyText.corePrimitives10}
              </span>
            }
          />
          <div className="af-components-grid">
            <AFCard className="af-components-card">
              <div className="af-card-heading">
                <div>
                  <span className="af-card-index">01</span>
                  <div>
                    <h3>{copyText.buttonsActions}</h3>
                    <p>{copyText.clearHierarchyConsistentFeedback}</p>
                  </div>
                </div>
              </div>
              <div className="af-button-stack">
                <div>
                  <AFButton
                    leadingIcon={<Sparkles size={16} />}
                    trailingIcon={<ArrowRight size={15} />}
                    onClick={() => setNotice("Primary action acknowledged.")}
                  >
                    {copyText.primaryAction}
                  </AFButton>
                  <span>{copyText.primaryEmphasised}</span>
                </div>
                <div>
                  <AFButton
                    variant="secondary"
                    leadingIcon={<Plus size={16} />}
                    onClick={() => setNotice("Secondary action acknowledged.")}
                  >
                    {copyText.secondary}
                  </AFButton>
                  <span>{copyText.secondaryOutlined}</span>
                </div>
                <div>
                  <AFButton
                    variant="ghost"
                    leadingIcon={<Settings2 size={16} />}
                    onClick={() => setNotice("Quiet action acknowledged.")}
                  >
                    {copyText.quietAction}
                  </AFButton>
                  <span>{copyText.ghostLowEmphasis}</span>
                </div>
                <div>
                  <AFButton
                    variant="danger"
                    leadingIcon={<Zap size={16} />}
                    onClick={() => setNotice("Destructive state previewed.")}
                  >
                    {copyText.destructive}
                  </AFButton>
                  <span>{copyText.dangerConfirmFirst}</span>
                </div>
              </div>
            </AFCard>
            <AFCard className="af-components-card">
              <div className="af-card-heading">
                <div>
                  <span className="af-card-index">02</span>
                  <div>
                    <h3>{copyText.cardsMetrics}</h3>
                    <p>{copyText.importantInformationAtAGlance}</p>
                  </div>
                </div>
              </div>
              <div className="af-metric-grid">
                <AFMetricCard
                  label={copyText.activeAgents}
                  value="12"
                  delta="+2"
                  icon={<Bot size={16} />}
                  accent="violet"
                />
                <AFMetricCard
                  label={copyText.totalTasks}
                  value="8.4K"
                  delta="+12%"
                  icon={<CheckCircle2 size={16} />}
                  accent="blue"
                />
                <AFMetricCard
                  label={copyText.uptime}
                  value="99.9%"
                  icon={<Activity size={16} />}
                  accent="green"
                />
                <AFMetricCard
                  label={copyText.modelsAvailable}
                  value="06"
                  icon={<Cpu size={16} />}
                  accent="amber"
                  chart={false}
                />
              </div>
            </AFCard>
            <AFCard className="af-components-card">
              <div className="af-card-heading">
                <div>
                  <span className="af-card-index">03</span>
                  <div>
                    <h3>{copyText.formControls}</h3>
                    <p>{copyText.readableAccessibleAndFocused}</p>
                  </div>
                </div>
              </div>
              <label className="af-field-label" htmlFor="af-model">
                {copyText.defaultModel}
              </label>
              <div className="af-input-wrap">
                <Cpu size={16} />
                <select
                  id="af-model"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                >
                  <option>{copyText.asterReasoner}</option>
                  <option>{copyText.asterCoder}</option>
                  <option>{copyText.localOllama}</option>
                </select>
                <ChevronDown size={15} />
              </div>
              <label className="af-field-label" htmlFor="af-description">
                {copyText.workspaceDescription}
              </label>
              <input
                id="af-description"
                className="af-input"
                type="text"
                defaultValue="Research and synthesis workspace"
              />
              <div className="af-field-footnote">
                <ShieldCheck size={14} />{" "}
                {copyText.changesAreLocalToThisVisualPreview}
              </div>
            </AFCard>
            <AFCard className="af-components-card">
              <div className="af-card-heading">
                <div>
                  <span className="af-card-index">04</span>
                  <div>
                    <h3>{copyText.statusFeedback}</h3>
                    <p>{copyText.stateIsAlwaysVisibleNeverAmbiguous}</p>
                  </div>
                </div>
              </div>
              <div className="af-status-list">
                <div>
                  <AFStatusPill tone="success" pulse>
                    {copyText.operational}
                  </AFStatusPill>
                  <small>{copyText.connectedAndReady}</small>
                </div>
                <div>
                  <AFStatusPill tone="info">{copyText.inProgress}</AFStatusPill>
                  <small>{copyText.agentIsProcessing}</small>
                </div>
                <div>
                  <AFStatusPill tone="warning">
                    {copyText.needsAttention}
                  </AFStatusPill>
                  <small>{copyText.actionMayBeRequired}</small>
                </div>
                <div>
                  <AFStatusPill tone="danger">{copyText.failed}</AFStatusPill>
                  <small>{copyText.interventionRequired}</small>
                </div>
              </div>
              <div className="af-inline-notice" role="status">
                <Check size={14} /> {notice}
              </div>
            </AFCard>
          </div>

          <AFCard className="af-state-showcase">
            <div className="af-card-heading">
              <div>
                <span className="af-card-index">06</span>
                <div>
                  <h3>{copyText.emptyErrorStates}</h3>
                  <p>{copyText.clearNextStepsWhenAWorkspaceHasNoContentOr}</p>
                </div>
              </div>
            </div>
            <div className="af-state-showcase__grid">
              <AFEmptyState
                icon={<BookOpen size={22} />}
                title={copyText.yourLibraryStartsHere}
                description="Saved prompts, files and resources will appear in this space."
                action={
                  <AFButton
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setNotice("Library empty state action selected.")
                    }
                  >
                    {copyText.addAResource}
                  </AFButton>
                }
              />
              <div className="af-state-showcase__feedback">
                <AFFeedback
                  tone="danger"
                  title={copyText.connectionInterrupted}
                >
                  {copyText.theModelEndpointCouldNotBeReachedCheckTheConnection}
                </AFFeedback>
                <AFFeedback tone="success" title={copyText.configurationSaved}>
                  {copyText.yourLocalPreviewSettingsAreReadyToUse}
                </AFFeedback>
              </div>
            </div>
          </AFCard>

          <AFCard className="af-flow-card">
            <div className="af-flow-card__heading">
              <div>
                <p className="af-eyebrow">
                  {copyText.label05WorkflowPrimitive}
                </p>
                <h3>{copyText.fromIntentToOutcome}</h3>
                <p>
                  {
                    copyText.nodeConnectionAndExecutionStatesShareASingleVisualGrammar
                  }
                </p>
              </div>
              <AFButton
                size="sm"
                leadingIcon={<Play size={14} />}
                onClick={() => setIsRunning((value) => !value)}
              >
                {isRunning ? copyText.pausePreview : copyText.runSample}
              </AFButton>
            </div>
            <div
              className={
                "af-flow-track " + (isRunning ? "af-flow-track--running" : "")
              }
            >
              <div className="af-flow-node af-flow-node--start">
                <span>
                  <Sparkles size={16} />
                </span>
                <b>{copyText.start}</b>
                <small>{copyText.trigger}</small>
              </div>
              <div className="af-flow-connector">
                <i />
              </div>
              <div className="af-flow-node">
                <span>
                  <Cpu size={16} />
                </span>
                <b>{copyText.analyse}</b>
                <small>{copyText.reasoning}</small>
              </div>
              <div className="af-flow-connector">
                <i />
              </div>
              <div className="af-flow-node">
                <span>
                  <Database size={16} />
                </span>
                <b>{copyText.process}</b>
                <small>{copyText.execution}</small>
              </div>
              <div className="af-flow-connector">
                <i />
              </div>
              <div className="af-flow-node af-flow-node--end">
                <span>
                  <CheckCircle2 size={16} />
                </span>
                <b>{copyText.respond}</b>
                <small>{copyText.output}</small>
              </div>
            </div>
            <div className="af-flow-card__footer">
              <AFStatusPill
                tone={isRunning ? "info" : "neutral"}
                pulse={isRunning}
              >
                {isRunning ? copyText.previewRunning : copyText.readyToExecute}
              </AFStatusPill>
              <span>{copyText.illustrativeComponentOnlyNoAgentIsLaunched}</span>
            </div>
          </AFCard>
        </section>

        <section className="af-container af-interactive-preview">
          <div className="af-interactive-preview__copy">
            <p className="af-eyebrow">{copyText.label03InteractionModel}</p>
            <h2>
              {copyText.designedToStay}
              <br />
              <span>{copyText.outOfYourWay}</span>
            </h2>
            <p>
              {
                copyText.quietSurfacesFocusedActionsAndImmediateFeedbackHelpUsersStay
              }
            </p>
            <div className="af-interactive-preview__points">
              <span>
                <Check size={15} /> {copyText.accessibleContrast}
              </span>
              <span>
                <Check size={15} /> {copyText.keyboardFriendlyControls}
              </span>
              <span>
                <Check size={15} /> {copyText.responsiveByDefault}
              </span>
            </div>
          </div>
          <div className="af-interactive-preview__panel">
            <div className="af-interactive-preview__top">
              <span>{copyText.liveComponentPreview}</span>
              <AFStatusPill tone="success">{copyText.ready}</AFStatusPill>
            </div>
            <div className="af-interactive-preview__main">
              <div className="af-interactive-preview__avatar">
                <AsterForgeSymbol size={28} />
              </div>
              <div>
                <b>{activeWorkspace}</b>
                <p>
                  {active.detail} {copyText.workspacePreview}
                </p>
              </div>
              <span className="af-interactive-preview__online" />
            </div>
            <div className="af-interactive-preview__event">
              <div className="af-event-icon">
                <Rocket size={16} />
              </div>
              <div>
                <b>{copyText.systemNotification}</b>
                <p>{notice}</p>
              </div>
            </div>
            <div className="af-interactive-preview__actions">
              <AFButton
                size="sm"
                onClick={() =>
                  setNotice(activeWorkspace + " preview action completed.")
                }
                trailingIcon={<ArrowRight size={14} />}
              >
                {copyText.testInteraction}
              </AFButton>
              <AFButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setActiveWorkspace("Command Center");
                  setNotice("Preview reset to Command Center.");
                }}
              >
                {copyText.resetPreview}
              </AFButton>
            </div>
          </div>
        </section>
        <footer className="af-footer af-container">
          <div>
            <AsterForgeBrand />
            <p>{copyText.buildOrchestrateScale}</p>
          </div>
          <span>
            {copyText.asterforgeDesignFoundations} <b>·</b> {copyText.version10}
          </span>
          <a href="#top" aria-label={copyText.backToTop}>
            {copyText.backToTop} <ArrowUpRight size={14} />
          </a>
        </footer>
      </main>
    </div>
  );
}
