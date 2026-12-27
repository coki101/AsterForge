import { useState } from "react";
import { ModuleArt, type ModuleArtwork } from "#/asterforge/artwork";
import type { MetaFunction } from "react-router";
import {
  Activity, ArrowRight, ArrowUpRight, BookOpen, Bot, Check, CheckCircle2,
  ChevronDown, Command, Cpu, Database, Home, Layers3,
  MessageSquare, Play, Plus, Rocket, Server, Settings2, ShieldCheck,
  Sparkles, Workflow, Zap,
} from "#/asterforge/icons";
import {
  AFButton, AFCard, AFEmptyState, AFFeedback, AFMetricCard, AFSectionHeader, AFStatusPill,
  AsterForgeBrand, AsterForgeSymbol,
} from "#/asterforge/components";
import "#/asterforge/asterforge.css";

export const meta: MetaFunction = () => [
  { title: "AsterForge Design System — Visual Foundations" },
  { name: "description", content: "The visual identity, reusable components and design foundations of AsterForge." },
];

const workspaces = [
  { name: "Home", detail: "Your AI hub", icon: Home },
  { name: "Command Center", detail: "Monitor and control", icon: Command },
  { name: "Neural Chat", detail: "Chat with AI", icon: MessageSquare },
  { name: "Agent Builder", detail: "Create agents", icon: Bot },
  { name: "AI Flows", detail: "Automate workflows", icon: Workflow },
  { name: "Infrastructure", detail: "Scale effortlessly", icon: Server },
  { name: "Library", detail: "Explore and share", icon: BookOpen },
  { name: "Configuration", detail: "Customise your experience", icon: Settings2 },
];

const palette = [
  { name: "Obsidian", role: "Primary canvas", value: "#070914", color: "#070914" },
  { name: "Deep Space", role: "Raised surface", value: "#0D1020", color: "#0D1020" },
  { name: "Graphite", role: "Panel surface", value: "#171A2C", color: "#171A2C" },
  { name: "Aster Violet", role: "Primary action", value: "#8B5CF6", color: "#8B5CF6" },
  { name: "Ion Indigo", role: "Secondary accent", value: "#635BEE", color: "#635BEE" },
  { name: "Electric Blue", role: "Data accent", value: "#48A0FF", color: "#48A0FF" },
  { name: "Signal Green", role: "Healthy state", value: "#35D49A", color: "#35D49A" },
  { name: "Warm Amber", role: "Attention state", value: "#F5B84B", color: "#F5B84B" },
];

