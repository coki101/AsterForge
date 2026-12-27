import { useState } from "react";
import { NavLink, Outlet, useLocation, Link } from "react-router";
import { Activity, Bell, BookOpen, Bot, BrainCircuit, Command, Cpu, Home, Menu, Search, Server, Settings2, Workflow, X, ExternalLink } from "lucide-react";
import { AsterForgeBrand, AsterForgeSymbol } from "#/asterforge/components";
import "./asterforge.css";

const groups = [
  { label: "WORKSPACE", items: [{to:"/app/home",label:"Home",icon:Home},{to:"/app/command-center",label:"Command Center",icon:Command},{to:"/app/neural-chat",label:"Neural Chat",icon:BrainCircuit},{to:"/app/agent-builder",label:"Agent Builder",icon:Bot},{to:"/app/ai-flows",label:"AI Flows",icon:Workflow}] },
  { label: "SYSTEM", items: [{to:"/app/infrastructure",label:"Infrastructure",icon:Server},{to:"/app/library",label:"Library",icon:BookOpen},{to:"/app/configuration",label:"Configuration",icon:Settings2}] },
];
const titles = Object.fromEntries(groups.flatMap(g=>g.items.map(i=>[i.to,i.label])));
export default function AsterForgeAppLayout() {
  const [menuOpen,setMenuOpen]=useState(false);
  const location=useLocation();
  const current=titles[location.pathname] || "Home";
  return <div className="af-theme af-app-shell">
    <aside className={"af-app-sidebar "+(menuOpen?"is-open":"")}><div className="af-app-brand"><Link to="/app/home"><AsterForgeBrand/></Link><button className="af-mobile-close" onClick={()=>setMenuOpen(false)} aria-label="Close navigation"><X/></button></div>
      {groups.map(group=><div className="af-app-nav-group" key={group.label}><span>{group.label}</span>{group.items.map(item=>{const Icon=item.icon;return <NavLink key={item.to} to={item.to} end={item.to==="/app/home"} onClick={()=>setMenuOpen(false)}><Icon size={17}/>{item.label}</NavLink>})}</div>)}
      <div className="af-app-sidebar-bottom"><div className="af-app-runtime"><span className="af-live-dot"/> LOCAL RUNTIME <b>NOT CONNECTED</b></div><Link to="/conversations" className="af-agent-canvas-link"><ExternalLink size={14}/> Open Agent Canvas</Link><div className="af-app-profile"><span>AF</span><div><b>Local workspace</b><small>Personal environment</small></div></div></div>
    </aside>
    {menuOpen&&<button className="af-app-scrim" onClick={()=>setMenuOpen(false)} aria-label="Close navigation"/>}
    <div className="af-app-main"><header className="af-app-header"><button className="af-mobile-menu" onClick={()=>setMenuOpen(true)} aria-label="Open navigation"><Menu/></button><div className="af-app-breadcrumb"><span>ASTERFORGE</span><b>/</b>{current}</div><div className="af-app-header-actions"><label className="af-app-search"><Search size={15}/><input aria-label="Search workspace" placeholder="Search workspace"/><kbd>⌘ K</kbd></label><button className="af-app-icon-button" aria-label="Notifications (not connected)" title="Notifications are not connected"><Bell size={17}/><i/></button><span className="af-app-system-status"><span className="af-live-dot"/> Offline</span><span className="af-app-avatar">AF</span></div></header>
      <div className="af-app-content"><Outlet/></div>
      <footer className="af-app-footer"><span>ASTERFORGE WORKSPACE</span><span>LOCAL ENVIRONMENT · NOT CONNECTED</span></footer>
    </div>
  </div>;
}
