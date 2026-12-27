import { useState } from "react";
import { tokenCA } from "#/asterforge/token-config";
import { ArrowRight, ArrowUpRight, Bot, Boxes, BrainCircuit, Command, Cpu, Database, Network, Play, Server, Workflow, Zap } from "lucide-react";
import { Link } from "react-router";
import { AsterForgeBrand, AsterForgeSymbol } from "#/asterforge/components";
import "#/asterforge/asterforge.css";

export const meta = () => [
  { title: "AsterForge — Build. Orchestrate. Intelligence." },
  { name: "description", content: "One unified environment to create AI agents, orchestrate workflows and control your AI infrastructure." },
];

const capabilities = [
  { icon: BrainCircuit, number: "01", title: "Neural Chat", text: "A focused space for conversations with the models you choose." },
  { icon: Bot, number: "02", title: "AI Agent Builder", text: "Shape specialised agents with clear roles, tools and instructions." },
  { icon: Workflow, number: "03", title: "AI Flows", text: "Connect steps into repeatable workflows you can inspect and refine." },
  { icon: Server, number: "04", title: "Infrastructure", text: "Keep your model endpoints and runtime environment in view." },
  { icon: Database, number: "05", title: "Knowledge Library", text: "Bring prompts, files and reusable knowledge into one workspace." },
  { icon: Command, number: "06", title: "Command Center", text: "A single place to understand and navigate your AI workspace." },
];
const steps = [
  ["01", "Connect your AI models", "Choose the model environment you want to work with."],
  ["02", "Create intelligent agents", "Define focused assistants around a task and a purpose."],
  ["03", "Build automated workflows", "Arrange connected steps into a repeatable process."],
  ["04", "Manage your infrastructure", "Keep the moving parts of your workspace organised."],
];

function TokenBar() {
  const [notice,setNotice]=useState("");
  return <div className="af-token-bar"><span>CONTRACT ADDRESS</span><code>{tokenCA||"Not configured"}</code>{tokenCA&&<div className="af-hero__actions"><button className="af-button af-button--secondary" onClick={()=>void navigator.clipboard.writeText(tokenCA).then(()=>setNotice("Copied")).catch(()=>setNotice("Copy unavailable"))}>Copy CA</button><a className="af-button af-button--primary" href={"https://jup.ag/swap/SOL-"+tokenCA} target="_blank" rel="noopener noreferrer">BUY-IN</a></div>}<small role="status">{notice}</small></div>;
}
function ProductVisual() {
  return <div className="af-public-visual" aria-label="Illustration of the AsterForge platform">
    <div className="af-public-orbit af-public-orbit--one" /><div className="af-public-orbit af-public-orbit--two" />
    <div className="af-public-glow" />
    <div className="af-public-node af-public-node--core"><AsterForgeSymbol size={43}/><b>ASTER CORE</b><small>ORCHESTRATION LAYER</small></div>
    <div className="af-public-node af-public-node--chat"><BrainCircuit/><span>Neural Chat</span></div>
    <div className="af-public-node af-public-node--agent"><Bot/><span>Agent Builder</span></div>
    <div className="af-public-node af-public-node--flow"><Workflow/><span>AI Flows</span></div>
    <div className="af-public-node af-public-node--infra"><Server/><span>Infrastructure</span></div>
    <svg className="af-public-connectors" viewBox="0 0 620 510" fill="none" aria-hidden="true"><path d="M310 245L125 115M310 245L490 115M310 245L125 390M310 245L490 390" stroke="url(#afline)" strokeWidth="1.5" strokeDasharray="5 7"/><circle cx="310" cy="245" r="115" stroke="rgba(164,132,255,.25)"/><circle cx="310" cy="245" r="165" stroke="rgba(164,132,255,.13)" strokeDasharray="3 9"/><defs><linearGradient id="afline"><stop stopColor="#9b74ff"/><stop offset="1" stopColor="#428fff" stopOpacity=".2"/></linearGradient></defs></svg>
    <div className="af-public-visual-caption"><span className="af-live-dot"/> ONE CONNECTED AI WORKSPACE <span>LOCAL-FIRST BY DESIGN</span></div>
  </div>;
}

function MiniDashboard() {
  return <div className="af-public-dashboard">
    <div className="af-public-dashboard__bar"><span className="af-window-dots"><i/><i/><i/></span><span>AsterForge / Workspace</span><span className="af-public-dashboard__live">PREVIEW</span></div>
    <div className="af-public-dashboard__body">
      <aside><AsterForgeBrand compact/><span className="is-active"><Command/> Home</span><span><BrainCircuit/> Neural Chat</span><span><Bot/> Agent Builder</span><span><Workflow/> AI Flows</span><span><Server/> Infrastructure</span><span><Database/> Library</span></aside>
      <div className="af-public-dashboard__main"><div className="af-public-dashboard__welcome"><div><small>YOUR WORKSPACE</small><h3>Build something intelligent.</h3><p>Your tools, models and workflows in one place.</p></div><AsterForgeSymbol size={38}/></div>
        <div className="af-public-dashboard__metrics"><div><small>ACTIVE AGENTS</small><b>—</b><span>Connect a runtime</span></div><div><small>RUNNING TASKS</small><b>—</b><span>Awaiting activity</span></div><div><small>MODEL STATUS</small><b>—</b><span>Not connected</span></div></div>
        <div className="af-public-dashboard__lower"><div><b>Workspace overview</b><div className="af-public-bars"><i/><i/><i/><i/><i/><i/><i/><i/></div><small>No activity yet — your workspace starts here.</small></div><div><b>Quick access</b><span><BrainCircuit/> New conversation</span><span><Workflow/> Create workflow</span><span><Bot/> Build an agent</span></div></div>
      </div>
    </div>
  </div>;
}

