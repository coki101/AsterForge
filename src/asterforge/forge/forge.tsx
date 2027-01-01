import { ventureText } from "#/asterforge/venture-text";
import { randomUUID } from "#/utils/random-uuid";
import { keywords, shortlist, type Reference } from "./blueprint";
import { ProjectDesk } from "./project-desk";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  PiLightbulb,
  PiCompass,
  PiWrench,
  PiGitBranch,
  PiArrowUpRight,
} from "react-icons/pi";
import { api, useSession, subscribe } from "../core-client";
import { modes, sectors, brief, assessment, type Fields } from "./config";
import Research from "./research";
import Documents from "./documents";
import "./forge.css";
const base = "/app/forge";
const icons = [PiLightbulb, PiCompass, PiWrench, PiGitBranch];
const date = (v: string) => new Date(v).toLocaleString();
const make = (mode: string, id: string) => base + "/" + mode + "?project=" + id;
type Mode = keyof typeof modes;
const write = (path: string, b: any, method = "POST") =>
  api<any>("forge/" + path, method, b, randomUUID());
function Modes() {
  return (
    <div className="fg-cards">
      {Object.entries(modes).map(([m, label], i) => {
        const Icon = icons[i];
        return (
          <Link key={m} to={base + "/" + m}>
            <Icon size={25} />
            <b>{label}</b>
            <PiArrowUpRight />
          </Link>
        );
      })}
    </div>
  );
}
export default function Forge({
  assistant = false,
  enabled,
  configured,
}: {
  assistant?: boolean;
  enabled: boolean;
  configured: boolean;
}) {
  const [newId] = useState(() => randomUUID());
  const user = useSession(),
    path = useParams()["*"]?.split("/")[0] || "",
    [q] = useSearchParams(),
    project = q.get("project");
  const mode = Object.hasOwn(modes, path) ? (path as Mode) : null;
  if (assistant)
    return (
      <div className="forge af-assistant">
        <div className="fg-row">
          <Link to={base}>{ventureText.openTheForge}</Link>
          <Link to="/app/projects">{ventureText.projects}</Link>
          <Link to="/app/activity">{ventureText.recentActivity}</Link>
        </div>
        <PublicBrief mode="create" assistant />
      </div>
    );
  if ((!user || q.has("draft")) && !project && mode === "create")
    return (
      <div className="forge af-assistant">
        <PublicBrief key={q.get("draft")} mode="create" />
      </div>
    );
  return (
    <div className="forge">
      <div className="fg-intro">
        <Link to={base}>{ventureText.prometheusTheForge}</Link>
        <h2>{mode ? modes[mode] : ventureText.fromAnIdeaToAWorkingProduct}</h2>
        {!mode && !project ? (
          <div className="fg-row">
            <Link
              className="af-primary"
              to={"/app/forge/create?draft=" + newId}
            >
              {ventureText.startBuilding}
            </Link>
            {user && (
              <Link to="/app/forge/create">{ventureText.cloudBuild}</Link>
            )}
            <Link to="/app/projects">{ventureText.projects}</Link>
            <Link to="/app/launchpad?create=1">{ventureText.createToken}</Link>
          </div>
        ) : (
          <p>{ventureText.researchOpportunitiesValidateDemandBuildTe}</p>
        )}
      </div>
      {!project && !mode && (
        <details>
          <summary>{ventureText.moreTools}</summary>
          <Modes />
        </details>
      )}
      {!user && !project ? (
        mode ? (
          <PublicBrief mode={mode} />
        ) : null
      ) : !enabled || !configured ? (
        <p role="status">{ventureText.waitingForTheIncubatorService}</p>
      ) : !user ? (
        <section>
          <h3>{ventureText.privateByDefault}</h3>
          <p>
            {ventureText.connectPhantomInTheHeaderAndSignInTo}{" "}
            {mode
              ? modes[mode].toLowerCase()
              : ventureText.exploreProjectsAndOpenYourWorkspace}
            {ventureText.textOnlyYourChosenTitleAndSummaryArePublished}
          </p>
        </section>
      ) : !mode ? (
        <Hub key={user.id} />
      ) : project ? (
        <Work key={user.id + project} project={project} owner={user.id} />
      ) : (
        <Start key={mode} mode={mode} />
      )}
    </div>
  );
}
function briefInput(
  f: Fields,
  change: (patch: Fields) => void,
  keep: (key: keyof typeof brief) => void,
) {
  return function renderField(key: string, label: string, guided = false) {
    return (
      <label
        key={key}
        onFocus={() => {
          if (guided) keep(key as keyof typeof brief);
        }}
      >
        {label}
        {key === "sector" ? (
          <select
            value={f[key] || ""}
            onChange={(e) => change({ [key]: e.target.value })}
          >
            <option value="">{ventureText.notDecided}</option>
            {sectors.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        ) : (
          <textarea
            rows={2}
            maxLength={key === "name" ? 120 : 4000}
            value={f[key] || ""}
            onChange={(e) => change({ [key]: e.target.value })}
          />
        )}
      </label>
    );
  };
}

function PublicBrief({
  mode,
  assistant = false,
}: {
  mode: Mode;
  assistant?: boolean;
}) {
  const [params] = useSearchParams();
  const id = params.get("draft");
  const storage =
    id && /^[a-f0-9-]{36}$/.test(id) ? "af-idea:" + id : "af-idea";
  const [fields, set] = useState<Fields>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storage) || "{}") || {};
    } catch {
      return {};
    }
  });
  const [step, advance] = useState(
    fields.idea && fields.name && mode === "create" && !assistant ? 1 : 0,
  );
  const [unsaved, warn] = useState(false);
  const [desk, openDesk] = useState(mode !== "create");
  useEffect(() => {
    try {
      sessionStorage.setItem(storage, JSON.stringify(fields));
      warn(false);
    } catch {
      warn(true);
    }
  }, [fields, storage]);
  const idea = fields.idea?.trim() || "";
  const name =
    fields.name?.trim() ||
    idea
      .replace(/^(build|make|create|design) (an? |the )?/i, "")
      .split(/\s+/)
      .slice(0, 4)
      .join(" ")
      .slice(0, 32) ||
    "Untitled project";
  const [custom, searchFor] = useState<string>();
  const query = (custom ?? keywords(idea)).trim();
  const [run, track] = useState<{
    query: string;
    state: string;
    items: Reference[];
  }>({ query: "", state: "", items: [] });
  async function findRepos(term: string) {
    if (!term) {
      track({ query: "", state: "", items: [] });
      return;
    }
    track({ query: term, state: "search", items: [] });
    try {
      const items = await api<Reference[]>("forge/research/public", "POST", {
        provider: "github",
        query: term,
      });
      const top = shortlist(items);
      if (top.length) {
        track({ query: term, state: "inspect", items: top });
        const [detail] = await api<Reference[]>(
          "forge/research/public",
          "POST",
          { provider: "repository", query: top[0].url },
        ).catch(() => []);
        if (detail?.url === top[0].url && detail.evidence.repo) {
          const index = items.findIndex((v) => v.url === detail.url);
          items[index] = detail;
          track({
            query: term,
            state: "ready",
            items: [detail, ...top.slice(1)],
          });
        } else track({ query: term, state: "partial", items: top });
      } else track({ query: term, state: "empty", items: [] });
      update((old) => [
        ...old,
        ...items.filter((v) => !old.some((x) => x.id === v.id)),
      ]);
    } catch {
      track({ query: term, state: "error", items: [] });
    }
  }
  const next = () => {
    if (idea) {
      if (!fields.name?.trim()) change({ name });
      void findRepos(query);
      advance(1);
    }
  };
  const [sources, update] = useState<any[]>([]);
  const [busy, wait] = useState(false);
  const [message, tell] = useState("");
  const score = assessment(fields, sources);
  const change = (patch: Fields) => set((old) => ({ ...old, ...patch }));
  async function act(action: string, body: any) {
    if (action === "source") {
      update((old) =>
        old.map((s) =>
          s.id === body.id ? { ...s, annotation: body.annotation } : s,
        ),
      );
      return true;
    }
    if (action === "start") {
      change(body.fields);
      openDesk(false);
      advance(1);
      return true;
    }
    if (busy) return false;
    const queries =
      action === "reference"
        ? [{ ...body, provider: "manual", query: body.title }]
        : body.requests;
    if (!queries?.length || queries.length > 5) {
      tell("Choose up to five searches per request.");
      return false;
    }
    wait(true);
    tell("Researching…");
    try {
      const results = await Promise.allSettled(
        queries.map((q: any) => api<any[]>("forge/research/public", "POST", q)),
      );
      const incoming = results.flatMap((r: any) =>
        r.status === "fulfilled" ? r.value : [],
      );
      const failed = queries
        .filter((_: any, i: number) => results[i].status === "rejected")
        .map((q: any) => q.provider);
      update((old) => {
        const rows = new Map(old.map((s) => [s.id, s]));
        for (const row of incoming) {
          const prior = rows.get(row.id);
          rows.set(
            row.id,
            prior
              ? {
                  ...row,
                  annotation: prior.annotation,
                  previous: prior.evidence,
                }
              : row,
          );
        }
        return [...rows.values()];
      });
      tell(
        incoming.length +
          " results" +
          (failed.length ? " · Unavailable: " + failed.join(", ") : ""),
      );
      return !!incoming.length;
    } finally {
      wait(false);
    }
  }
  const research = (
    <>
      <p role="status">{message}</p>
      <Research
        key={mode}
        data={{
          draft: { mode },
          sources,
          searches: [],
          optional: { article: [] },
          guest: true,
        }}
        act={act}
        f={fields}
        change={change}
        busy={busy}
      />
    </>
  );
  const input = briefInput(
    fields,
    (patch) => set((old) => ({ ...old, ...patch })),
    () => {},
  );
  if (desk)
    return (
      <>
        <nav>
          <button onClick={() => openDesk(false)}>
            {ventureText.textMyIdea}
          </button>
          <Link to={base}>{ventureText.allTools}</Link>
        </nav>
        {research}
      </>
    );
  if (step && idea)
    return (
      <ProjectDesk
        run={run}
        retry={() => void findRepos(run.query)}
        storage={storage}
        name={name}
        idea={idea}
        edit={() => advance(0)}
        change={change}
        research={() => openDesk(true)}
        unsaved={unsaved}
      >
        {" "}
        <details>
          <summary>{ventureText.optionalProjectDetails}</summary>
          <div className="fg-grid">
            {Object.entries(brief)
              .filter(([k]) => !["name", "idea"].includes(k))
              .map(([k, label]) => input(k, label))}
            {input(ventureText.advantage, ventureText.competitiveAdvantage)}
          </div>
        </details>
        {sources.length > 0 && (
          <p>
            {score.decision} · {score.support}
            {ventureText.textDemandSignals}
            {score.against} {ventureText.counterexamples}
          </p>
        )}
      </ProjectDesk>
    );
  return (
    <section className="af-idea" id="public-brief">
      <div className="af-kicker">
        <PiLightbulb />
        {assistant
          ? ventureText.prometheusVentureBuilder
          : ventureText.theForgeBuildMyIdea}
      </div>
      <h2>{ventureText.whatWouldYouLikeToBuild}</h2>
      <p>{ventureText.startWithOneSentenceYouCanAddTheDetailsLat}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!["search", "inspect"].includes(run.state)) next();
        }}
      >
        <textarea
          aria-label={ventureText.yourIdea}
          rows={4}
          maxLength={2500}
          value={fields.idea || ""}
          placeholder={ventureText.aToolThatAlertsSolanaTradersWhenLiquidityC}
          onChange={(e) => change({ idea: e.target.value })}
        />
        <label>
          {ventureText.publicTerms}
          <input
            value={custom ?? query}
            maxLength={100}
            onChange={(e) => searchFor(e.target.value)}
          />
        </label>
        <div className="fg-row">
          <button
            type="submit"
            className="primary"
            disabled={!idea || ["search", "inspect"].includes(run.state)}
          >
            {ventureText.startBuilding2}
            <PiArrowUpRight />
          </button>
          <button type="button" onClick={() => openDesk(true)}>
            {ventureText.researchFirst}
          </button>
        </div>
      </form>
      <small>
        {unsaved ? ventureText.inMemoryOnly : ventureText.savedInThisTab}
        {ventureText.textTestnet2}
      </small>
    </section>
  );
}

