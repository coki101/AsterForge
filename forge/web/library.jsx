import React, { useEffect, useRef, useState } from "react";
import { Grid2X2, List, ArrowUpRight } from "lucide-react";
import { repository } from "./config.ts";
import { parseDraft } from "../contract.ts";
import { api } from "./remote";
export const catalog = [
  [
    "Researcher",
    "GitHub",
    "Compare repository documentation with public activity.",
    "README review · branch metadata · recent commits · source links",
    "octocat/Hello-World",
    "Read a public repository",
  ],
  [
    "Developer",
    "GitHub",
    "Inspect a change before merging.",
    "Patch review · conflict markers · whitespace checks · diff download",
    "coki101/AsterForge/commit/4cdf30c67aa16448113ba43b54cb988192aa2dd1",
    "Read a public commit or pull request",
  ],
  [
    "Solana Analyst",
    "Solana RPC",
    "Inspect a public account at a finalized Mainnet slot.",
    "Account snapshot · token supply · authorities · recent signatures",
    "So11111111111111111111111111111111111111112",
    "Read a public Mainnet address",
  ],
  [
    "Sentinel",
    "Planned",
    "Assess software risks before release.",
    "Code auditing · vulnerability review · risk detection",
  ],
  [
    "Strategist",
    "Planned",
    "Break down complex goals into structured plans.",
    "Analysis · decomposition · planning",
  ],
  [
    "Orchestrator",
    "Planned",
    "Coordinate specialized agents across missions.",
    "Delegation · coordination · chained missions",
  ],
];
export const href = (p) => "#command/" + p;
export const go = (p) => (location.hash = href(p));
export const date = (t) => (t ? new Date(t).toLocaleString() : "Never");
export const options = (items) =>
  items.map((x) => <option key={x}>{x}</option>);