export default function AsterForgePublic() {
  return <main className="af-theme af-page af-public">
    <div className="af-ambient af-ambient--one"/><div className="af-ambient af-ambient--two"/>
    <header className="af-public-header"><div className="af-public-header__inner"><Link to="/" aria-label="AsterForge home"><AsterForgeBrand/></Link>
      <nav aria-label="Main navigation"><a href="#platform">Platform</a><a href="#capabilities">Features</a><a href="#infrastructure">Infrastructure</a><a href="#footer">Documentation</a></nav>
      <div className="af-public-header__actions"><Link className="af-public-signin" to="/app/home">Workspace</Link><Link className="af-button af-button--primary af-button--sm" to="/app/home">Get started <ArrowUpRight size={14}/></Link></div>
    </div></header>
    <section className="af-container af-public-hero" id="platform"><div className="af-public-hero__copy"><p className="af-kicker"><span className="af-kicker__line"/> THE UNIFIED AI WORKSPACE</p><h1>BUILD.<br/>ORCHESTRATE.<br/><span>INTELLIGENCE.</span></h1><p className="af-hero__lead">One unified environment to create AI agents, orchestrate workflows and control your AI infrastructure.</p><div className="af-hero__actions"><Link className="af-button af-button--primary af-button--lg" to="/app/home">Explore AsterForge <ArrowRight size={16}/></Link><a className="af-button af-button--secondary af-button--lg" href="#capabilities">Discover the platform <Play size={14}/></a></div><TokenBar/><div className="af-public-proof"><span><Boxes/> ONE WORKSPACE</span><span><Network/> CONNECTED TOOLS</span><span><Zap/> BUILT TO EXTEND</span></div></div><ProductVisual/></section>
    <section className="af-public-strip"><div className="af-container"><span>ONE ENVIRONMENT.</span><b>Many possibilities.</b><small>Designed to bring your AI work together.</small></div></section>
    <section className="af-container af-public-section" id="capabilities"><div className="af-section-heading"><div><p className="af-eyebrow">01 / PLATFORM CAPABILITIES</p><h2>Everything works<br/>better together.</h2><p className="af-section-heading__description">A connected set of tools for the full lifecycle of your AI projects.</p></div><span className="af-public-index">01 — 06</span></div><div className="af-public-capabilities">{capabilities.map((item)=>{const Icon=item.icon;return <article className="af-public-capability" key={item.number}><span className="af-public-capability__number">{item.number}</span><div className="af-public-capability__icon"><Icon size={22}/></div><h3>{item.title}</h3><p>{item.text}</p><ArrowUpRight className="af-public-capability__arrow" size={17}/></article>})}</div></section>
    <section className="af-public-product" id="infrastructure"><div className="af-container af-public-product__inner"><div className="af-public-product__copy"><p className="af-eyebrow">02 / THE WORKSPACE</p><h2>Clarity for complex work.</h2><p>Move from a single conversation to a coordinated workspace. AsterForge gives each part of your AI toolkit a clear place to live.</p><ul><li><span>01</span> A focused home for your work</li><li><span>02</span> Navigation that stays out of the way</li><li><span>03</span> Honest system and connection states</li></ul><Link className="af-button af-button--secondary" to="/app/home">Enter the workspace <ArrowRight size={15}/></Link></div><MiniDashboard/></div></section>
    <section className="af-container af-public-section af-public-how"><div className="af-section-heading"><div><p className="af-eyebrow">03 / HOW IT COMES TOGETHER</p><h2>From building blocks<br/>to intelligent systems.</h2></div></div><div className="af-public-steps">{steps.map(([number,title,description],i)=><article key={number}><span>{number}</span><div className="af-public-step-icon">{[<Cpu/>,<Bot/>,<Workflow/>,<Server/>][i]}</div><h3>{title}</h3><p>{description}</p></article>)}</div></section>
    <section className="af-public-advantages"><div className="af-container"><div className="af-section-heading"><div><p className="af-eyebrow">04 / WHY ASTERFORGE</p><h2>One workspace.<br/>More room to think.</h2></div></div><div className="af-public-adv-grid">{["Unified AI workspace","Local AI model integration","Agent orchestration","Workflow automation","Infrastructure control","Extensible architecture"].map((item,i)=><div key={item}><span>0{i+1}</span><b>{item}</b><ArrowUpRight size={15}/></div>)}</div></div></section>
    <section className="af-container af-public-cta"><div><AsterForgeSymbol size={36}/><p className="af-eyebrow">YOUR NEXT IDEA STARTS HERE</p><h2>Make room for<br/><span>what’s next.</span></h2><p>Bring your models, agents and workflows into one connected environment.</p><Link className="af-button af-button--primary af-button--lg" to="/app/home">Open AsterForge <ArrowRight size={16}/></Link></div><div className="af-public-cta-orbit"><div/><div/><div/><AsterForgeSymbol size={74}/></div></section>
    <footer className="af-public-footer" id="footer"><div className="af-container"><div className="af-public-footer__top"><div><AsterForgeBrand/><p>A unified workspace for building with AI.</p></div><div><b>PRODUCT</b><a href="#capabilities">Platform</a><Link to="/app/home">Workspace</Link><Link to="/design-system">Design system</Link></div><div><b>RESOURCES</b><a href="#infrastructure">Infrastructure</a><a href="#footer">Documentation — coming soon</a><a href="#footer">Community — coming soon</a></div><div><b>INFORMATION</b><a href="#footer">Privacy — to be completed</a><a href="#footer">Terms — to be completed</a></div></div><div className="af-public-footer__bottom"><span>© {new Date().getFullYear()} AsterForge</span><span>BUILT WITH INTENTION <AsterForgeSymbol size={15}/></span></div></div></footer>
  </main>;
}
