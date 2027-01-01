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
import { web } from "../development/build";
import { splitSource, checkSource, type Sources } from "./source";
import { Coder, bundle } from "../development/tools";
import { Modal } from "../demo/common";
import { Flow } from "../flow";
import { blueprint, type Reference } from "./blueprint";
import type { Fields } from "./config";

function escapeText(v: string) {
  return v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
function starter(name: string, idea: string) {
  const { title, field, action, done } = blueprint(idea);
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>${escapeText(name)}</title>
<style>
section{border:1px solid #ffffff24;background:#14141dd9;padding:5%;border-radius:16px}
input,button{padding:12px;border:0;border-radius:9px;font:inherit;max-width:100%;box-sizing:border-box}
input{min-width:0;flex:1;background:#262639;color:white}button{background:#ccb0ff;cursor:pointer;color:#171025}
form,article{display:flex;gap:8px;align-items:center;flex-wrap:wrap}article{justify-content:space-between;margin-top:12px;border-top:1px solid #ffffff20;padding-top:12px}
button[aria-pressed=true]{background:#77edbc} h2{margin:0 0 12px}

body{background:radial-gradient(ellipse at 75% 0,#302343,transparent 65%),#0a0a13;color:white;font:18px/1.6 system-ui;padding:6%;overflow-wrap:anywhere}
h1{font-size:clamp(28px,6vw,54px);line-height:1.12;letter-spacing:-.05em}
p{color:#c7c5d4;max-width:560px}small{color:#cbadff;letter-spacing:.1em}
</style>
<small>INTERACTIVE PROTOTYPE · LOCAL</small>
<h1>${escapeText(name)}</h1>
<p>${escapeText(idea)}</p>
<section><h2>${title}</h2><form><input required maxlength="120" placeholder="${field}" aria-label="${field}"><button type="button">${action}</button></form>
<div aria-live="polite"></div></section>
<script>
const form=document.querySelector('form'), field=form.querySelector('input');
function add(e){e.preventDefault();if(!field.value.trim())return;
const row=document.createElement('article'),btn=document.createElement('button');
row.textContent=field.value.trim();btn.textContent='${done}';btn.setAttribute('aria-pressed','false');
btn.onclick=()=>btn.setAttribute('aria-pressed',String(btn.getAttribute('aria-pressed')!=='true'));
row.append(btn);form.nextElementSibling.prepend(row);form.reset();field.focus()}
form.onsubmit=add;form.querySelector('button').onclick=add;
field.onkeydown=e=>{if(e.key==='Enter')add(e)}
</script></html>`;
}
export function ProjectDesk({
  run,
  retry,
  storage,
  name,
  idea,
  change,
  unsaved,
  children,
  research,
  edit,
}: {
  run: { query: string; state: string; items: Reference[] };
  retry: () => void;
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
  const [target, pick] = useState("index.html");
  const [versions, save] = useState<Sources[]>(() => {
    try {
      const history = sessionStorage.getItem("revisions:" + storage);
      if (history) return JSON.parse(history);
      const prior = sessionStorage.getItem("code:" + storage);
      if (prior) return [splitSource(prior)];
    } catch {
      /* No tab storage available. */
    }
    return [];
  });
  const [proposal, review] = useState(""),
    [goal, ask] = useState(""),
    [settings, open] = useState(false),
    [notice, say] = useState(""),
    [result, display] = useState({ html: "", status: "Checking…" });
  const initial = starter(name, idea);
  const sources = versions[0] ?? splitSource(initial);
  const source = sources[target] ?? "";
  function write(value: string, restore?: Sources) {
    const next = [
      restore ?? { ...sources, [target]: value },
      ...(versions.length ? versions : [sources]),
    ].slice(0, 12);
    save(next);
    try {
      sessionStorage.setItem("revisions:" + storage, JSON.stringify(next));
      say("Revision saved in this tab");
    } catch {
      say("Storage full. Export before leaving.");
    }
  }
  useEffect(() => {
    let cancelled = false;
    const current = versions[0] ?? splitSource(initial);
    const timer = setTimeout(async () => {
      try {
        checkSource(current);
        const html = current["app.js"]
          ? await bundle(current, "app.js")
          : web(current);
        if (!cancelled)
          display({
            html,
            status: current["app.js"]
              ? "Structure checked · JS compiled"
              : "Structure checked · no JS build",
          });
      } catch (e) {
        if (!cancelled) display({ html: "", status: String(e).slice(0, 400) });
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [versions, initial, rev]);
  const plan = blueprint(idea);
  const files = {
    ...sources,
    "brief.json": JSON.stringify(
      {
        name,
        idea,
        prototype: !versions.length ? plan : null,
        references: run.items.map((x) => ({
          url: x.url,
          license: x.evidence.repo?.license,
          manifests: x.evidence.repo?.manifests,
          release: x.evidence.repo?.release,
        })),
      },
      null,
      2,
    ),
  };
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
      <div className="af-build">
        <Flow
          agent={0}
          active={["search", "inspect"].includes(run.state) ? 1 : 4}
          quiet={!["search", "inspect"].includes(run.state)}
          steps={[
            [ventureText.idea, name],
            [
              ventureText.git,
              run.state === "search"
                ? ventureText.finding
                : run.state === "error"
                  ? ventureText.unreachable
                  : run.query
                    ? run.items.length === 1
                      ? ventureText.oneRef
                      : run.items.length + ventureText.matches
                    : ventureText.skipped,
            ],
            [
              ventureText.development,
              !versions.length ? plan.title : ventureText.customCode,
            ],
            [
              ventureText.preview,
              result.html ? ventureText.readyLocal : "Checking build",
            ],
          ]}
        />
        <div role="status">
          {run.query && (
            <small>
              {ventureText.git} · {run.query} ·{" "}
              {run.state === "error"
                ? ventureText.repoError
                : run.state === "empty"
                  ? ventureText.noMatch
                  : run.state === "search"
                    ? ventureText.finding
                    : run.state === "inspect"
                      ? ventureText.inspecting + run.items[0].evidence.title
                      : run.state === "partial"
                        ? ventureText.partialRefs
                        : ventureText.reviewRefs}{" "}
              {!["search", "inspect"].includes(run.state) && (
                <button onClick={retry}>
                  <PiArrowClockwise /> {ventureText.retrySearch}
                </button>
              )}
            </small>
          )}
        </div>
        {run.items.length > 0 && (
          <div className="af-repos">
            {run.items.map(({ url, evidence: e }) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                <b>{e.title} ↗</b>
                <small>
                  {e.repo?.language} · {e.repo?.license} {ventureText.starCount}{" "}
                  {e.repo?.stars}
                </small>
                <small>{e.excerpt?.slice(0, 100)}</small>
                {e.repo?.manifests?.length ? (
                  <small>{e.repo.manifests.join(" · ")}</small>
                ) : null}
                {e.repo?.release && <small>{e.repo.release}</small>}
              </a>
            ))}
          </div>
        )}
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
                {versions.length > 0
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

              <Link to="/app/forge">{ventureText.theForge}</Link>
            </div>
            <Coder
              target={target}
              files={sources}
              goal={
                (goal || idea) +
                " · Files: " +
                Object.keys(sources).join(", ") +
                (result.html ? "" : " · Repair: " + result.status)
              }
              stage={(f) => {
                review(f[target]);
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
              <select
                aria-label={deskLabels.file}
                disabled={!!proposal}
                value={target}
                onChange={(e) => {
                  pick(e.target.value);
                  view("Code");
                }}
              >
                {Object.keys(sources).map((path) => (
                  <option key={path}>{path}</option>
                ))}
              </select>
              <select
                aria-label={deskLabels.restore}
                disabled={!!proposal}
                value=""
                onChange={(e) => {
                  if (e.target.value) write("", versions[+e.target.value]);
                }}
              >
                <option value="">
                  {deskLabels.history} ({versions.length})
                </option>
                {versions.slice(1).map((_, i) => (
                  <option key={i} value={i + 1}>
                    {deskLabels.restore} {i + 1} {deskLabels.ago}
                  </option>
                ))}
              </select>
              <small role="status">{result.status}</small>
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
                {result.html && <Frame key={rev} html={result.html} />}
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
const deskLabels = {
  file: "Project file",
  restore: "Restore revision",
  history: "History",
  ago: "edits ago",
};
