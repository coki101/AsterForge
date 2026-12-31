import { useState } from "react";
import { assessment, criteria, sectors, type Fields } from "./config";
const labels: Fields = {
  github: "GitHub",
  hn: "Hacker News",
  models: "Hugging Face",
  papers: "Crossref",
  arxiv: "arXiv · preprints",
  openalex: "OpenAlex",
  rss: "RSS",
  repository: "Inspect repositories",
  article: "Article",
  reddit: "Reddit",
  producthunt: "Product Hunt",
};
const rubric: Fields = {
  problem: "Problem",
  audience: "Target user",
  alternatives: "Existing alternatives",
  weakness: "Limitations / pricing",
  solution: "Proposed product",
  technology: "Technology",
  advantage: "Differentiation",
  cost: "Estimated cost",
  risks: "Risks",
  compatibility: "Technical compatibility",
};
const grades = ["Low", "Medium", "High"];
function facets(key: string) {
  return key === "growth"
    ? ["Rising", "Stable", "Falling"]
    : key === "sector"
      ? sectors
      : key === "reuse" || key === "web3"
        ? ["Yes", "No"]
        : grades;
}
function comparison(s: any) {
  const r = s.evidence.repo || {},
    a = s.annotation;
  const change =
    r.stars != null && s.previous?.repo?.stars != null
      ? r.stars - s.previous.repo.stars
      : null;
  return {
    sector: a.sector || "",
    ...a,
    reuse: a.reuse || "",
    growth:
      a.growth ||
      (change === null
        ? ""
        : change > 0
          ? "Rising"
          : change < 0
            ? "Falling"
            : "Stable"),
    delta: change,
  };
}
function Evidence({ s, act, onPick, picked, research, create }: any) {
  const e = s.evidence,
    a = s.annotation,
    r = e.repo;
  const [notes, set] = useState<Fields>({ ...a });
  const patch = (k: string, v: string) => set({ ...notes, [k]: v });
  const save = (state: string) =>
    act("source", { id: s.id, annotation: { ...notes, state } }, "PATCH");
  const change = comparison(s).delta;
  return (
    <article>
      <small>
        {e.sourceType} · {e.confidence} · Query overlap {e.relevance}% ·{" "}
        {a.state || "Inbox"}
      </small>
      <h4>
        <a target="_blank" rel="noopener noreferrer" href={s.url}>
          {e.title} ↗
        </a>
      </h4>
      <small>
        {e.publisher} · Published {e.publishedAt?.slice(0, 10) || "unknown"} ·
        Retrieved {s.retrieved.slice(0, 10)} · Source {s.id}
      </small>
      <p>{e.excerpt}</p>
      {r && (
        <p>
          {r.language || "Language unknown"} · {r.license} · ★ {r.stars}{" "}
          {change !== null && " (Δ " + change + ")"} · {r.forks} forks ·{" "}
          {r.openIssuesIncludingPRs} issues incl. PRs · Last push{" "}
          {r.lastPush?.slice(0, 10) || "unknown"}
        </p>
      )}
      {s.previous?.excerpt && s.previous.excerpt !== e.excerpt && (
        <details>
          <summary>Source text changed · check for conflicting claims</summary>
          <p>{s.previous.excerpt}</p>
        </details>
      )}
      <div className="fg-row">
        <button onClick={() => save("saved")}>
          {a.state === "saved" ? "Update saved item" : "Save Opportunity"}
        </button>
        <button onClick={research}>
          {r ? "Inspect with Octokit" : "Research Further"}
        </button>
        <button aria-pressed={picked} onClick={onPick}>
          Compare
        </button>
        <button onClick={create}>Create Project</button>
        <button
          onClick={() => save(a.state === "dismissed" ? "inbox" : "dismissed")}
        >
          {a.state === "dismissed" ? "Restore" : "Dismiss"}
        </button>
      </div>
      <details>
        <summary>Evidence, opportunity and estimates</summary>
        <p>
          Classify this source manually. Blank values are unknown. Estimates are
          hypotheses.
        </p>
        <div className="fg-grid">
          <label>
            Evidence type
            <select
              value={notes.signal || ""}
              onChange={(ev) => patch("signal", ev.target.value)}
            >
              <option value="">Unclassified</option>
              <option value="demand">Demand evidence</option>
              <option value="counter">Counterexample</option>
              <option value="trend">Popularity only</option>
              <option value="alternative">Competitor</option>
            </select>
          </label>
          <label>
            Claim supported by this source
            <textarea
              value={notes.claim || ""}
              onChange={(ev) => patch("claim", ev.target.value)}
            />
          </label>
          {Object.entries({ sector: "Sector", ...criteria }).map(
            ([k, label]) => (
              <label key={k}>
                {label}
                <select
                  value={notes[k] || ""}
                  onChange={(ev) => patch(k, ev.target.value)}
                >
                  <option value="">Unknown</option>
                  {facets(k).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ),
          )}
          {Object.entries(rubric).map(([k, label]) => (
            <label key={k}>
              {label}
              <textarea
                value={notes[k] || ""}
                maxLength={800}
                onChange={(ev) => patch(k, ev.target.value)}
              />
            </label>
          ))}
        </div>
        <button onClick={() => save("saved")}>
          Save annotations to project
        </button>
      </details>
      <details>
        <summary>
          {r
            ? "Repository, README and dependencies"
            : "Provenance and source metadata"}
        </summary>
        <pre>{JSON.stringify(e, null, 2)}</pre>
      </details>
    </article>
  );
}
export default function Research({ data, act, f, change, ask, busy }: any) {
  const [query, set] = useState<string>(f.idea || ""),
    [choices, select] = useState<string[]>(
      /^https:\/\/github\.com\//i.test(f.idea?.trim() || "")
        ? ["repository"]
        : !data.guest && data.draft.mode === "improve" && /^https:/.test(f.idea)
          ? ["article"]
          : data.guest && data.draft.mode === "open-source"
            ? ["github"]
            : ["github", "hn", "papers"],
    );
  const [filters, filter] = useState<Fields>({}),
    [target, chooseTarget] = useState(""),
    [ids, pick] = useState<string[]>([]),
    [refresh, force] = useState(false),
    [warning, warn] = useState("");
  const selected = data.sources.filter((s: any) => ids.includes(s.id));
  const saved = data.sources.filter((s: any) => s.annotation.state === "saved");
  const results = data.sources.filter((s: any) => {
    const a = comparison(s);
    return (
      (filters.state === "dismissed" || a.state !== "dismissed") &&
      Object.entries(filters).every(
        ([k, v]) =>
          !v ||
          (k === "since" ? (s.evidence.publishedAt || "") >= v : a[k] === v),
      )
    );
  });
  const toggle = (a: string[], k: string) =>
    a.includes(k) ? a.filter((t) => t !== k) : [...a, k];
  const launch = (text: string, providers: string[]) => {
    warn("");
    const requests = providers.flatMap((provider) =>
      (provider === "repository" ? text.split(/[,\s]+/) : [text])
        .map((query) => ({ provider, query: query.trim() }))
        .filter((t) => t.query),
    );
    if (
      !requests.length ||
      requests.length > 10 ||
      requests.some((t) => t.query.length > 500)
    )
      return warn(
        "Choose 1–10 searches and limit each query to 500 characters.",
      );
    if (
      requests.some(
        (r) =>
          r.provider === "article" &&
          !data.optional.article.some((host: string) =>
            r.query.startsWith("https://" + host + "/"),
          ),
      )
    )
      return warn(
        "Direct article import is restricted to approved sites. Add the public URL and permitted text below.",
      );
    void act("search", { requests, refresh });
  };
  return (
    <>
      <section>
        <h3>Research desk</h3>
        <p>
          Only send public search terms to the selected providers. Do not enter
          credentials, private URLs or customer data. External material is
          untrusted.
        </p>
        <textarea
          aria-label="Public research query"
          value={query}
          onChange={(e) => set(e.target.value)}
          placeholder="Keywords or one GitHub repository per line"
        />
        <div className="fg-row">
          {Object.entries(labels)
            .filter(
              ([k]) =>
                !data.guest ||
                !["article", "rss", "reddit", "producthunt"].includes(k),
            )
            .map(([k, v]) => (
              <button
                key={k}
                disabled={
                  (k === "producthunt" || k === "reddit") && !data.optional[k]
                }
                aria-pressed={choices.includes(k)}
                onClick={() => select(toggle(choices, k))}
              >
                {v}
              </button>
            ))}
        </div>
        <p>
          GitHub accepts keywords. Inspect repositories accepts owner/name pairs
          or GitHub links. Reddit and Product Hunt require operator credentials.
        </p>
        {!data.guest && (
          <>
            {" "}
            <label className="fg-row">
              <input
                type="checkbox"
                checked={refresh}
                onChange={(e) => force(e.target.checked)}
              />{" "}
              Refresh cached results
            </label>
          </>
        )}{" "}
        <button
          className="primary"
          disabled={busy || !query.trim()}
          onClick={() => launch(query, choices)}
        >
          Start research
        </button>
        <button
          onClick={() =>
            set(
              [f.sector, f.problem || f.idea, f.audience]
                .filter(Boolean)
                .join(" ")
                .slice(0, 160),
            )
          }
        >
          Generate query
        </button>
        <button
          onClick={() =>
            set(
              (f.problem || f.idea || "").slice(0, 140) +
                " alternatives pricing",
            )
          }
        >
          Find alternatives
        </button>
        {warning && <p role="alert">{warning}</p>}
        <details>
          <summary>Add a commercial page, documentation or article</summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              if (
                await act("reference", Object.fromEntries(new FormData(form)))
              )
                form.reset();
            }}
          >
            <input
              type="url"
              required
              name="url"
              placeholder="https://…"
              pattern="https://.*"
            />
            <input required name="title" placeholder="Title" maxLength={120} />
            <label>
              Published
              <input type="date" name="date" />
            </label>
            <textarea
              name="text"
              required
              maxLength={2500}
              placeholder="Permitted excerpt, pricing or documentation"
            />
            <button>Add reference</button>
          </form>
        </details>
        {!data.guest && (
          <>
            {" "}
            <details
              open={data.searches.some((s: any) =>
                ["running", "queued"].includes(s.status),
              )}
            >
              <summary>Research queue ({data.searches.length})</summary>
              {data.searches.map((s: any) => (
                <p key={s.id}>
                  {s.provider} · {s.query} · {s.status} {s.error}{" "}
                  {s.status !== "completed" && (
                    <button
                      onClick={() =>
                        act("control", {
                          id: s.id,
                          cancel: ["running", "queued"].includes(s.status),
                        })
                      }
                    >
                      {["running", "queued"].includes(s.status)
                        ? "Cancel"
                        : "Resume"}
                    </button>
                  )}
                </p>
              ))}
            </details>
          </>
        )}{" "}
      </section>
      <section>
        <h3>
          Sources · {results.length} results · {saved.length} saved
        </h3>
        <details>
          <summary>Filters</summary>
          <div className="fg-grid">
            <label>
              Published since
              <input
                type="date"
                onChange={(e) => filter({ ...filters, since: e.target.value })}
              />
            </label>
            {Object.entries({
              state: "Status",
              sector: "Sector",
              ...criteria,
            }).map(([k, v]) => (
              <label key={k}>
                {v}
                <select
                  onChange={(e) => filter({ ...filters, [k]: e.target.value })}
                >
                  <option value="">All</option>
                  {(k === "state" ? ["saved", "dismissed"] : facets(k)).map(
                    (x) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
              </label>
            ))}
          </div>
          <small>
            Filters use saved assessments. GitHub growth compares consecutive
            star counts. Reuse requires a manual license assessment.
          </small>
        </details>
        {!data.guest && (
          <>
            {" "}
            <button disabled={!saved.length} onClick={() => ask("opportunity")}>
              Analyze saved evidence
            </button>
            <button disabled={!saved.length} onClick={() => ask("integration")}>
              Generate integration proposal
            </button>
            <p>
              Generated drafts appear in Documents. A source must be saved
              before it is included.
            </p>
          </>
        )}{" "}
        {selected.length > 0 && (
          <div className="fg-table">
            {!data.guest && (
              <>
                {" "}
                <label>
                  Add selected sources to another workspace
                  <select
                    value={target}
                    onChange={(e) => chooseTarget(e.target.value)}
                  >
                    <option value="">Select a project</option>
                    {data.destinations.map((p: any) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  disabled={busy || !target || ids.length > 20}
                  onClick={() => act("copy", { target, ids })}
                >
                  Add to project · up to 20
                </button>
              </>
            )}{" "}
            <table>
              <thead>
                <tr>
                  <th>Criteria</th>
                  {selected.map((s: any) => (
                    <th key={s.id}>{s.evidence.title}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries({
                  license: "License",
                  lastPush: "Maintenance",
                  release: "Latest release",
                  stars: "Stars",
                  language: "Language",
                  documentation: "Documentation",
                  complexity: "Complexity",
                  ...rubric,
                  ...criteria,
                }).map(([k, v]) => (
                  <tr key={k}>
                    <th>{v}</th>
                    {selected.map((s: any) => (
                      <td key={s.id}>
                        {String(
                          comparison(s)[k] || s.evidence.repo?.[k] || "Unknown",
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              {assessment(
                f,
                selected.map((s: any) => ({
                  ...s,
                  annotation: { ...s.annotation, state: "saved" },
                })),
              ).conflicts.join(" · ") ||
                "No differing ranges found among inspected dependencies. Compatibility is not guaranteed."}
            </p>
            <button
              onClick={() =>
                change({
                  technology: selected
                    .map((s: any) => s.evidence.title + " " + s.url)
                    .join("\n")
                    .slice(0, 4000),
                })
              }
            >
              Use selection as technology list
            </button>
          </div>
        )}
        {!results.length && (
          <p>
            Run a search above or add an authorized source. Empty results do not
            prove absence of demand.
          </p>
        )}
        {results.map((s: any) => (
          <Evidence
            key={s.id}
            s={s}
            act={act}
            picked={ids.includes(s.id)}
            onPick={() => pick(toggle(ids, s.id))}
            research={() => {
              if (s.evidence.repo) launch(s.evidence.title, ["repository"]);
              else
                launch(s.evidence.title.slice(0, 110) + " alternatives", [
                  "github",
                  "hn",
                  "papers",
                ]);
            }}
            create={() =>
              act("start", {
                mode: "create",
                source: s.id,
                fields: {
                  idea: s.evidence.title,
                  sector: s.annotation.sector || f.sector || "",
                  problem: s.annotation.problem || "",
                  audience: s.annotation.audience || "",
                  solution: s.annotation.solution || "",
                },
              })
            }
          />
        ))}
      </section>
    </>
  );
}