export default function AsterForgeDesignSystemPage() {
  const [activeWorkspace, setActiveWorkspace] = useState("Command Center");
  const [isRunning, setIsRunning] = useState(false);
  const [notice, setNotice] = useState("Components are ready to explore.");
  const [model, setModel] = useState("Aster-Reasoner");
  const active = workspaces.find((item) => item.name === activeWorkspace) ?? workspaces[1];

  return (
    <div className="af-theme af-page">
      <div className="af-ambient af-ambient--one" aria-hidden="true" />
      <div className="af-ambient af-ambient--two" aria-hidden="true" />
      <header className="af-header">
        <div className="af-header__inner">
          <a className="af-header__brand" href="#top" aria-label="AsterForge, back to top"><AsterForgeBrand /></a>
          <nav className="af-header__nav" aria-label="Main navigation">
            <a href="#platform">Platform</a><a href="#foundations">Foundations</a><a href="#components">Components</a>
          </nav>
          <div className="af-header__actions"><span className="af-version">FOUNDATIONS <b>1.0</b></span><a className="af-header__button" href="#components">Explore system <ArrowRight size={15} /></a></div>
        </div>
      </header>

      <main id="top">
        <section className="af-hero af-container">
          <div className="af-hero__copy">
            <p className="af-kicker"><span className="af-kicker__line" /> THE VISUAL LANGUAGE OF ASTERFORGE</p>
            <h1>One system.<br /><span>Infinite intelligence.</span></h1>
            <p className="af-hero__lead">A considered visual foundation for building, orchestrating and scaling AI agents. Distinctive by design. Consistent across every surface.</p>
            <div className="af-hero__actions">
              <AFButton size="lg" trailingIcon={<ArrowRight size={17} />} onClick={() => document.getElementById("foundations")?.scrollIntoView({ behavior: "smooth" })}>Explore the foundations</AFButton>
              <a className="af-text-link" href="#platform"><span className="af-play-icon"><Play size={12} fill="currentColor" /></span> Preview the platform</a>
            </div>
            <div className="af-hero__meta"><AFStatusPill tone="success" pulse>System active</AFStatusPill><span>Design tokens · Components · Brand assets</span></div>
          </div>

          <div className="af-hero__visual" aria-label="AsterForge application preview">
            <div className="af-orbit af-orbit--outer" /><div className="af-orbit af-orbit--inner" />
            <div className="af-orb af-orb--large" /><div className="af-orb af-orb--small" />
            <div className="af-hero-star"><AsterForgeSymbol size={92} /></div>
            <div className="af-preview-window">
              <div className="af-preview-window__top"><div className="af-window-dots"><i /><i /><i /></div><span>ASTERFORGE / COMMAND CENTER</span><span className="af-preview-window__status"><span /> LIVE</span></div>
              <div className="af-preview-window__body">
                <aside className="af-preview-side">
                  <div className="af-preview-side__logo"><AsterForgeBrand compact /></div>
                  {workspaces.slice(0, 6).map((item) => { const Icon = item.icon; return <span key={item.name} className={item.name === "Command Center" ? "is-current" : ""}><Icon size={15} /><small>{item.name}</small></span>; })}
                </aside>
                <div className="af-preview-content">
                  <div className="af-preview-welcome"><div><p className="af-eyebrow">OVERVIEW / 01</p><h3>Command Center</h3><p>Your agents are ready for what comes next.</p></div><div className="af-preview-orbit"><AsterForgeSymbol size={38} /></div></div>
                  <div className="af-preview-metrics">
                    <AFMetricCard label="Active agents" value="12" delta="+2 today" icon={<Bot size={17} />} accent="violet" />
                    <AFMetricCard label="Tasks completed" value="8.4K" delta="+12.4%" icon={<CheckCircle2 size={17} />} accent="blue" />
                  </div>
                  <div className="af-preview-bottom"><div className="af-preview-bars"><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /></div><div><small>Platform performance</small><strong>99.9%</strong></div></div>
                </div>
              </div>
            </div>
            <div className="af-float-note af-float-note--top"><span className="af-float-note__icon"><Zap size={15} /></span><span><b>Agent orchestration</b><small>Unified workflow layer</small></span></div>
            <div className="af-float-note af-float-note--bottom"><span className="af-live-dot" /><span><b>All systems operational</b><small>Connected and synchronised</small></span></div>
          </div>
        </section>

        <section className="af-container af-platform" id="platform">
          <div className="af-platform__heading"><div><p className="af-eyebrow">ONE PLATFORM / EIGHT SURFACES</p><h2>Every capability.<br /><span>One coherent experience.</span></h2></div><p>The same visual language adapts to every workspace — from a quick conversation to a complex agent workflow.</p></div>
          <div className="af-workspace-grid">
            {workspaces.map((item, index) => { return (
              <button type="button" key={item.name} className={"af-workspace-card " + (activeWorkspace === item.name ? "is-selected" : "")} onClick={() => { setActiveWorkspace(item.name); setNotice(item.name + " selected in the live platform preview."); }}>
                <span className="af-workspace-card__number">0{index + 1}</span><span className="af-workspace-card__icon"><ModuleArt module={item.name.toLowerCase().replaceAll(" ", "-") as ModuleArtwork}/></span><b>{item.name}</b><small>{item.detail}</small><ArrowUpRight size={15} className="af-workspace-card__arrow" />
              </button>
            ); })}
          </div>
        </section>

        <section className="af-container af-showcase" id="foundations">
          <AFSectionHeader eyebrow="01 / DESIGN FOUNDATIONS" title="A system with its own gravity." description="A focused set of colour, type and surface tokens — tuned for clarity, depth and long sessions." />
          <div className="af-foundation-grid">
            <AFCard>
              <div className="af-card-heading"><div><span className="af-card-index">A</span><div><h3>Core palette</h3><p>Purposeful colour with a restrained glow.</p></div></div><span className="af-caption">08 TOKENS</span></div>
              <div className="af-palette-grid">{palette.map((token) => <div key={token.name} className="af-swatch"><span className="af-swatch__chip" style={{ backgroundColor: token.color }} /><span className="af-swatch__meta"><b>{token.name}</b><small>{token.role}</small><code>{token.value}</code></span></div>)}</div>
            </AFCard>
            <AFCard>
              <div className="af-card-heading"><div><span className="af-card-index">B</span><div><h3>Typography</h3><p>Expressive display. Quietly precise UI.</p></div></div><span className="af-caption">OUTFIT / SYSTEM</span></div>
              <div className="af-type-specimen">
                <div className="af-type-label"><span>DISPLAY / 48</span><span>600 · -0.04em</span></div><div className="af-type-display">AsterForge<span>✦</span></div>
                <div className="af-type-label"><span>HEADING / 24</span><span>600 · -0.02em</span></div><h3>Build with intention.</h3>
                <div className="af-type-label"><span>BODY / 14</span><span>400 · 1.6</span></div><p>Clear language and balanced rhythm make complex systems easier to understand.</p>
                <div className="af-type-label"><span>MONO / 12</span><span>IBM PLEX MONO</span></div><code className="af-type-mono">agent.run({"{"}mode: "orchestrate"{"}"})</code>
              </div>
            </AFCard>
          </div>
          <div className="af-foundation-grid af-foundation-grid--lower">
            <AFCard><div className="af-card-heading"><div><span className="af-card-index">C</span><div><h3>Depth & surfaces</h3><p>Layered panels and soft luminous edges.</p></div></div></div><div className="af-surface-stack"><div className="af-surface-sample af-surface-sample--base"><span>BASE / #070914</span><div className="af-surface-sample__inner">Application canvas</div></div><div className="af-surface-sample af-surface-sample--raised"><span>RAISED / #0D1020</span><div className="af-surface-sample__inner">Floating surface</div></div><div className="af-surface-sample af-surface-sample--glass"><span>GLASS / 72% OPACITY</span><div className="af-surface-sample__inner">Focused workspace</div></div></div></AFCard>
            <AFCard><div className="af-card-heading"><div><span className="af-card-index">D</span><div><h3>Brand marks</h3><p>One symbol, two wordmark treatments.</p></div></div></div><div className="af-brand-examples"><div className="af-brand-example af-brand-example--dark"><AsterForgeBrand tone="light" /><span>ON DARK</span></div><div className="af-brand-example af-brand-example--light"><AsterForgeBrand tone="dark" /><span>ON LIGHT</span></div><div className="af-brand-symbols"><div><AsterForgeSymbol size={48} /><small>SYMBOL</small></div><div><AsterForgeSymbol size={32} /><small>APP MARK</small></div><div><AsterForgeSymbol size={22} /><small>FAVICON</small></div></div></div></AFCard>
          </div>
        </section>

        <section className="af-container af-components" id="components">
          <AFSectionHeader eyebrow="02 / COMPONENT LIBRARY" title="Primitives that feel at home." description="A reusable component layer for the web experience and desktop workspace." action={<span className="af-component-count"><Layers3 size={15} /> CORE PRIMITIVES / 10</span>} />
          <div className="af-components-grid">
            <AFCard className="af-components-card"><div className="af-card-heading"><div><span className="af-card-index">01</span><div><h3>Buttons & actions</h3><p>Clear hierarchy, consistent feedback.</p></div></div></div><div className="af-button-stack">
              <div><AFButton leadingIcon={<Sparkles size={16} />} trailingIcon={<ArrowRight size={15} />} onClick={() => setNotice("Primary action acknowledged.")}>Primary action</AFButton><span>PRIMARY / EMPHASISED</span></div>
              <div><AFButton variant="secondary" leadingIcon={<Plus size={16} />} onClick={() => setNotice("Secondary action acknowledged.")}>Secondary</AFButton><span>SECONDARY / OUTLINED</span></div>
              <div><AFButton variant="ghost" leadingIcon={<Settings2 size={16} />} onClick={() => setNotice("Quiet action acknowledged.")}>Quiet action</AFButton><span>GHOST / LOW EMPHASIS</span></div>
              <div><AFButton variant="danger" leadingIcon={<Zap size={16} />} onClick={() => setNotice("Destructive state previewed.")}>Destructive</AFButton><span>DANGER / CONFIRM FIRST</span></div>
            </div></AFCard>
            <AFCard className="af-components-card"><div className="af-card-heading"><div><span className="af-card-index">02</span><div><h3>Cards & metrics</h3><p>Important information at a glance.</p></div></div></div><div className="af-metric-grid"><AFMetricCard label="Active agents" value="12" delta="+2" icon={<Bot size={16} />} accent="violet" /><AFMetricCard label="Total tasks" value="8.4K" delta="+12%" icon={<CheckCircle2 size={16} />} accent="blue" /><AFMetricCard label="Uptime" value="99.9%" icon={<Activity size={16} />} accent="green" /><AFMetricCard label="Models available" value="06" icon={<Cpu size={16} />} accent="amber" chart={false} /></div></AFCard>
            <AFCard className="af-components-card"><div className="af-card-heading"><div><span className="af-card-index">03</span><div><h3>Form controls</h3><p>Readable, accessible and focused.</p></div></div></div><label className="af-field-label" htmlFor="af-model">Default model</label><div className="af-input-wrap"><Cpu size={16} /><select id="af-model" value={model} onChange={(event) => setModel(event.target.value)}><option>Aster-Reasoner</option><option>Aster-Coder</option><option>Local / Ollama</option></select><ChevronDown size={15} /></div><label className="af-field-label" htmlFor="af-description">Workspace description</label><input id="af-description" className="af-input" type="text" defaultValue="Research and synthesis workspace" /><div className="af-field-footnote"><ShieldCheck size={14} /> Changes are local to this visual preview.</div></AFCard>
            <AFCard className="af-components-card"><div className="af-card-heading"><div><span className="af-card-index">04</span><div><h3>Status & feedback</h3><p>State is always visible, never ambiguous.</p></div></div></div><div className="af-status-list"><div><AFStatusPill tone="success" pulse>Operational</AFStatusPill><small>Connected and ready</small></div><div><AFStatusPill tone="info">In progress</AFStatusPill><small>Agent is processing</small></div><div><AFStatusPill tone="warning">Needs attention</AFStatusPill><small>Action may be required</small></div><div><AFStatusPill tone="danger">Failed</AFStatusPill><small>Intervention required</small></div></div><div className="af-inline-notice" role="status"><Check size={14} /> {notice}</div></AFCard>
          </div>

          <AFCard className="af-state-showcase">
            <div className="af-card-heading"><div><span className="af-card-index">06</span><div><h3>Empty & error states</h3><p>Clear next steps when a workspace has no content or a request fails.</p></div></div></div>
            <div className="af-state-showcase__grid">
              <AFEmptyState
                icon={<BookOpen size={22} />}
                title="Your library starts here"
                description="Saved prompts, files and resources will appear in this space."
                action={<AFButton variant="secondary" size="sm" onClick={() => setNotice("Library empty state action selected.")}>Add a resource</AFButton>}
              />
              <div className="af-state-showcase__feedback">
                <AFFeedback tone="danger" title="Connection interrupted">The model endpoint could not be reached. Check the connection and retry.</AFFeedback>
                <AFFeedback tone="success" title="Configuration saved">Your local preview settings are ready to use.</AFFeedback>
              </div>
            </div>
          </AFCard>

          <AFCard className="af-flow-card"><div className="af-flow-card__heading"><div><p className="af-eyebrow">05 / WORKFLOW PRIMITIVE</p><h3>From intent to outcome.</h3><p>Node, connection and execution states share a single visual grammar.</p></div><AFButton size="sm" leadingIcon={<Play size={14} />} onClick={() => setIsRunning((value) => !value)}>{isRunning ? "Pause preview" : "Run sample"}</AFButton></div>
            <div className={"af-flow-track " + (isRunning ? "af-flow-track--running" : "")}><div className="af-flow-node af-flow-node--start"><span><Sparkles size={16} /></span><b>Start</b><small>Trigger</small></div><div className="af-flow-connector"><i /></div><div className="af-flow-node"><span><Cpu size={16} /></span><b>Analyse</b><small>Reasoning</small></div><div className="af-flow-connector"><i /></div><div className="af-flow-node"><span><Database size={16} /></span><b>Process</b><small>Execution</small></div><div className="af-flow-connector"><i /></div><div className="af-flow-node af-flow-node--end"><span><CheckCircle2 size={16} /></span><b>Respond</b><small>Output</small></div></div>
            <div className="af-flow-card__footer"><AFStatusPill tone={isRunning ? "info" : "neutral"} pulse={isRunning}>{isRunning ? "Preview running" : "Ready to execute"}</AFStatusPill><span>Illustrative component only · no agent is launched</span></div>
          </AFCard>
        </section>

        <section className="af-container af-interactive-preview">
          <div className="af-interactive-preview__copy"><p className="af-eyebrow">03 / INTERACTION MODEL</p><h2>Designed to stay<br /><span>out of your way.</span></h2><p>Quiet surfaces, focused actions and immediate feedback help users stay in control as work becomes more complex.</p><div className="af-interactive-preview__points"><span><Check size={15} /> Accessible contrast</span><span><Check size={15} /> Keyboard-friendly controls</span><span><Check size={15} /> Responsive by default</span></div></div>
          <div className="af-interactive-preview__panel"><div className="af-interactive-preview__top"><span>LIVE COMPONENT PREVIEW</span><AFStatusPill tone="success">Ready</AFStatusPill></div><div className="af-interactive-preview__main"><div className="af-interactive-preview__avatar"><AsterForgeSymbol size={28} /></div><div><b>{activeWorkspace}</b><p>{active.detail} · Workspace preview</p></div><span className="af-interactive-preview__online" /></div><div className="af-interactive-preview__event"><div className="af-event-icon"><Rocket size={16} /></div><div><b>System notification</b><p>{notice}</p></div></div><div className="af-interactive-preview__actions"><AFButton size="sm" onClick={() => setNotice(activeWorkspace + " preview action completed.")} trailingIcon={<ArrowRight size={14} />}>Test interaction</AFButton><AFButton variant="secondary" size="sm" onClick={() => { setActiveWorkspace("Command Center"); setNotice("Preview reset to Command Center."); }}>Reset preview</AFButton></div></div>
        </section>
        <footer className="af-footer af-container"><div><AsterForgeBrand /><p>Build. Orchestrate. Scale.</p></div><span>ASTERFORGE DESIGN FOUNDATIONS <b>·</b> VERSION 1.0</span><a href="#top" aria-label="Back to top">Back to top <ArrowUpRight size={14} /></a></footer>
      </main>
    </div>
  );
}
