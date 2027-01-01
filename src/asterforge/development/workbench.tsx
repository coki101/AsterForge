import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Linux } from "./linux";
import { Coder, Terminal, bundle } from "./tools";
import Editor, { DiffEditor, loader } from "@monaco-editor/react";
import { api, useSession, subscribe } from "../core-client";
import { Studio } from "../studio";
import { Frame, download, web, github, protect, type Files } from "./artifacts";
import "../forge/forge.css";
import "./workbench.css";
loader.config({ paths: { vs: "/studio-editor/vs" } });
const base = "/app/studio/",
  root = "forge/dev/";
const tabs = [
  "Preview",
  "Code",
  "Files",
  "Changes",
  "Terminal",
  "Architecture",
  "History",
  "GitHub",
  "Deploy",
  "Settings",
];
const post = (path: string, b: any) =>
  api<any>(root + path, "POST", b, crypto.randomUUID());
export default function Workbench() {
  const user = useSession(),
    project = useParams()["*"] || "";
  if (!user) return <LocalStudio />;
  return (
    <Workspace key={user.id + project} project={project} owner={user.id} />
  );
}
function LocalStudio() {
  const [files, setFiles] = useState<Files>({
    "index.html":
      '<link rel="stylesheet" href="style.css"><main id="app"></main><script src="app.js"></script>',
    "app.js": "",
    "style.css": "",
  });
  const [name, select] = useState("app.js"),
    [goal, write] = useState(""),
    [html, preview] = useState(""),
    [proposal, stage] = useState<Files>(),
    [notice, tell] = useState("");
  const file = proposal && Object.keys(proposal)[0];
  return (
    <div className="forge dev">
      <section>
        <h2>Development Studio · Testnet</h2>
        <p>
          Files stay in this tab. Export a ZIP before leaving. Sign in for cloud
          workspaces, repository access and deployments.
        </p>
        <div className="devbar">
          {Object.keys(files).map((k) => (
            <button key={k} aria-pressed={name === k} onClick={() => select(k)}>
              {k}
            </button>
          ))}
          <button
            onClick={() => {
              const path = prompt("New file name")?.trim();
              if (!path) return;
              if (
                !/^[a-zA-Z0-9_-]+[.][a-zA-Z0-9]+$/.test(path) ||
                Object.hasOwn(files, path)
              )
                return tell("Choose a unique filename with an extension.");
              setFiles({ ...files, [path]: "" });
              select(path);
              tell("");
            }}
          >
            New file
          </button>
          <button onClick={() => preview(web(files))}>Preview HTML</button>
          <button
            onClick={() => {
              try {
                protect(files);
                download(files);
                tell("");
              } catch (cause) {
                const e =
                  cause instanceof Error ? cause : new Error(String(cause));
                tell(e.message);
              }
            }}
          >
            Export ZIP
          </button>
        </div>
        <textarea
          aria-label="Source code"
          rows={12}
          spellCheck={false}
          value={files[name]}
          onChange={(e) => setFiles({ ...files, [name]: e.target.value })}
        />
        <p role="status">{notice}</p>
        {html && (
          <>
            <button onClick={() => preview("")}>Close preview</button>
            <div style={{ height: 350 }}>
              <Frame html={html} />
            </div>
          </>
        )}
        <label>
          Describe the change for {name}
          <textarea value={goal} onChange={(e) => write(e.target.value)} />
        </label>
        <Coder files={files} target={name} goal={goal} stage={stage} />
        {file && proposal && (
          <>
            <h3>Proposed change · {file}</h3>
            <pre>{proposal[file]}</pre>
            <button
              onClick={() => {
                setFiles({ ...files, ...proposal });
                select(file);
                stage(undefined);
              }}
            >
              Apply
            </button>
            <button onClick={() => stage(undefined)}>Discard</button>
          </>
        )}
        <Linux files={files} name={name} stage={stage} />
        {name.endsWith(".js") && (
          <Studio key={name} remote={false} source={files[name]} local />
        )}
      </section>
    </div>
  );
}
function Workspace({ project, owner }: { project: string; owner: string }) {
  const [built, compiled] = useState<any>();
  const access = useRef(""),
    popup = useRef<Window | null>(null);
  const [connected, link] = useState(false);
  useEffect(() => {
    const exchange = async (e: MessageEvent) => {
      if (
        !popup.current ||
        e.origin !== location.origin ||
        e.source !== popup.current ||
        e.data?.type !== "github.code"
      )
        return;
      popup.current.close();
      popup.current = null;
      try {
        const result = await post("exchange", {
          code: e.data.code,
          state: e.data.state,
        });
        if (result.project !== project) throw Error("Wrong workspace");
        access.current = result.token;
        link(true);
        say("GitHub connected for this tab");
      } catch (cause) {
        const e = cause instanceof Error ? cause : new Error(String(cause));
        say(e.message);
      }
    };
    window.addEventListener("message", exchange);
    return () => {
      window.removeEventListener("message", exchange);
      access.current = "";
      popup.current?.close();
    };
  }, []);
  const editor = useRef<any>(null);
  const [diagnostics, report] = useState<string[]>([]);
  const go = useNavigate(),
    store = "studio:" + owner + ":" + project;
  const [list, setList] = useState<any[]>([]),
    [w, set] = useState<any>(),
    [notice, say] = useState(""),
    [busy, wait] = useState(false),
    [idea, describe] = useState(""),
    [jobs, activity] = useState<any[]>([]);
  const [files, edit] = useState<Files>({}),
    [name, select] = useState("index.html"),
    [query, search] = useState(""),
    [goal, ask] = useState(""),
    [baseline, capture] = useState<Files>({}),
    [diff, review] = useState<Files>({}),
    [comp, compare] = useState(""),
    [tab, show] = useState("Code"),
    [repo, repository] = useState(""),
    [left, fold] = useState(false),
    [right, hide] = useState(false);
  const token = useRef<HTMLInputElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const dirty = !!w && JSON.stringify(files) !== JSON.stringify(w.files);
  const get = (path: string) => api<any>(root + path + "?project=" + project);
  async function run(fn: () => Promise<any>) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await fn();
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      say(e.message);
    } finally {
      wait(false);
    }
  }
  async function load() {
    const data = await get("state");
    set(data);
    edit(data.files);
  }
  const requestId = useRef(0),
    lastRead = useRef(0);
  async function refresh() {
    const id = ++requestId.current;
    const items = await get("jobs");
    if (id === requestId.current) {
      lastRead.current = Date.now();
      activity(items);
    }
  }
  useEffect(() => {
    let live = true;
    void run(async () => {
      const items = await api<any[]>(root + "list");
      if (!live) return;
      setList(items);
      if (!project) return;
      await post("open", { project });
      if (!live) return;
      const data = await get("state");
      if (!live) return;
      set(data);
      edit(data.files);
      let pref: any = {};
      try {
        pref = JSON.parse(localStorage.getItem(store) || "{}") || {};
      } catch {}
      const initial = pref.name || Object.keys(data.files)[0] || "index.html";
      select(initial);
      ask(data.manifest.fields.description || data.manifest.fields.idea || "");
      show(
        new URLSearchParams(location.search).get("tab") || pref.tab || "Code",
      );
      fold(!!pref.left);
      hide(!!pref.right);
      localStorage.setItem("last-studio:" + owner, project);
      await refresh();
    });
    if (!project)
      return () => {
        live = false;
      };
    let timer: number | undefined;
    const stop = subscribe(owner, (e) => {
      if (e.type.startsWith("agent.") || e.type.startsWith("development.")) {
        if (!timer)
          timer = window.setTimeout(() => {
            timer = undefined;
            void refresh().catch(() => {});
          }, 700);
      }
    });
    const poll = setInterval(() => {
      if (!document.hidden && Date.now() - lastRead.current > 11000)
        void refresh().catch(() => {});
    }, 12000);
    return () => {
      live = false;
      requestId.current++;
      clearInterval(poll);
      clearTimeout(timer);
      stop();
    };
  }, []);
  useEffect(() => {
    if (!w) return;
    localStorage.setItem(store, JSON.stringify({ name, tab, left, right }));
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty) void run(() => save(files, "Edit " + name));
      }
    };
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("beforeunload", leave);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("beforeunload", leave);
    };
  });
  const common = { project, revision: w?.revision };
  async function save(next: Files, label: string) {
    protect(next);
    await post("save", { ...common, files: next, label });
    await load();
    say("Saved · " + label);
  }
  function change(path: string) {
    report([]);
    select(path);
    show("Code");
  }
  function stage(changes: Files) {
    if (!Object.keys(changes).length) throw Error("No file changes returned");
    protect(changes);
    capture(files);
    review(changes);
    compare(Object.keys(changes)[0]);
    show("Changes");
  }
  async function proposeSet() {
    const paths = prompt(
      "Files to generate, separated by commas (up to five)",
      "index.html,style.css,app.js",
    );
    if (!paths) return;
    const selected = [
      ...new Set(
        paths
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean),
      ),
    ];
    if (!selected.length || selected.length > 5)
      throw Error("Choose one to five files");
    for (const target of selected) {
      await post("generate", {
        ...common,
        target,
        instruction: (
          "Implement " +
          target +
          " for a project with " +
          selected.join(", ") +
          ". " +
          goal
        ).slice(0, 900),
      });
      await refresh();
    }
    ask("");
  }
  async function generate(remote = false, fragment = false) {
    let selection;
    if (fragment) {
      const instance = editor.current,
        model = instance?.getModel(),
        s = instance?.getSelection();
      if (!model || !s || s.isEmpty())
        throw Error("Select code in the editor first");
      selection = [
        model.getOffsetAt(s.getStartPosition()),
        model.getOffsetAt(s.getEndPosition()),
      ];
    }

    if (
      remote &&
      !confirm(
        "Send this workspace to the configured isolated OpenHands server and allow execution?",
      )
    )
      return;
    await post("generate", {
      ...common,
      target: name,
      selection,
      instruction: goal.slice(0, 900),
      remote,
      approved: remote,
    });
    await refresh();
    ask("");
  }
  function control(job: any, action: string) {
    void run(async () => {
      await api(
        job.remote ? "workspaces/" + action : "runs/" + job.id + "/" + action,
        "POST",
        { id: job.id },
      );
      await refresh();
    });
  }
  function transfer(mode: string) {
    void run(async () => {
      if (
        !confirm(
          mode === "import"
            ? "Import text files for review?"
            : (mode === "create"
                ? "Create a private repository and push"
                : "Push") +
                " to a new branch in " +
                repo +
                "? Existing files not in this workspace will remain.",
        )
      )
        return;
      const secret = token.current?.value || access.current;
      if (token.current) token.current.value = "";
      const result = await github(repo, secret, mode, files);
      if (result.files) stage(result.files);
      say(result.message);
    });
  }
  const choose = (
    <select
      aria-label="Workspace"
      value={project}
      onChange={(e) => {
        if (!dirty || confirm("Discard unsaved edits?"))
          go(base + e.target.value);
      }}
    >
      <option value="">All workspaces</option>
      {list.map((p) => (
        <option key={p.id} value={p.id}>
          {p.title} ·{" "}
          {p.revision ? "v" + p.revision : p.approved ? "THE FORGE" : "Project"}
        </option>
      ))}
    </select>
  );
  const message = <div role="status">{busy ? "Working…" : notice}</div>;
  if (!project) {
    const last = localStorage.getItem("last-studio:" + owner);
    return (
      <div className="forge">
        <div className="fg-intro">
          <Link to="/app/forge">← THE FORGE</Link>
          <Link to={"/app/security/verification?project=" + project}>
            Verify in SENTINEL ↗
          </Link>
          <h2>Development Studio</h2>
          <p>Build with PROMETHEUS or bring your own source files.</p>
          {message}
        </div>
        <section>
          <h3>Build from Idea</h3>
          <textarea
            value={idea}
            onChange={(e) => describe(e.target.value)}
            placeholder="Describe the app you want to build"
            maxLength={4000}
          />
          {["Build from Idea", "Import GitHub"].map((m, i) => (
            <button
              key={m}
              disabled={busy || (!i && !idea.trim())}
              onClick={() =>
                run(async () => {
                  const p = await api<any>("projects", "POST", {
                    title: idea.trim().slice(0, 100) || "GitHub import",
                    description: idea,
                  });
                  if (!i) {
                    await post("open", { project: p.id });
                    try {
                      await post("generate", {
                        project: p.id,
                        revision: 1,
                        initial: true,
                      });
                    } catch (cause) {
                      const e =
                        cause instanceof Error
                          ? cause
                          : new Error(String(cause));
                      say("Project saved. Generation failed: " + e.message);
                      setList(await api<any[]>(root + "list"));
                      return;
                    }
                  }
                  go(base + p.id + (i ? "?tab=GitHub" : ""));
                })
              }
            >
              {m}
            </button>
          ))}{" "}
          <Link to="/app/forge/open-source">Open Source Builder ↗</Link>
        </section>
        <section>
          <h3>Build from THE FORGE · Improve Project</h3>
          {choose}
          {list.some((p) => p.id === last) && (
            <Link to={base + last}> Resume last session →</Link>
          )}
          {list.map((p) => (
            <article key={p.id}>
              <Link to={base + p.id}>{p.title}</Link> ·{" "}
              {p.revision
                ? "Revision " + p.revision
                : p.approved
                  ? "Approved handoff"
                  : "Project"}
            </article>
          ))}
        </section>
      </div>
    );
  }
  if (!w)
    return (
      <div className="forge">
        {message}
        <Link to="/app/forge">
          Review the project and transfer its specification in THE FORGE →
        </Link>
        <Link to={base}>All workspaces</Link>
      </div>
    );
  const names = Object.keys(files),
    html = built?.revision === w.revision && !dirty ? built.html : web(files);
  const config = w.manifest.fields;
  let deps: any = {};
  try {
    deps = JSON.parse(files["package.json"] || "{}").dependencies || {};
  } catch {}
  return (
    <div className="forge dev" ref={panel}>
      <div className="devbar">
        <Link to="/app/forge">← THE FORGE</Link>
        <Link to={"/app/launchpad/create?project=" + project}>GENESIS ↗</Link>
        <Link to={"/app/security/verification?project=" + project}>
          Verify in SENTINEL ↗
        </Link>
        {choose}
        <small>
          {dirty ? "Unsaved edits" : "Saved · v" + w.revision} · QuickJS ·{" "}
          {w.remote ? "Pi + OpenHands" : "Pi Agent Core · Linux v86"}
        </small>
        <button
          disabled={busy || !dirty}
          onClick={() => run(() => save(files, "Edit " + name))}
        >
          Save
        </button>
        <button onClick={() => download(files)} disabled={!names.length}>
          Export ZIP
        </button>
        <button onClick={() => panel.current?.requestFullscreen()}>
          Fullscreen
        </button>
        {message}
      </div>
      <div className="devbar">
        <button onClick={() => fold(!left)}>Agent</button>
        {tabs.map((t) => (
          <button aria-pressed={tab === t} key={t} onClick={() => show(t)}>
            {t}
          </button>
        ))}
        <button onClick={() => hide(!right)}>Inspector</button>
      </div>
      <div className="devgrid">
        {!left && (
          <section>
            <h3>PROMETHEUS</h3>
            <small>{jobs[0]?.status || "Ready for instructions"}</small>
            <textarea
              rows={5}
              maxLength={900}
              placeholder="Describe the change to the selected file…"
              value={goal}
              onChange={(e) => ask(e.target.value)}
            />
            <button
              disabled={!goal.trim() || dirty || busy}
              onClick={() => run(() => generate())}
            >
              Propose {name}
            </button>
            {tab === "Code" && (
              <button
                disabled={!goal.trim() || dirty || busy}
                onClick={() => run(() => generate(false, true))}
              >
                Edit selection
              </button>
            )}
            <button
              disabled={!goal.trim() || dirty || busy}
              onClick={() => run(proposeSet)}
            >
              Generate file set
            </button>
            {w.remote && (
              <button
                disabled={!goal.trim() || dirty || busy}
                onClick={() => run(() => generate(true))}
              >
                Build with OpenHands
              </button>
            )}
            <p>
              Review every suggestion. The local model supports short edits.
            </p>
            <Coder files={files} target={name} goal={goal} stage={stage} />
            {jobs.map((j) => (
              <article key={j.id}>
                <b>
                  {j.target} · {j.status}
                </b>
                <p>
                  {j.selection ? "Selection · " : ""}
                  {j.instruction}
                </p>
                <small>
                  {j.remote
                    ? "OpenHands"
                    : (j.engine === "pi" ? "Pi · " : "") +
                      (j.model || "PROMETHEUS")}{" "}
                  {j.usage?.tokens} · v{j.revision}
                </small>
                {j.answer && (
                  <details>
                    <summary>Response</summary>
                    <pre>{j.answer}</pre>
                  </details>
                )}
                {j.answer && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        if (j.remote) {
                          stage(JSON.parse(j.answer).changes || {});
                        } else if (j.selection) {
                          const { hash, start, end } = j.selection;
                          if (dirty || w.symbols[j.target]?.hash !== hash)
                            throw Error(
                              "Source changed. Select the current code and request a new edit.",
                            );
                          const before = files[j.target];
                          stage({
                            [j.target]:
                              before.slice(0, start) +
                              j.answer
                                .replace(/^\s*```[^\n]*\n/, "")
                                .replace(/\n```\s*$/, "") +
                              before.slice(end),
                          });
                        } else
                          stage({
                            [j.target]: j.answer
                              .replace(/^\s*```[^\n]*\n/, "")
                              .replace(/\n```\s*$/, ""),
                          });
                      })
                    }
                  >
                    Review {j.revision !== w.revision ? "older " : ""}changes
                  </button>
                )}
                {(j.remote
                  ? ["running", "idle"].includes(j.status)
                  : ["RUNNING", "QUEUED"].includes(j.status)) && (
                  <button onClick={() => control(j, "pause")}>Pause</button>
                )}
                {[
                  "PAUSED",
                  "WAITING_FOR_PROVIDER",
                  "paused",
                  "unavailable",
                ].includes(j.status) && (
                  <button onClick={() => control(j, "resume")}>Resume</button>
                )}
                {[
                  "running",
                  "idle",
                  "paused",
                  "waiting_for_confirmation",
                  "RUNNING",
                  "PAUSED",
                  "QUEUED",
                  "WAITING_FOR_PROVIDER",
                ].includes(j.status) && (
                  <button onClick={() => control(j, "cancel")}>Cancel</button>
                )}
                {j.remote &&
                  ["finished", "cancelled", "error"].includes(j.status) && (
                    <button onClick={() => control(j, "archive")}>
                      Archive
                    </button>
                  )}
              </article>
            ))}
          </section>
        )}
        <section className="devmain">
          <div className="devbar">
            <select value={name} onChange={(e) => change(e.target.value)}>
              {Array.from(new Set([name, ...names])).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <button
              onClick={() => {
                const n = prompt("Relative file path");
                if (n && !Object.hasOwn(files, n)) {
                  edit({ ...files, [n]: "" });
                  change(n);
                }
              }}
            >
              + File
            </button>
            <button onClick={() => show("Files")}>{names.length} files</button>
          </div>
          {tab === "Code" && (
            <Editor
              onMount={(instance) => {
                editor.current = instance;
              }}
              onValidate={(markers) =>
                report(
                  markers
                    .slice(0, 12)
                    .map((m) => m.startLineNumber + ": " + m.message),
                )
              }
              height="57vh"
              theme="vs-dark"
              path={project + "/" + name}
              value={files[name] ?? ""}
              onChange={(v) => {
                if (!busy) edit({ ...files, [name]: v ?? "" });
              }}
              options={{
                readOnly: busy,
                minimap: { enabled: false },
                wordWrap: "on",
                automaticLayout: true,
              }}
            />
          )}
          {tab === "Code" && diagnostics.length > 0 && (
            <details>
              <summary>Editor diagnostics ({diagnostics.length})</summary>
              <pre>{diagnostics.join("\n")}</pre>
              <button
                onClick={() =>
                  ask(
                    (
                      "Correct these diagnostics: " + diagnostics.join("\n")
                    ).slice(0, 900),
                  )
                }
              >
                Ask PROMETHEUS to fix
              </button>
            </details>
          )}
          {tab === "Files" && (
            <>
              <input
                placeholder="Find path or text"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <label>
                Attach source files
                <input
                  type="file"
                  multiple
                  onChange={(e) => {
                    const batch = Array.from(e.target.files || []);
                    void run(async () => {
                      const next: Files = {};
                      for (const f of batch) {
                        if (f.size > 150000) throw Error("File too large");
                        next[f.name] = await f.text();
                      }
                      protect(next);
                      stage(next);
                    });
                  }}
                />
              </label>
              {names
                .filter((n) =>
                  (n + " " + files[n])
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .map((n) => (
                  <article key={n}>
                    <button onClick={() => change(n)}>{n}</button>{" "}
                    {files[n].length} chars
                    <button
                      onClick={() => {
                        if (confirm("Remove " + n + " from the draft?")) {
                          const next = { ...files };
                          delete next[n];
                          edit(next);
                          if (n === name)
                            select(Object.keys(next)[0] || "index.html");
                        }
                      }}
                    >
                      Remove
                    </button>
                  </article>
                ))}
            </>
          )}
          {tab === "Preview" &&
            (html ? (
              <div style={{ height: "58vh" }}>
                <Frame html={html} />
              </div>
            ) : (
              <p>
                Add index.html to preview static web files. Local script and
                stylesheet references are bundled. External requests are
                blocked.
              </p>
            ))}
          <div hidden={tab !== "Terminal"}>
            <Linux key={project} files={files} name={name} stage={stage} />
          </div>
          {tab === "Terminal" && (
            <>
              {w.remote && <Terminal jobs={jobs} project={project} />}
              <Studio key={name} remote={w.remote} source={files[name] || ""} />
            </>
          )}
          {tab === "Changes" &&
            (comp ? (
              <>
                <select value={comp} onChange={(e) => compare(e.target.value)}>
                  {Object.keys(diff).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <DiffEditor
                  key={comp}
                  theme="vs-dark"
                  height="48vh"
                  original={files[comp] || ""}
                  modified={diff[comp]}
                  options={{ readOnly: true, renderSideBySide: false }}
                />
                <button
                  disabled={busy || dirty}
                  onClick={() =>
                    run(async () => {
                      if (
                        !confirm(
                          "Apply all " +
                            Object.keys(diff).length +
                            " proposed files and create a version?",
                        )
                      )
                        return;
                      if (
                        Object.keys(diff).some((n) => files[n] !== baseline[n])
                      )
                        throw Error(
                          "The affected files changed after review. Reopen this proposal.",
                        );
                      await save(
                        { ...files, ...diff },
                        "Apply proposal · " + comp,
                      );
                      change(comp);
                      review({});
                      compare("");
                    })
                  }
                >
                  Approve all ({Object.keys(diff).length})
                </button>
                <button
                  onClick={() => {
                    review({});
                    compare("");
                  }}
                >
                  Reject
                </button>
              </>
            ) : (
              <>
                <p>Current file against last save</p>
                <DiffEditor
                  height="48vh"
                  original={w.files[name] || ""}
                  modified={files[name] || ""}
                  theme="vs-dark"
                  options={{ readOnly: true }}
                />
              </>
            ))}
          {tab === "History" &&
            w.versions.map((v: any) => (
              <article key={v.revision}>
                v{v.revision} · {v.label} ·{" "}
                {new Date(v.created).toLocaleString()}{" "}
                <button
                  disabled={dirty || busy}
                  onClick={() =>
                    run(async () => {
                      if (confirm("Restore all files as a new version?")) {
                        const prev = await api<any>(
                          root +
                            "version?project=" +
                            project +
                            "&v=" +
                            v.revision,
                        );
                        await save(prev.files, "Restore v" + v.revision);
                        change(Object.keys(prev.files)[0] || "index.html");
                      }
                    })
                  }
                >
                  Restore
                </button>
              </article>
            ))}
          {tab === "GitHub" && (
            <>
              <h3>GitHub</h3>
              {w.githubSlug && (
                <a
                  href={
                    "https://github.com/apps/" +
                    w.githubSlug +
                    "/installations/new"
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Select repositories on GitHub ↗
                </a>
              )}
              {connected ? (
                <button
                  onClick={() => {
                    access.current = "";
                    link(false);
                  }}
                >
                  Disconnect tab
                </button>
              ) : w.githubApp ? (
                <button
                  onClick={() => {
                    popup.current = window.open(
                      "about:blank",
                      "_blank",
                      "popup,width=700,height=740",
                    );
                    if (!popup.current)
                      return say("Allow the authorization popup");
                    void run(async () => {
                      const { url } = await post("authorize", { project });
                      popup.current?.location.replace(url);
                    });
                  }}
                >
                  Connect GitHub App
                </button>
              ) : (
                <p>GitHub App not configured. Manual access is available.</p>
              )}
              <input
                placeholder="owner/repository"
                value={repo}
                onChange={(e) => repository(e.target.value)}
              />
              <input
                ref={token}
                type="password"
                autoComplete="off"
                placeholder="Optional fine-grained token"
              />
              <p>
                Sent directly to GitHub for one operation. Public reads need no
                token. Check files for secrets and permissions before sharing.
                Only text files are transferred.
              </p>
              <button disabled={busy} onClick={() => transfer("import")}>
                Import for review
              </button>
              <button
                disabled={busy || dirty || !names.length}
                onClick={() => transfer("push")}
              >
                Push new branch
              </button>
              <button
                disabled={busy || dirty || !names.length}
                onClick={() => transfer("create")}
              >
                Create private repository
              </button>
            </>
          )}
          {tab === "Deploy" && (
            <>
              <h3>Publish web app</h3>
              <button onClick={() => change("backend.js")}>
                Edit backend.js
              </button>
              <p>
                Optional server logic · define function handle(
                {"{request, state}"}) returning {"{response, state}"}. Call it
                with await asterAPI.call(data). Synchronous isolated JavaScript,
                16 KB source, 12 KB output, no network or disk. Each browser has
                separate state.
              </p>
              <button
                disabled={busy || dirty}
                onClick={() =>
                  run(async () => {
                    const entry = prompt(
                      "JavaScript or TypeScript entry path",
                      names.find((n) =>
                        /^(src\/)?(main|index|app)\.[jt]sx?$/.test(n),
                      ) || name,
                    );
                    if (!entry) return;
                    const result = await bundle(files, entry);
                    compiled({ revision: w.revision, html: result });
                    say("Build ready · " + entry);
                    show("Preview");
                  })
                }
              >
                Build local JS / TS
              </button>
              <p>
                {built?.revision === w.revision
                  ? "Compiled bundle selected"
                  : "Publish index.html directly or build a local module tree."}
              </p>
              <p>
                Publishing enables the PostgreSQL data API. Visitor data is
                private to each browser. Use await asterDB.put("key", value),
                asterDB.get("key") and asterDB.remove("key"). Up to 32 keys per
                browser and 256 per app. Unpublishing deletes these records.
                External requests are blocked.
              </p>
              <button
                disabled={busy || dirty || !html}
                onClick={() =>
                  run(async () => {
                    const includeBackend = !!files["backend.js"]?.trim();
                    if (
                      confirm(
                        includeBackend
                          ? "Publish web app and enable server execution of backend.js in QuickJS?"
                          : "Make the bundled web app public?",
                      )
                    ) {
                      await post("publish", {
                        ...common,
                        html,
                        includeBackend,
                        approved: true,
                      });
                      await load();
                    }
                  })
                }
              >
                Publish v{w.revision}
              </button>
              {w.site && (
                <>
                  <a
                    href={base + "site/" + w.site.id}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open published v{w.site.revision} ↗
                  </a>
                  <button
                    disabled={busy || dirty}
                    onClick={() =>
                      run(async () => {
                        if (
                          !confirm(
                            "Delete the publication and all visitor data?",
                          )
                        )
                          return;
                        await post("unpublish", common);
                        await load();
                      })
                    }
                  >
                    Unpublish
                  </button>
                </>
              )}
            </>
          )}
          {tab === "Architecture" && (
            <>
              <h3>Architecture</h3>
              <p>{config.architecture || config.description || config.idea}</p>
              {Object.entries(w.symbols).map(([n, s]: any) => (
                <article key={n}>
                  <b>{n}</b> · {s.parser || "lexical"} →{" "}
                  {s.imports.join(", ") || "No imports detected"}
                  <p>
                    {s.symbols.join(", ")} {s.routes.join(", ")}
                  </p>
                  {s.definitions?.map((d: any) => (
                    <p key={d.name + d.line}>
                      {d.kind} {d.name} · L{d.line}
                    </p>
                  ))}
                  <small>{s.hash}</small>
                </article>
              ))}
              <pre>{JSON.stringify(w.manifest, null, 2)}</pre>
            </>
          )}
          {tab === "Settings" && (
            <>
              <p>
                Use variable names only. Configure secret values at your
                deployment provider.
              </p>
              <button onClick={() => change("environment.example")}>
                Edit environment template
              </button>
              <button
                disabled={!w.manifest.revision || busy || dirty}
                onClick={() =>
                  run(async () => {
                    if (
                      confirm(
                        "Replace context and task plan with the latest transferred revision?",
                      )
                    ) {
                      await post("open", { ...common, refresh: true });
                      await load();
                    }
                  })
                }
              >
                Refresh handoff
              </button>
            </>
          )}
        </section>
        {!right && (
          <section>
            <h3>Project Inspector</h3>
            <p>{w.manifest.title}</p>
            <small>
              {w.plan.filter((t: any) => t.done).length}/{w.plan.length} tasks ·{" "}
              {new Blob([JSON.stringify(files)]).size} bytes
            </small>
            {w.plan.map((t: any, i: number) => (
              <article key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={t.done}
                    disabled={busy}
                    onChange={() =>
                      run(async () => {
                        const plan = w.plan.map((x: any, k: number) =>
                          i === k ? { ...x, done: !x.done } : x,
                        );
                        await post("plan", { ...common, plan });
                        set({ ...w, plan });
                      })
                    }
                  />
                  {t.text}
                </label>
              </article>
            ))}
            <h4>Technologies</h4>
            <p>{config.technology}</p>
            <button onClick={() => change("package.json")}>
              Edit dependencies
            </button>
            <pre>{JSON.stringify(deps, null, 2)}</pre>
            {w.manifest.sources?.map((s: any) => (
              <article key={s.id}>
                {s.url} · {s.license || "Check license"}
                <button
                  onClick={() => {
                    repository(s.url);
                    show("GitHub");
                  }}
                >
                  Inspect on GitHub
                </button>
              </article>
            ))}
            <Link to="/app/forge/open-source">Find reusable engines ↗</Link>
          </section>
        )}
      </div>
    </div>
  );
}
