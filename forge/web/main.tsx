import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  CodeXml,
  Layers,
  ArrowUpRight,
  Check,
  LockKeyhole,
  FileText,
  Download,
  PanelLeft,
  Plus,
} from "lucide-react";
import { BackNavButtonContent } from "../../src/components/shared/buttons/back-nav-button-content";
import { templates, formats, parseDraft, type Draft } from "../contract.ts";
import { brand, repository } from "./config";
import mark from "./mark.svg";
import "./theme.css";
document.title = brand + " · Agent studio";
const icons = {
  Researcher: Compass,
  Developer: CodeXml,
  "Solana Analyst": Layers,
};
const roles = Object.keys(templates) as Draft["role"][];
const storageKey = "forge.draft.v1";
function initial(): Draft {
  try {
    return parseDraft(JSON.parse(localStorage.getItem(storageKey) ?? "null"));
  } catch {
    return { role: "Researcher", goal: templates.Researcher, format: "Brief" };
  }
}
function Studio() {
  const [draft, setDraft] = useState(initial);
  const [status, say] = useState("");
  const [expanded, expand] = useState(location.hash === "#studio");
  function change(patch: Partial<Draft>) {
    setDraft({ ...draft, ...patch });
    say("");
  }
  function focus() {
    document.querySelector("textarea")?.focus();
  }
  function open() {
    expand(true);
    location.hash = "studio";
    requestAnimationFrame(focus);
  }
  function save(download = false) {
    let clean;
    try {
      clean = parseDraft(draft);
    } catch (e) {
      say((e as Error).message);
      return;
    }
    try {
      if (download) {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(clean, null, 2)], {
            type: "application/json",
          }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = "mission.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      } else {
        localStorage.setItem(storageKey, JSON.stringify(clean));
        say("Draft saved on this device.");
      }
    } catch {
      say("Storage unavailable. Try another browser.");
    }
  }
  React.useEffect(() => {
    const onHash = () => expand(location.hash === "#studio");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return (
    <>
      <header>
        <a className="brand" href="#home">
          <img src={mark} alt="" />
          {brand}
        </a>
        <nav>
          <a href="#studio">Agent studio</a>
          <a href="#templates">Templates</a>
          <a href="#faq">FAQ</a>
        </nav>
        <a className="git" href={repository}>
          GitHub <ArrowUpRight />
        </a>
        <button onClick={open}>Create Agent</button>
      </header>
      <main id="home" className={expanded ? "wide" : ""}>
        {expanded ? (
          <a className="back" href="#home">
            <BackNavButtonContent>Home</BackNavButtonContent>
          </a>
        ) : (
          <div className="intro">
            <h1>
              Create your agent.
              <br />
              Give it a mission.
              <br />
              <em>Watch it work.</em>
            </h1>
            <div className="actions">
              <button onClick={open}>
                Create Agent <Plus />
              </button>
              <a className="outline" href="#templates">
                Explore Templates
              </a>
            </div>
            <p>
              <LockKeyhole /> Design preview · Local drafts only
            </p>
          </div>
        )}
        <article id="studio">
          <div className="bar">
            <i /> <i /> <i /> <span>Agent studio</span>
          </div>
          <div className="grid">
            <aside>
              <small>
                <PanelLeft /> Agent type
              </small>
              {roles.map((role) => {
                const Icon = icons[role];
                return (
                  <button
                    key={role}
                    aria-pressed={draft.role === role}
                    onClick={() => change({ role })}
                  >
                    <Icon />
                    {role}
                  </button>
                );
              })}
            </aside>
            <section>
              <small>Mission editor</small>
              <h2>{draft.role}</h2>
              <label htmlFor="goal">What should your agent do?</label>
              <textarea
                id="goal"
                value={draft.goal}
                maxLength={1500}
                onChange={(e) => change({ goal: e.target.value })}
              />
              <label>Output format</label>
              <div className="formats">
                {formats.map((format) => (
                  <button
                    key={format}
                    aria-pressed={draft.format === format}
                    onClick={() => change({ format })}
                  >
                    {format === draft.format && <Check />}
                    {format}
                  </button>
                ))}
              </div>
              <p>
                Keep secrets out of drafts. Saving replaces the local draft.
              </p>
              <div className="actions">
                <button onClick={() => save()}>
                  <FileText />
                  Save draft
                </button>
                <button className="outline" onClick={() => save(true)}>
                  <Download />
                  Export JSON
                </button>
              </div>
              <output>{status}</output>
            </section>
          </div>
        </article>
      </main>
      {!expanded && (
        <>
          <section id="templates">
            <small>Mission templates</small>
            <h2>Start with a task.</h2>
            <div className="list">
              {roles.map((role) => {
                const Icon = icons[role];
                return (
                  <button
                    key={role}
                    onClick={() => {
                      change({ role, goal: templates[role] });
                      open();
                    }}
                  >
                    <Icon />
                    <strong>
                      {role} <ArrowUpRight />
                    </strong>
                    {templates[role]}
                  </button>
                );
              })}
            </div>
          </section>
          <section id="faq">
            <h2>FAQs</h2>
            <details>
              <summary>Can I run an agent here?</summary>This review lets you
              edit and export missions. Sign-in and execution are unavailable.
            </details>
            <details>
              <summary>Where is my draft stored?</summary>Save draft keeps one
              mission in this browser on this device. Export JSON downloads a
              separate copy.
            </details>
            <a href={repository}>View source ↗</a>
          </section>
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Studio />);
