import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  PiPulse,
  PiArrowRight,
  PiDeviceMobile,
  PiDeviceTablet,
  PiDesktop,
  PiArrowsOut,
  PiDownload,
  PiCheck,
  PiArrowClockwise,
  PiPaperPlaneRight,
  PiPencil,
} from "react-icons/pi";
import { Face } from "../team";
import { Frame, download } from "../development/artifacts";
import { Coder } from "../development/tools";
import { Modal } from "../demo/common";
import type { Fields } from "./config";

function escapeText(v: string) {
  return v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
function starter(name: string, idea: string) {
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>${escapeText(name)}</title>
<style>
body{background:radial-gradient(ellipse at 75% 0,#302343,transparent 65%),#0a0a13;color:white;font:18px/1.6 system-ui;padding:6%;overflow-wrap:anywhere}
h1{font-size:clamp(28px,6vw,54px);line-height:1.12;letter-spacing:-.05em}
p{color:#c7c5d4;max-width:560px}small{color:#cbadff;letter-spacing:.1em}
</style>
<small>PROJECT BRIEF</small>
<h1>${escapeText(name)}</h1>
<p>${escapeText(idea)}</p></html>`;
}
export function ProjectDesk({
  storage,
  name,
  idea,
  change,
  unsaved,
  children,
  research,
  edit,
}: {
  storage: string;
  name: string;
  idea: string;
  change: (patch: Fields) => void;
  unsaved: boolean;
  children: ReactNode;
  research: () => void;
  edit: () => void;
}) {
  const [tab, view] = useState("Preview"),
    [width, resize] = useState("100%"),
    [full, expand] = useState(false),
    [rev, reload] = useState(0);
  const [html, update] = useState<string | undefined>(() => {
      try {
        return sessionStorage.getItem("code:" + storage) ?? undefined;
      } catch {
        return undefined;
      }
    }),
    [proposal, review] = useState(""),
    [goal, ask] = useState(""),
    [settings, open] = useState(false),
    [notice, say] = useState("");
  function write(value: string) {
    update(value);
    try {
      sessionStorage.setItem("code:" + storage, value);
      say("Code saved in this tab");
    } catch {
      say("Storage full. Export before leaving.");
    }
  }
  const source = html ?? starter(name, idea);
  const files = { "index.html": source };
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") expand(false);
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <div className="venture desk">
      <div className="row heading">
        <b className="pulse">
          <PiPulse />
        </b>
        <button onClick={() => open(true)}>
          {name}
          <PiPencil size={17} />
        </button>
        <small>In development</small>
        <span className="right sub">
          {unsaved ? "Brief in memory" : "Brief saved in tab"}
        </span>
        <button aria-label="Export ZIP" onClick={() => download(files)}>
          <PiDownload /> Export
        </button>
      </div>
      <div className="timeline">
        {["Idea", "Development", "Token", "Security", "Launch"].map(
          (step, i) => (
            <span key={step}>
              {i === 0 ? <PiCheck /> : i + 1} {step}
            </span>
          ),
        )}
      </div>
      <div className="deskgrid">
        <div className="panel chat">
          <div className="profile">
            <img src="/asterforge/agents/PROMETHEUS.webp" alt="" />
            <div>
              <b>PROMETHEUS</b>
              <small>Product agent</small>
            </div>
          </div>
          <div className="messages">
            <p>{idea}</p>
            <div className="row">
              <Face id={0} size={44} />
              <p>
                {html !== undefined
                  ? "Review your changes in Preview. Export a ZIP to keep a copy."
                  : "Your brief is ready. Edit the starter page in Code or use the on-device model to propose a change."}
              </p>
            </div>
            <button onClick={edit}>Edit idea</button> ·{" "}
            <button onClick={() => open(true)}>Project details</button>
            <div className="tasks">
              <span>
                <PiCheck /> Project brief
              </span>
              <button onClick={research}>Research idea</button>
              <Link to="/app/studio">Open Studio</Link>
              <Link to="/app/forge">The Forge</Link>
            </div>
            <Coder
              target="index.html"
              files={files}
              goal={goal || idea}
              stage={(f) => {
                review(f["index.html"]);
                view("Code");
              }}
            />
            {proposal && (
              <>
                <button
                  onClick={() => {
                    write(proposal);
                    review("");
                    view("Preview");
                  }}
                >
                  Apply proposal
                </button>{" "}
                <button onClick={() => review("")}>Discard</button>
              </>
            )}
            <small role="status">{notice}</small>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!goal.trim()) return;
              change({ idea: goal.trim() });
              ask("");
              say("Brief updated. Use Qwen to generate code changes.");
            }}
          >
            <input
              maxLength={2500}
              placeholder="Revise your idea…"
              aria-label="Revise your idea"
              value={goal}
              onChange={(e) => ask(e.target.value)}
            />
            <button aria-label="Update brief" disabled={!goal.trim()}>
              <PiPaperPlaneRight />
            </button>
          </form>
        </div>
        <div className="rightdesk">
          <div className={"panel editor" + (full ? " expanded" : "")}>
            <div className="row toolbar">
              {["Preview", "Code"].map((t) => (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => view(t)}
                >
                  {t}
                </button>
              ))}
              <span className="right" />
              {[PiDesktop, PiDeviceTablet, PiDeviceMobile].map((Icon, j) => (
                <button
                  key={j}
                  aria-label={["Desktop", "Tablet", "Mobile"][j]}
                  onClick={() => resize(["100%", "768px", "390px"][j])}
                >
                  <Icon />
                </button>
              ))}
              <button aria-label="Refresh" onClick={() => reload(rev + 1)}>
                <PiArrowClockwise />
              </button>
              <button aria-label="Fullscreen" onClick={() => expand(!full)}>
                <PiArrowsOut />
              </button>
            </div>
            {tab === "Preview" ? (
              <div className="stage" style={{ width }}>
                <Frame key={rev} html={source} />
              </div>
            ) : (
              <textarea
                aria-label="Source code"
                spellCheck={false}
                readOnly={!!proposal}
                value={proposal || source}
                onChange={(e) => write(e.target.value)}
              />
            )}
          </div>
          <div className="panel row handoff">
            <div>
              <Face id={0} size={85} />
              PROMETHEUS
            </div>
            <PiArrowRight />
            <div>
              <Face id={1} size={85} />
              GENESIS
            </div>
            <div className="right">
              <span>Next · Token design</span>
              <Link
                className="btn"
                to="/app/launchpad?view=testnet"
                state={{
                  brief: {
                    name: name.slice(0, 32),
                    description: idea.slice(0, 160),
                  },
                }}
              >
                Continue to GENESIS <PiArrowRight />
              </Link>
            </div>
          </div>
        </div>
      </div>
      {settings && (
        <Modal title="Project details" close={() => open(false)}>
          <div className="forge">
            <label>
              Project name
              <input
                maxLength={32}
                defaultValue={name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            {children}
            <button onClick={() => open(false)}>Done</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
