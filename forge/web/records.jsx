import React, { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { api, watch } from "./remote";
import { catalog, href, go, options, date, Wizard } from "./library";
import { tools, missions } from "./catalog";
export const request = (path, b = {}) => api("/command/" + path, b);
export { Results, Report, Find, Instances };
function Report({ id, bridge }) {
  const host = useRef();
  useEffect(() => {
    const el = host.current;
    watch(el, id, bridge.prior).catch((e) => (el.textContent = e.message));
  }, [id]);
  return (
    <section className="card">
      <a href={href("history")}>← All missions</a>
      <div ref={host} />
    </section>
  );
}
function Pager({ page, P, rows }) {
  return (
    (page > 0 || rows.length > 24) && (
      <div className="row">
        <button disabled={!page} onClick={() => P(page - 1)}>
          Previous
        </button>
        Page {page + 1}
        <button disabled={rows.length <= 24} onClick={() => P(page + 1)}>
          Next
        </button>
      </div>
    )
  );
}
function Results({
  endpoint,
  params,
  tick,
  children,
  empty = "No matches yet.",
}) {
  const [rows, R] = useState(null),
    [page, P] = useState(0),
    [err, E] = useState(""),
    [retry, X] = useState(0);
  const query = JSON.stringify(params);
  useEffect(() => {
    P(0);
    R(null);
  }, [query]);
  useEffect(() => {
    let live = true;
    E("");
    const timer = setTimeout(
      () =>
        request(endpoint, { ...params, page })
          .then((r) => live && R(r))
          .catch((e) => live && E(e.message)),
      endpoint === "search" ? 220 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, page, tick, retry, endpoint]);
  return err ? (
    <p role="alert">
      {err} <button onClick={() => X(retry + 1)}>Retry</button>
    </p>
  ) : rows ? (
    <>
      {rows.length ? children(rows.slice(0, 24)) : <p>{empty}</p>}
      <Pager {...{ page, P, rows }} />
    </>
  ) : (
    <div className="skeleton" />
  );
}
function Find({ part, id, tick }) {
  const [q, Q] = useState(""),
    [kind, K] = useState(
      { missions: "Active", history: "Missions", knowledge: "Sources" }[part] ||
        "All",
    );
  const templates = [
    ...catalog.map(([name], i) => [name, i]),
    ...missions.map(([name, i], task) => [name, i, task]),
  ].filter(([name]) => name.toLowerCase().includes(q.toLowerCase()));
  return (
    <section className="card">
      {part === "knowledge" && (
        <p>
          Open a completed report to inspect its sources. Document uploads are
          in development.
        </p>
      )}
      <div className="row">
        <input
          type="search"
          autoFocus={part === "search"}
          aria-label="Search workspace"
          placeholder="Search private records"
          maxLength={120}
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
        <select
          aria-label="Result type"
          value={kind}
          onChange={(e) => K(e.target.value)}
        >
          {options(
            id
              ? ["Missions", "Active", "Reports", "Sources"]
              : [
                  "All",
                  "Agents",
                  "Missions",
                  "Active",
                  "Reports",
                  "Sources",
                  "Templates",
                ],
          )}
        </select>
      </div>
      {["All", "Templates"].includes(kind) && (
        <div className="row">
          {templates.map(([name, i, task], n) =>
            task !== undefined ? (
              <button
                key={n}
                onClick={() =>
                  document.querySelector('[data-task="' + task + '"]').click()
                }
              >
                {name}
              </button>
            ) : (
              <a key={n} className="btn" href={href("library/" + i)}>
                {name}
              </a>
            ),
          )}
          {!templates.length && "No matching templates"}
        </div>
      )}
      {kind !== "Templates" && (
        <Results
          endpoint="search"
          params={{ q, kind: kind === "All" ? "" : kind, agent: id }}
          tick={tick}
          empty="No matching private records."
        >
          {(list) =>
            list.map((r) => (
              <a
                className="result"
                key={r.kind + r.id}
                href={href(
                  (r.kind === "Agents" ? "agents/" : "history/") + r.id,
                )}
              >
                <small>{r.kind}</small>
                <strong>{r.title}</strong>
                <span>{r.detail}</span>
                <small>{date(r.created)}</small>
                <ChevronRight />
              </a>
            ))
          }
        </Results>
      )}
    </section>
  );
}
function download(config) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(config, null, 2)], { type: "application/json" }),
  );
  a.download = "agent.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function Instances({ id, save, act, bridge, tick, busy, edit }) {
  return (
    <Results
      endpoint="agents"
      params={{ agent: id }}
      tick={tick}
      empty={
        id ? "Agent unavailable." : "Your intelligence network starts here."
      }
    >
      {(rows) =>
        rows.map(
          ({ config: c, version, created, completed, last, due, paused }) => {
            const d = { ...c, version },
              ref = { agent: c.id, version };
            if (edit)
              return <Wizard key={c.id} initial={d} {...{ save, busy }} />;
            return (
              <section className="card" key={c.id}>
                <div className="between">
                  <small>
                    {c.role} · v{version} ·{" "}
                    {c.draft ? "Draft" : c.archived ? "Archived" : "Configured"}
                  </small>
                  <a href={href("history-agent/" + c.id)}>History ↗</a>
                </div>
                <h2>{c.name}</h2>
                <p>{c.goal}</p>
                <p>
                  {c.access.map((k) => tools[k][0]).join(", ") || "No tools"} ·{" "}
                  {c.target || "No target"}
                </p>
                <small>
                  Created {date(created)} · Last run {date(last)} · {completed}{" "}
                  completed ·{" "}
                  {due
                    ? paused
                      ? "Paused"
                      : "Scheduled " + date(due)
                    : "No automation"}
                </small>
                <div className="row">
                  <button
                    disabled={busy || c.archived}
                    className="primary"
                    onClick={() =>
                      act(async () => {
                        if (
                          confirm("Run a read-only check on " + c.target + "?")
                        ) {
                          const key = crypto.randomUUID();
                          const submit = () => api("/runs", { ...ref, key });
                          const run = await submit().catch((error) => {
                            if (
                              error instanceof TypeError ||
                              error.name === "TimeoutError"
                            )
                              return submit();
                            throw error;
                          });
                          go("history/" + run.id);
                        }
                      })
                    }
                  >
                    Run
                  </button>
                  <a className="btn" href={href("edit/" + c.id)}>
                    {c.draft ? "Resume draft" : "Edit / Rename"}
                  </a>
                  <button onClick={() => bridge.edit(d)}>Open Studio</button>
                  <button
                    onClick={() =>
                      save({
                        ...c,
                        name: c.name.slice(0, 62) + " copy",
                        id: crypto.randomUUID(),
                        archived: true,
                      })
                    }
                  >
                    Duplicate
                  </button>
                  {!c.draft && (
                    <button
                      onClick={() => {
                        if (
                          c.archived ||
                          confirm("Archive agent and pause its schedule?")
                        )
                          save({ ...d, archived: !c.archived });
                      }}
                    >
                      {c.archived ? "Restore" : "Archive"}
                    </button>
                  )}
                  <button onClick={() => download(d)}>Export</button>
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Delete this instance and its schedule? Private versions and mission history are retained.",
                        )
                      )
                        act(async () => {
                          await request("delete", ref);
                          await bridge.sync();
                          go("agents");
                        });
                    }}
                  >
                    Delete
                  </button>
                  {!id && <a href={href("agents/" + c.id)}>Versions ↗</a>}
                </div>
                {id && (
                  <>
                    <h3>Version history</h3>
                    <Results endpoint="versions" params={ref} tick={tick}>
                      {(vs) =>
                        vs.map((v) => (
                          <div key={v.version} className="row">
                            <span>
                              v{v.version} · {v.config.name} · {date(v.created)}
                            </span>
                            <button onClick={() => download(v.config)}>
                              Export version
                            </button>
                            <button
                              onClick={() => {
                                if (
                                  confirm(
                                    "Restore this configuration as a new version?",
                                  )
                                )
                                  save({ ...v.config, version });
                              }}
                            >
                              Restore version
                            </button>
                          </div>
                        ))
                      }
                    </Results>
                  </>
                )}
              </section>
            );
          },
        )
      }
    </Results>
  );
}