function Start({ mode }: { mode: Mode }) {
  const go = useNavigate(),
    [idea, set] = useState(""),
    [sector, choose] = useState(""),
    [error, tell] = useState(""),
    [busy, wait] = useState(false);
  const labels = {
    create: "Describe your idea in a sentence",
    discover: "What problem or market should we explore?",
    improve: "Product name, public URL or description",
    "open-source":
      "Describe the engine you need or paste GitHub repository URLs",
  };
  return (
    <section>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          try {
            const { project } = await write("start", {
              mode,
              fields: { idea, sector, language: "English" },
            });
            go(make(mode, project));
          } catch (cause) {
            const err =
              cause instanceof Error ? cause : new Error(String(cause));
            tell(err.message);
            wait(false);
          }
        }}
      >
        <label>
          {labels[mode]}
          <textarea
            required
            value={idea}
            maxLength={2500}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          {ventureText.sector}
          <select value={sector} onChange={(e) => choose(e.target.value)}>
            <option value="">{ventureText.notDecided}</option>
            {sectors.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button className="primary" disabled={busy || !idea.trim()}>
          {ventureText.createPrivateDraft}
        </button>
        <span role="alert">{error}</span>
      </form>
    </section>
  );
}
function Hub() {
  const [data, update] = useState<any>(),
    [error, tell] = useState(""),
    [term, find] = useState(""),
    [view, choose] = useState("My Projects"),
    [busy, wait] = useState(false);
  const go = useNavigate();
  async function reload() {
    update(await api("forge/hub"));
  }
  useEffect(() => {
    reload().catch((e) => tell(e.message));
  }, []);
  async function act(path: string, body: any, method = "POST") {
    wait(true);
    tell("");
    try {
      const result = await write(path, body, method);
      if (path === "start") return go(make(body.mode, result.project));
      await reload();
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      tell(e.message);
    } finally {
      wait(false);
    }
  }
  const filters: Record<string, string> = {
    "Discover Projects": "published",
    "Trending Ideas": "trending",
    "Recently Published": "published",
    "Most Followed": "followers",
    "Community Picks": "votes",
    "Forge of the Week": "ballot",
  };
  const key = filters[view];
  const list: any[] = !data
    ? []
    : key
      ? data.community
          .filter(
            (p: any) =>
              (key === "published" ||
                (key === "ballot" ? p.weekly : p[key] > 0)) &&
              (view !== "Discover Projects" ||
                (p.title + " " + p.summary)
                  .toLowerCase()
                  .includes(term.toLowerCase())),
          )
          .sort((a: any, b: any) =>
            key === "published"
              ? Date.parse(b.published) - Date.parse(a.published)
              : b[key] - a[key],
          )
      : view === "Saved Opportunities"
        ? data.saved
        : view === "Recent Activity"
          ? data.events
          : data.projects.filter(
              (p: any) => view !== "Drafts" || p.stage === "draft",
            );
  return (
    <>
      <nav>
        {[
          ventureText.myProjects,
          ventureText.drafts,
          ventureText.savedOpportunities,
          ventureText.recentActivity2,
          ...Object.keys(filters),
        ].map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => choose(v)}>
            {v}
          </button>
        ))}
      </nav>
      <section>
        <h3>{view}</h3>
        {view === "Discover Projects" && (
          <input
            type="search"
            value={term}
            onChange={(e) => find(e.target.value)}
            placeholder={ventureText.searchTitleOrDescription}
          />
        )}
        {key === "ballot" && (
          <p>{ventureText.currentUtcWeekRankedByVotesCastSinceEntryE}</p>
        )}
        {key === "trending" && (
          <p>{ventureText.communityInteractionsOverTheLastSevenDaysP}</p>
        )}
        {error && <p role="alert">{error}</p>}
        {!data ? (
          <p>{ventureText.loadingWorkspace}</p>
        ) : !list.length ? (
          <p>
            {ventureText.nothingHereYet}
            <Link to={base + "/create"}>{ventureText.startAProject}</Link>{" "}
            {ventureText.or}
            <Link to={base + "/discover"}>
              {ventureText.discoverOpportunities}
            </Link>
            .
          </p>
        ) : (
          list.map((p, i) =>
            key ? (
              <article key={p.project}>
                <h4>{p.title}</h4>
                <small>
                  {date(p.published)} · {p.followers}
                  {ventureText.textFollowers}
                  {p.votes} {ventureText.votes}
                  {p.weekly && " · " + p.ballot + ventureText.textWeeklyVotes}
                </small>
                <p>{p.summary}</p>
                {!p.mine ? (
                  <div className="fg-row">
                    {[
                      ventureText.vote,
                      ventureText.follow,
                      ventureText.waitlist,
                      ventureText.collaborate,
                      ventureText.comment,
                    ].map((kind) => {
                      const has = p.actions.includes(kind);
                      return (
                        <button
                          key={kind}
                          disabled={busy}
                          onClick={() => {
                            const content =
                              !has && ["comment", "collaborate"].includes(kind)
                                ? prompt(
                                    kind === "comment"
                                      ? "Write a comment"
                                      : "How would you contribute?",
                                  )
                                : "";
                            if (content === null) return;
                            void act("interact", {
                              kind,
                              content,
                              target: p.project,
                              remove: has,
                            });
                          }}
                        >
                          {has ? ventureText.remove : ""}
                          {kind}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <button
                    onClick={() =>
                      act("start", { project: p.project, mode: "create" })
                    }
                  >
                    {ventureText.openProject}
                  </button>
                )}
                {p.comments.map((x: any) => (
                  <p key={x.id}>
                    {x.text}{" "}
                    {p.moderate && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          act(
                            "moderation",
                            { target: p.project, comment: x.id },
                            "DELETE",
                          )
                        }
                      >
                        {ventureText.moderate}
                      </button>
                    )}
                  </p>
                ))}
              </article>
            ) : (
              <article key={p.id || i}>
                <h4>{p.title || p.type}</h4>
                <small>
                  {p.stage || ""} {p.published ? ventureText.textPublished : ""}{" "}
                  {p.updated || p.created ? date(p.updated || p.created) : ""}
                </small>
                <button
                  disabled={busy}
                  onClick={() =>
                    act("start", {
                      project: p.project || p.id,
                      mode: p.mode || "create",
                    })
                  }
                >
                  {ventureText.open}
                </button>
              </article>
            ),
          )
        )}
      </section>
    </>
  );
}
function Work({ project, owner }: { project: string; owner: string }) {
  const [params] = useSearchParams();
  const go = useNavigate(),
    [data, set] = useState<any>(),
    [tab, show] = useState(""),
    [editing, keep] = useState<keyof typeof brief | null>(null),
    [f, display] = useState<Fields>({}),
    [note, report] = useState(""),
    [state, status] = useState(""),
    [stream, delta] = useState<Record<string, string>>({}),
    [busy, wait] = useState(false);
  const current = useRef<Fields>({}),
    revision = useRef(0),
    stage = useRef("draft"),
    dirty = useRef(false),
    timer = useRef<number | undefined>(undefined),
    chain = useRef(Promise.resolve()),
    seq = useRef(0);
  async function reload() {
    const n = ++seq.current;
    const v = await api<any>("forge/work?project=" + project);
    if (n !== seq.current) return;
    if (!revision.current) {
      revision.current = v.draft.revision;
      stage.current = v.draft.stage;
      current.current = v.draft.fields;
      display(current.current);
      show(
        params.get("tab") === "studio"
          ? "Build"
          : v.draft.mode === "create"
            ? "Idea"
            : "Research",
      );
    }
    set(v);
  }
  function flush() {
    window.clearTimeout(timer.current);
    const next = chain.current.then(async () => {
      if (!dirty.current) return;
      const snapshot = current.current;
      const phase = stage.current;
      status("Saving…");
      const v = await write(
        "draft",
        { project, revision: revision.current, fields: snapshot, stage: phase },
        "PUT",
      );
      revision.current = v.revision;
      dirty.current = current.current !== snapshot || stage.current !== phase;
      status(dirty.current ? "Editing…" : "Saved · v" + v.revision);
      set((old: any) => ({
        ...old,
        draft: v,
        history: [
          { ...v, created: v.updated },
          ...old.history.filter((h: any) => h.revision !== v.revision),
        ].slice(0, 80),
      }));
    });
    chain.current = next.catch((e) => {
      status("Unsaved");
      report(
        e.message +
          " · Copy your changes before reloading if another tab edited this draft.",
      );
    });
    return next;
  }
  function change(patch: Fields, replace = false) {
    current.current = replace ? patch : { ...current.current, ...patch };
    display(current.current);
    dirty.current = true;
    status("Editing…");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush().catch(() => {}), 950);
  }
  useEffect(() => {
    const refresh = () => reload().catch((e) => report(e.message));
    void refresh();
    let pending: number | undefined;
    const stop = subscribe(owner, (e) => {
      if (e.type === "agent.delta" && e.data.run) {
        const id = e.data.run;
        delta((prev) => ({
          ...prev,
          [id]: (prev[id] || "") + (e.data.delta || ""),
        }));
      } else if (e.type !== "forge.saved" && !pending)
        pending = window.setTimeout(() => {
          pending = undefined;
          void refresh();
        }, 350);
    });
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", leave);
    return () => {
      stop();
      seq.current++;
      clearTimeout(pending);
      window.removeEventListener("beforeunload", leave);
      if (dirty.current) void flush().catch(() => {});
    };
  }, [project, owner]);
  const running =
    data?.searches.some((s: any) => ["running", "queued"].includes(s.status)) ||
    data?.runs.some((r: any) => ["RUNNING", "QUEUED"].includes(r.status));
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      if (!document.hidden) void reload().catch(() => {});
    }, 12000);
    return () => clearInterval(t);
  }, [running]);
  async function act(path: string, body: any = {}, method = "POST") {
    wait(true);
    report("");
    try {
      await flush();
      const v = path.startsWith("runs/")
        ? await api(path, "POST", body)
        : path === "start"
          ? await write(path, body)
          : await write(path, { project, ...body }, method);
      if (path === "start") {
        go(make(body.mode, v.project));
        return;
      }
      if (path === "search")
        report(
          v.queued
            ? v.queued + " searches queued"
            : "Existing results or pending search reused",
        );
      else if (path === "copy")
        report("Selection saved to the target project.");
      else if (path === "handoff")
        report("Project brief is ready. No code has been executed.");
      else if (path === "weekly") report("Entered this week’s ballot.");
      await reload();
      return v;
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      report(e.message);
    } finally {
      wait(false);
    }
  }
  if (!data)
    return <p role="status">{note || ventureText.openingPrivateWorkspace}</p>;
  const { draft, history, sources, messages, runs } = data;
  const score = assessment(f, sources);
  const aiDraft = messages.find((m: any) => m.role === "assistant");
  const input = briefInput(f, change, keep);
  const ask = (topic: string) => act("ask", { topic });
  const first = editing ?? (score.missing[0] as keyof typeof brief);
  async function attach(file: File) {
    if (file.size > 5242880) return report("Maximum attachment size is 5 MiB.");
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(",")[1]);
        r.onerror = reject;
        r.readAsDataURL(file);
      });
      const v = await api<any>("files", "POST", {
        name: file.name.replace(/[^\w .-]/g, "_"),
        data,
        mime: file.type,
      });
      await api("messages", "POST", {
        conversation: draft.conversation,
        content: "Attachment · " + file.name,
        attachment: v.id,
      });
      await reload();
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      report(e.message);
    }
  }
  return (
    <>
      <section>
        <div className="fg-row">
          <Link to={"/app/security/verification?project=" + project}>
            {ventureText.verifyInSentinel}
          </Link>
          <h3>{f.name || f.idea?.slice(0, 90) || ventureText.untitled}</h3>
          <small>
            {draft.stage} · {state || ventureText.v + draft.revision}
          </small>
          <button onClick={() => void flush().catch(() => {})}>
            {ventureText.save}
          </button>
          {[ventureText.paused2, ventureText.project].map((v) => (
            <button
              key={v}
              disabled={busy || draft.stage === v}
              onClick={() => {
                stage.current = v;
                change({});
                void flush().catch(() => {});
              }}
            >
              {v === "paused"
                ? ventureText.pauseDraft
                : ventureText.convertToProject}
            </button>
          ))}
          {draft.stage === "paused" && (
            <button
              onClick={() => {
                stage.current = "draft";
                change({});
              }}
            >
              {ventureText.resume}
            </button>
          )}
        </div>
        <nav>
          {[
            ventureText.idea,
            ventureText.research,
            ventureText.validation,
            ventureText.documents,
            ventureText.publish,
            ventureText.studio,
            ventureText.history,
          ].map((t) => (
            <button aria-pressed={tab === t} key={t} onClick={() => show(t)}>
              {t}
            </button>
          ))}
        </nav>
        {note && <p role="status">{note}</p>}
        {runs
          .filter((r: any) => !["COMPLETED", "CANCELLED"].includes(r.status))
          .map((r: any) => (
            <article key={r.id}>
              {r.status} · {r.progress}% <p>{stream[r.id] || r.partial_text}</p>
              {r.status !== "FAILED" &&
                [
                  ["PAUSED", "WAITING_FOR_PROVIDER"].includes(r.status)
                    ? ventureText.resume2
                    : ventureText.pause,
                  ventureText.cancel,
                ].map((a) => (
                  <button key={a} onClick={() => act("runs/" + r.id + "/" + a)}>
                    {a}
                  </button>
                ))}
            </article>
          ))}
      </section>
      {tab !== "Idea" && tab !== "Documents" && aiDraft && (
        <details>
          <summary>{ventureText.latestPrometheusDraftUnverified}</summary>
          <p>{aiDraft.content}</p>
        </details>
      )}
      {tab === "Idea" && (
        <section>
          <h3>{ventureText.ideaInterview}</h3>
          <p>
            {first
              ? brief[first]
              : ventureText.allFieldsCoveredReviewTheAssumptionsBefore}
          </p>
          {first && (
            <button
              disabled={!!f[first]?.trim()}
              onClick={() => {
                change({ [first]: "Assumption · unknown, needs confirmation" });
                keep(null);
              }}
            >
              {ventureText.continueWithAnExplicitUnknown}
            </button>
          )}
          {first &&
            input(
              first,
              ventureText.answerOrContinueWithALabeledAssumption,
              true,
            )}
          {first && (
            <button disabled={!f[first]?.trim()} onClick={() => keep(null)}>
              {ventureText.nextQuestion}
            </button>
          )}
          {input(ventureText.assumptions, ventureText.unverifiedAssumptions)}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const question = new FormData(form).get("question");
              if (await act("ask", { topic: "chat", question })) form.reset();
            }}
          >
            <textarea
              name="question"
              required
              maxLength={1200}
              placeholder={ventureText.askPrometheusToChallengeYourIdea}
            />
            <button className="primary" disabled={busy}>
              {ventureText.askPrometheus}
            </button>
          </form>
          <small>
            {ventureText.generatedDraftsAreHypothesesReviewClaimsAg}
          </small>
          {messages.slice(0, 10).map((m: any) => (
            <article key={m.id}>
              <small>
                {m.role === "user" ? ventureText.you : "PROMETHEUS"} ·{" "}
                {date(m.created)}
              </small>
              <p>{m.content}</p>
              {!m.attachment && (
                <>
                  {first && (
                    <button
                      onClick={() => {
                        change({
                          [first]: m.content.slice(
                            0,
                            first === "name" ? 120 : 4000,
                          ),
                        });
                        keep(null);
                      }}
                    >
                      {ventureText.useForCurrentAnswer}
                    </button>
                  )}
                  <button onClick={() => change({ solution: m.content })}>
                    {ventureText.useAsEditableSolution}
                  </button>
                </>
              )}
            </article>
          ))}
          <h3>
            {ventureText.structuredBrief}
            {score.coverage}
            {ventureText.textComplete}
          </h3>
          <div className="fg-grid">
            {Object.entries(brief).map(([key, label]) => input(key, label))}
          </div>
          <label>
            {ventureText.attachDocumentsOrReferenceScreenshots}
            <input
              type="file"
              accept=".txt,.json,.pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void attach(file);
              }}
            />
          </label>
          {data.files.map((file: any) => (
            <button
              key={file.id}
              onClick={async () => {
                try {
                  const res = await api<any>("files/" + file.id);
                  location.assign(res.url);
                } catch (cause) {
                  const e =
                    cause instanceof Error ? cause : new Error(String(cause));
                  report(e.message);
                }
              }}
            >
              {file.name}
            </button>
          ))}
          <p>{ventureText.attachmentsAreStoredPrivatelyPasteRelevant}</p>
        </section>
      )}
      {tab === "Research" && (
        <Research {...{ data, act, f, change, ask, busy }} />
      )}
      {tab === "Validation" && (
        <section>
          <h3>{score.decision}</h3>
          <p>
            {score.confidence} · {score.support}
            {ventureText.textDemandSignals2} {score.against}
            {ventureText.textCounterexamples}
          </p>
          <p>{ventureText.supportAndCounterexamplesReflectYourAnnota}</p>
          <div className="fg-grid">
            {Object.entries({
              advantage: ventureText.defensibleAdvantageEnterNoneToDiscard,
              experiments: ventureText.validationExperimentAndSuccessThreshold,
              observations: ventureText.customerObservationsAndWillingnessToPay,
              competitors: ventureText.competitorsPricesAndLimitations,
              scope: ventureText.selectedFeaturesAndExclusions,
              risk: ventureText.technicalRisksAndMitigation,
              cost: ventureText.estimatedCostAndAssumptions,
              alternatives: ventureText.cheaperAlternativesAndReuse,
            }).map(([key, label]) => input(key, label))}
          </div>
          <button onClick={() => ask("assessment")}>
            {ventureText.challengeAssumptions}
          </button>
          <button onClick={() => ask("improvement")}>
            {ventureText.proposeAnImprovement}
          </button>
          <p>{ventureText.reviewTheResponseInDocuments}</p>
        </section>
      )}
      {tab === "Documents" && (
        <Documents {...{ data, f, change, ask, score, busy }} />
      )}
      {tab === "Publish" && (
        <section>
          <h3>{ventureText.publicProjectPage}</h3>
          <p>{ventureText.onlyYourCurrentTitleAndTheFollowingSummary}</p>
          {input(
            ventureText.summary,
            ventureText.publicSummaryUpTo800Characters,
          )}
          <button
            disabled={
              busy ||
              !f.summary?.trim() ||
              f.summary.length > 800 ||
              draft.stage !== "project"
            }
            onClick={() => act("publish", { summary: f.summary })}
          >
            {data.publication
              ? ventureText.updatePublication
              : ventureText.publishProject}
          </button>
          {data.publication && (
            <>
              <button onClick={() => act("weekly")}>
                {ventureText.enterForgeOfTheWeek}
              </button>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Unpublish and delete votes, comments and membership requests?",
                    )
                  )
                    void act("publish", {}, "DELETE");
                }}
              >
                {ventureText.unpublish}
              </button>
            </>
          )}
          <h4>{ventureText.waitlistCollaborationRequests}</h4>
          {!data.participants.length && <p>{ventureText.noRequestsYet}</p>}
          {data.participants.map((p: any) => (
            <p key={p.member + p.kind}>
              {p.name || p.member} · {p.kind} · {p.content}
            </p>
          ))}
        </section>
      )}
      {tab === "Build" && (
        <section>
          <h3>{ventureText.developmentHandoff}</h3>
          <p>{ventureText.convertTheDraftToAProjectThenPrepareItsVer}</p>
          <button
            disabled={busy || draft.stage !== "project"}
            onClick={() => act("handoff")}
          >
            {ventureText.transferToDevelopmentStudio}
          </button>
          {data.handoff && (
            <>
              <details>
                <summary>{ventureText.projectBrief}</summary>
                <pre>{JSON.stringify(data.handoff.manifest, null, 2)}</pre>
              </details>
              <Link to={"/app/launchpad/create?project=" + project}>
                {ventureText.launchWithGenesis}
              </Link>
            </>
          )}
        </section>
      )}
      {tab === "History" && (
        <section>
          {data.developmentHistory?.length > 0 && (
            <>
              <h3>{ventureText.developmentStudio}</h3>
              {data.developmentHistory.map((v: any) => (
                <article key={v.revision}>
                  {ventureText.v}
                  {v.revision} · {v.label} · {date(v.created)}
                </article>
              ))}
            </>
          )}
          <h3>{ventureText.revisionHistory}</h3>
          {history.map((h: any) => (
            <article key={h.revision}>
              {ventureText.v}
              {h.revision} · {date(h.created)} · {h.stage}{" "}
              <button
                onClick={async () => {
                  try {
                    await flush();
                    const v = await api<any>(
                      "forge/revision?project=" +
                        project +
                        "&revision=" +
                        h.revision,
                    );
                    change(v.fields, true);
                  } catch (cause) {
                    const e =
                      cause instanceof Error ? cause : new Error(String(cause));
                    report(e.message);
                  }
                }}
              >
                {ventureText.restoreAsNewRevision}
              </button>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
