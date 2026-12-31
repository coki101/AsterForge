import type { CSSProperties, ReactNode } from "react";
import { ventureText } from "#/asterforge/venture-text";
import { useEffect, useState } from "react";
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
        <small>{ventureText.inDevelopment}</small>
        <span className="af-right sub">
          {unsaved ? ventureText.briefInMemory : ventureText.briefSavedInTab}
        </span>
        <button
          aria-label={ventureText.exportZip}
          onClick={() => download(files)}
        >
          <PiDownload />
          {ventureText.textExport}
        </button>
      </div>
      <div className="timeline">
        {[
          ventureText.idea,
          ventureText.development,
          ventureText.token,
          ventureText.security,
          ventureText.launch,
        ].map((step, i) => (
          <span key={step}>
            {i === 0 ? <PiCheck /> : i + 1} {step}
          </span>
        ))}
      </div>
      <div className="deskgrid">
        <div className="panel chat">
          <div className="profile">
            <img src="/asterforge/agents/PROMETHEUS.webp" alt="" />
            <div>
              <b>PROMETHEUS</b>
              <small>{ventureText.productAgent}</small>
            </div>
          </div>
          <div className="messages">
            <p>{idea}</p>
            <div className="row">
              <Face id={0} size={44} />
              <p>
                {html !== undefined
                  ? ventureText.reviewYourChangesInPreviewExportAZipToKeep
                  : ventureText.yourBriefIsReadyEditTheStarterPageInCodeOr}
              </p>
            </div>
            <button onClick={edit}>{ventureText.editIdea}</button> ·{" "}
            <button onClick={() => open(true)}>
              {ventureText.projectDetails}
            </button>
            <div className="tasks">
              <span>
                <PiCheck />
                {ventureText.textProjectBrief}
              </span>
              <button onClick={research}>{ventureText.researchIdea}</button>
              <Link to="/app/studio">{ventureText.openStudio}</Link>
              <Link to="/app/forge">{ventureText.theForge}</Link>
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
                  {ventureText.applyProposal}
                </button>{" "}
                <button onClick={() => review("")}>
                  {ventureText.discard}
                </button>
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
              placeholder={ventureText.reviseYourIdea}
              aria-label={ventureText.reviseYourIdea2}
              value={goal}
              onChange={(e) => ask(e.target.value)}
            />
            <button
              aria-label={ventureText.updateBrief}
              disabled={!goal.trim()}
            >
              <PiPaperPlaneRight />
            </button>
          </form>
        </div>
        <div className="rightdesk">
          <div className={"panel editor" + (full ? " expanded" : "")}>
            <div className="row toolbar">
              {[ventureText.preview, ventureText.code].map((t) => (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => view(t)}
                >
                  {t}
                </button>
              ))}
              <span className="af-right" />
              {[PiDesktop, PiDeviceTablet, PiDeviceMobile].map((Icon, j) => (
                <button
                  key={j}
                  aria-label={
                    [
                      ventureText.desktop,
                      ventureText.tablet,
                      ventureText.mobile,
                    ][j]
                  }
                  onClick={() => resize(["100%", "768px", "390px"][j])}
                >
                  <Icon />
                </button>
              ))}
              <button
                aria-label={ventureText.refresh}
                onClick={() => reload(rev + 1)}
              >
                <PiArrowClockwise />
              </button>
              <button
                aria-label={ventureText.fullscreen}
                onClick={() => expand(!full)}
              >
                <PiArrowsOut />
              </button>
            </div>
            {tab === "Preview" ? (
              <div
                className="stage"
                style={{ "--preview": width } as CSSProperties}
              >
                <Frame key={rev} html={source} />
              </div>
            ) : (
              <textarea
                aria-label={ventureText.sourceCode}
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
            <div className="af-right">
              <span>{ventureText.nextTokenDesign}</span>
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
                {ventureText.continueToGenesis}
                <PiArrowRight />
              </Link>
            </div>
          </div>
        </div>
      </div>
      {settings && (
        <Modal title={ventureText.projectDetails} close={() => open(false)}>
          <div className="forge">
            <label>
              {ventureText.projectName}
              <input
                maxLength={32}
                defaultValue={name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            {children}
            <button onClick={() => open(false)}>{ventureText.done}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
