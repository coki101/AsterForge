import { WalletButton } from "#/asterforge/demo/wallet";
import { labels } from "#/asterforge/demo/labels";
import { api } from "#/asterforge/core-client";
import { useState, useEffect } from "react";
import { Link } from "react-router";
import { ArrowUpRight, Copy, Menu, XSocial, Check } from "#/asterforge/icons";
import { Portrait, Brand, Modal } from "#/asterforge/demo/common";
import { project, roles, names, paths } from "#/asterforge/demo/data";

export const meta = () => [
  { title: "AsterForge | AI Token Launchpad on Solana" },
  {
    name: "description",
    content:
      "Explore five specialist agents for Solana project design, launch planning, security, market research and rewards.",
  },
];
const topics = {
  Platform: "PROMETHEUS turns an idea into a project brief. Four specialists cover token design, security, markets and reward allocation. Check availability in ASTER CORE.",
  Agents: "Select a specialist to explore its scope. Open PROMETHEUS in the command center to plan a project.",
  "How Mining Works": "HELIOS models how a launch allocation would be shared among eligible stakers. No deposits, payouts or real rewards are enabled.",
  "Quick Start": "Open Launchpad, choose an active project and buy a lot with virtual funds. Follow the agents in Activity. Progress stays in this browser.",
};
const details = [
  "Compare liquidity, volume and market signals with NEXUS. Follow its virtual positions and adjust its strategy on Testnet.",
  topics["How Mining Works"],
  "Plan supply, fees, liquidity and token allocation with GENESIS. Mainnet launches are disabled.",
  "Inspect token authorities, balances and concentration with SENTINEL. Indicators cannot guarantee safety.",
];
const featured = [...names,"SENTINEL"].map((name,id)=>({name,id,role:roles[id] || "Security"}));
function Mini({agent,open}:{agent:typeof featured[number];open:()=>void}){
  return <button className="df-mini" data-role={agent.role} onClick={open}>
    <Portrait avatar={agent.name}/><span><b>{agent.name}</b><small>AI {agent.role}</small></span><ArrowUpRight/>
  </button>
}
const activityTitle = "Specialist agents";
const navigation = {
  security: "Open Security Center",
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
          {labels.buy} · Mainnet
        </a>
      ) : (
        <button className="df-primary" disabled>
          {labels.buy} · Mainnet
        </button>
      )}
    </div>
  );
}
export default function Landing() {
  const [configured,configure]=useState(false);
  useEffect(()=>{void api<{configured:boolean}>("system").then(data=>configure(data.configured)).catch(()=>configure(false))},[]);
  const [panel, setPanel] = useState("");
  const selected = featured.find((a) => String(a.id) === panel);
  const role = selected?.id ?? -1;
  const destination =
    [...paths,"security"][role] ??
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
          ) : null}
          {configured && <WalletButton />}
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
          <strong>SOLANA TESTNET · ASTER CORE</strong>
          <h1>
            One project.
            <br />
            <span>Five AI agents.</span>
          </h1>
          <p>Watch the agents work. Launch a token, trade with virtual funds and claim rewards on Testnet. Free, no wallet required.</p>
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
          <SentinelSearch/>
          <Link to="/app/forge">PROMETHEUS · THE FORGE ↗</Link>
        </div>
        <div className="df-grid">
          {featured.map((a) => (
            <Mini
              key={a.id}
              agent={a}
              open={() => setPanel(String(a.id))}
            />
          ))}
          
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
                      agent={a}
                      open={() => setPanel(String(a.id))}
                    />
                  ))}
                  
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
function SentinelSearch(){
 const [error,set]=useState("")
 return <form className="sentinel-search" onSubmit={async e=>{
 e.preventDefault()
 const input=new FormData(e.currentTarget).get("address")
 try{const x=await api<{mint:string}>("security/analyze/resolve?input="+encodeURIComponent(String(input).trim()));location.assign("/app/security/token/"+x.mint)}
 catch{set("Check mint or URL")}
 }}>
 <label htmlFor="sentinel-search">{error||"Analyze any Solana token."}</label>
 <input id="sentinel-search" name="address" placeholder="Paste token address or URL" maxLength={512} required onChange={()=>set("")}/>
 <button className="df-primary">Analyze</button></form>
}