export function Art({ i }) {
  const ref = useRef();
  useEffect(() => {
    const node = ref.current;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      import("./models")
        .then((m) => {
          if (node.isConnected)
            m.renderModels(
              [node],
              Math.min(
                800,
                Math.ceil(node.clientHeight * devicePixelRatio * 1.6),
              ),
            );
        })
        .catch(() => {});
    });
    io.observe(node);
    return () => {
      io.disconnect();
      node.replaceChildren();
    };
  }, [i]);
  return (
    <div aria-hidden className={"art hue" + i}>
      <div data-model={i} ref={ref} />
    </div>
  );
}
export function Library({ id, model }) {
  const [q, Q] = useState(""),
    [role, R] = useState("Specialty"),
    [tool, T] = useState("Tools"),
    [availability, A] = useState("Availability"),
    [sort, S] = useState("Default order"),
    [list, L] = useState(false);
  const detail = id !== undefined;
  const cards = catalog
    .map(([name, toolName, desc, caps, target, permission], i) => ({
      name,
      toolName,
      desc,
      caps,
      target,
      permission,
      i,
    }))
    .filter((c) =>
      detail
        ? String(c.i) === id
        : (!q || JSON.stringify(c).toLowerCase().includes(q.toLowerCase())) &&
          (role === "Specialty" || role === c.name) &&
          (tool === "Tools" || tool === c.toolName) &&
          (availability === "Availability" ||
            (availability === "Available") === !!c.target),
    )
    .sort((a, b) =>
      sort === "Default order"
        ? 0
        : a.name.localeCompare(b.name) * (sort === "A–Z" ? 1 : -1),
    );
  return (
    <>
      {detail ? (
        <a href={href("library")}>← Back to Library</a>
      ) : (
        <div className="row filters">
          <input
            placeholder="Find a specialty"
            aria-label="Library search"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          {[
            [R, ["Specialty", ...catalog.map((c) => c[0])]],
            [A, ["Availability", "Available", "Coming soon"]],
            [T, ["Tools", "GitHub", "Solana RPC", "Planned"]],
            [S, ["Default order", "A–Z", "Z–A"]],
          ].map(([fn, arr]) => (
            <select
              aria-label={arr[0]}
              key={arr[0]}
              onChange={(e) => fn(e.target.value)}
            >
              {options(arr)}
            </select>
          ))}
          <button
            aria-label="Grid"
            aria-pressed={!list}
            onClick={() => L(false)}
          >
            <Grid2X2 />
          </button>
          <button aria-label="List" aria-pressed={list} onClick={() => L(true)}>
            <List />
          </button>
        </div>
      )}
      <div className={detail || list ? "stack" : "cards"}>
        {!cards.length && "No matching specialties."}
        {cards.map(({ name, i, toolName, desc, caps, target, permission }) => (
          <section
            key={name}
            className={"card spec " + (detail || list ? "horizontal" : "")}
          >
            <Art i={i} />
            <div className="bio">
              <small>
                {target ? "Available" : "Coming soon"} · {toolName}
              </small>
              <h2>{name}</h2>
              <p>{desc}</p>
              <p>
                {target ? "" : "Planned · "}
                {caps}
              </p>
              <strong>{permission || "Engine in development"}</strong>
              {detail && (
                <>
                  <p>Specialty template · no private instance yet</p>
                  {target ? (
                    <>
                      <p>
                        Signed-in account required. Read-only checks use public
                        data. No writes, transactions or arbitrary code. Maximum
                        30 seconds per check, 600 KB per source and ten new
                        manual runs per minute.
                      </p>
                      <p>
                        Optional analysis ·{" "}
                        {model
                          ? "SmolLM2 on server"
                          : "Server model unavailable"}{" "}
                        · OpenHands via local assistant. Generated text can be
                        inaccurate.
                      </p>
                      <p>
                        Example · {desc} Use {target}
                      </p>
                    </>
                  ) : (
                    <p>No runtime, permissions or execution quota available.</p>
                  )}
                  <a
                    href={
                      repository.replace("/tree/", "/blob/") +
                      "/forge/ENTREGA.md"
                    }
                  >
                    View Documentation <ArrowUpRight />
                  </a>
                </>
              )}
              <div className="row">
                {!detail && (
                  <a className="btn" href={href("library/" + i)}>
                    View Details
                  </a>
                )}
                {target && (
                  <a className="btn primary" href={href("create/" + i)}>
                    Create Agent
                  </a>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
const steps = [
  "Select specialty",
  "Name your agent",
  "Define the objective",
  "Select tools",
  "Review permissions",
  "Set limits",
  "Review configuration",
  "Save agent",
];
const fresh = (i) => ({
  id: crypto.randomUUID(),
  role: catalog[i][0],
  name: catalog[i][0],
  goal: catalog[i][2],
  target: "",
  access: [],
  tone: "Concise",
  memory: "",
  cap: 0,
  minutes: 1,
  format: "Report",
  archived: false,
  activity: false,
});
export function Wizard({ initial, index, save, busy }) {
  const [d, D] = useState(() => initial || fresh(index)),
    [step, S] = useState(initial ? 1 : 0),
    [err, E] = useState(""),
    [allow, A] = useState(false),
    [checking, C] = useState(false);
  const i = catalog.findIndex((x) => x[0] === d.role),
    [, tool, , , example, permission] = catalog[i],
    key = i === 2 ? 5 : 2;
  const update = (o) => D({ ...d, ...o }),
    field = (k) => ({
      value: d[k],
      onChange: (e) => update({ [k]: e.target.value }),
    });
  async function next() {
    E("");
    C(true);
    try {
      if (
        step === 1 &&
        (!d.name.trim() ||
          /password\s*[:=]|token\s*[:=]|secret\s*[:=]/i.test(d.name))
      )
        throw Error("Enter a name.");
      if (step === 2)
        parseDraft({ role: d.role, goal: d.goal, format: d.format });
      if (step === 3) await api("/command/validate", d);
      if (step === 4 && !allow)
        throw Error("Confirm the read permission first.");
      if (
        step === 5 &&
        (!Number.isInteger(d.minutes) ||
          d.minutes < 1 ||
          d.minutes > 120 ||
          !Number.isFinite(d.cap) ||
          d.cap < 0 ||
          d.cap > 1000)
      )
        throw Error("Check time and budget limits.");
      if (step === 7) await save({ ...d, archived: false, draft: false });
      else S(step + 1);
    } catch (e) {
      E(e.message);
    } finally {
      C(false);
    }
  }
  return (
    <div className="card wizard">
      <small>
        Step {step + 1} / 8 · {d.role}
      </small>
      <progress max="8" value={step + 1} />
      <h2>{steps[step]}</h2>
      {step === 0 &&
        catalog.slice(0, 3).map(([name], j) => (
          <button
            key={name}
            aria-pressed={i === j}
            onClick={() => {
              D(fresh(j));
              A(false);
            }}
          >
            {name}
          </button>
        ))}
      {step === 1 && (
        <label>
          Agent name
          <input maxLength={70} {...field("name")} />
        </label>
      )}
      {step === 2 && (
        <>
          <label>
            Mission objective
            <textarea maxLength={1500} {...field("goal")} />
          </label>
          <p>
            Sets the brief for optional analysis. Automated checks follow the
            specialty’s fixed rules.
          </p>
        </>
      )}
      {step === 3 && (
        <>
          <label>
            <input
              type="checkbox"
              checked={d.access.includes(key)}
              onChange={(e) => {
                A(false);
                update({ access: e.target.checked ? [key] : [] });
              }}
            />{" "}
            {tool} · {permission}
          </label>
          <label>
            Public target
            <input placeholder={example} maxLength={250} {...field("target")} />
          </label>
          {i === 2 && (
            <label>
              <input
                type="checkbox"
                checked={d.activity}
                onChange={(e) => update({ activity: e.target.checked })}
              />{" "}
              Include ten recent signatures
            </label>
          )}
          <p>Use public data only. Never enter secrets.</p>
        </>
      )}
      {step === 4 && (
        <label>
          <input
            type="checkbox"
            checked={allow}
            onChange={(e) => A(e.target.checked)}
          />{" "}
          Allow read-only requests to {tool} for {d.target}. No remote writes.
        </label>
      )}
      {step === 5 && (
        <>
          {["minutes", "cap"].map((k, j) => (
            <label key={k}>
              {j ? "Budget ceiling in USD" : "Time ceiling in minutes"}
              <input
                type="number"
                min={j ? 0 : 1}
                max={j ? 1000 : 120}
                value={Number.isNaN(d[k]) ? "" : d[k]}
                onChange={(e) => update({ [k]: e.target.valueAsNumber })}
              />
            </label>
          ))}
          <p>
            Policy ceilings for this configuration. Evidence checks have a
            tighter fixed limit of 30 seconds and use no paid calls.
          </p>
        </>
      )}
      {step >= 6 && (
        <>
          <h3>{d.name}</h3>
          <p>{d.goal}</p>
          <p>
            {tool} · {d.target} · Read only{" "}
            {d.activity ? "with signatures" : ""}
          </p>
          <p>
            {d.minutes} min · ${d.cap} maximum · {d.format}
          </p>
          <p>Saving creates a private version and pauses existing schedules.</p>
        </>
      )}
      <p role="alert">{err}</p>
      <div className="row">
        {step > Number(!!initial) && (
          <button
            onClick={() => {
              S(step - 1);
              A(false);
              E("");
            }}
          >
            Back
          </button>
        )}
        <button disabled={busy || checking} className="primary" onClick={next}>
          {step === 7 ? "Save agent" : "Continue"}
        </button>
        {step < 7 && (
          <button
            disabled={busy || !d.name.trim() || !d.goal.trim()}
            onClick={() => save({ ...d, archived: true, draft: true })}
          >
            Save draft
          </button>
        )}
      </div>
    </div>
  );
}
