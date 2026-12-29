import { useState } from "react";
import { zipSync, strToU8 } from "fflate";
import { brief, sections, policy } from "./config";
const docs = {
  assessment: "Market validation",
  opportunity: "Opportunity",
  improvement: "Original product",
  business: "Business model",
  architecture: "Technical architecture",
  branding: "Brand identity",
  documentation: "Product specification",
  roadmap: "Roadmap",
  integration: "Integration plan",
};
export default function Documents({ data, f, change, ask, score, busy }: any) {
  const [kind, pick] = useState<keyof typeof docs>("assessment");
  const sources = data.sources.filter(
    (s: any) => s.annotation.state === "saved",
  );
  const replies = data.messages.filter((m: any) => m.role === "assistant");
  const [milestone, set] = useState("");
  const tasks = (f.milestones || "").split("\n").filter(Boolean);
  function exportZip() {
    const report = [
      "# " + (f.name || f.idea),
      "## Creator brief",
      ...Object.entries(brief).map(([k, v]) => v + " — " + (f[k] || "Unknown")),
      "## Assessment",
      score.decision,
      score.confidence,
      "## Evidence",
      ...sources.map(
        (s: any) =>
          "- [" +
          s.id.slice(0, 8) +
          "] " +
          s.evidence.title +
          " · " +
          s.url +
          " · retrieved " +
          s.retrieved +
          " · " +
          (s.annotation.claim || "No verified claim recorded"),
      ),
      "## Drafts · verify before publication",
      ...Object.entries(docs).map(
        ([k, v]) => "### " + v + "\n" + (f[k] || "Not drafted"),
      ),
      "## Milestones",
      ...tasks,
    ].join("\n\n");
    const bytes = zipSync({
      "REPORT.md": strToU8(report),
      "brief.json": strToU8(
        JSON.stringify({ fields: f, score, policy: policy.version }, null, 2),
      ),
      "sources.json": strToU8(JSON.stringify(sources, null, 2)),
      ...(data.handoff
        ? {
            "studio.json": strToU8(
              JSON.stringify(data.handoff.manifest, null, 2),
            ),
          }
        : {}),
    });
    const url = URL.createObjectURL(
      new Blob([new Uint8Array(bytes)], { type: "application/zip" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "forge-" + data.draft.project + ".zip";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  return (
    <>
      <section>
        <h3>Project documents</h3>
        <button className="primary" onClick={exportZip}>
          Export Markdown + JSON · ZIP
        </button>{" "}
        <button onClick={() => window.print()}>Print / Save PDF</button>
        <nav>
          {Object.entries(docs).map(([k, v]) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => pick(k as keyof typeof docs)}
            >
              {v}
            </button>
          ))}
        </nav>
        <p>{sections[kind]}</p>
        <label>
          Technology list
          <textarea
            value={f.technology || ""}
            onChange={(e) => change({ technology: e.target.value })}
            maxLength={4000}
          />
        </label>
        <button disabled={busy} onClick={() => ask(kind)}>
          Draft with PROMETHEUS
        </button>
        <label>
          {docs[kind]} · editable working draft
          <textarea
            rows={10}
            value={f[kind] || ""}
            onChange={(e) => change({ [kind]: e.target.value })}
            maxLength={4000}
          />
        </label>
        <h4>Generated suggestions · unverified</h4>
        {replies.length === 0 && (
          <p>No suggestions yet. Pick a document and request a draft.</p>
        )}
        {replies.slice(0, 6).map((m: any) => (
          <article key={m.id}>
            <p>{m.content}</p>
            <button
              onClick={() =>
                change({
                  [kind]: [f[kind], m.content]
                    .filter(Boolean)
                    .join("\n")
                    .slice(0, 4000),
                })
              }
            >
              Append to {docs[kind]}
            </button>
          </article>
        ))}
      </section>
      <section>
        <h3>Roadmap milestones</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!milestone.trim()) return;
            change({
              milestones: [...tasks, "[ ] " + milestone.trim()].join("\n"),
            });
            set("");
          }}
        >
          <input
            placeholder="Outcome, owner and target date"
            value={milestone}
            onChange={(e) => set(e.target.value)}
            maxLength={160}
          />
          <button>Add milestone</button>
        </form>
        {tasks.map((v: string, i: number) => (
          <p key={i}>
            <button
              onClick={() =>
                change({
                  milestones: tasks
                    .map((t: string, n: number) =>
                      n === i
                        ? (t.startsWith("[x]") ? "[ ] " : "[x] ") + t.slice(4)
                        : t,
                    )
                    .join("\n"),
                })
              }
            >
              {v}
            </button>
            <button
              onClick={() =>
                change({
                  milestones: tasks
                    .filter((_: string, n: number) => n !== i)
                    .join("\n"),
                })
              }
            >
              Remove
            </button>
          </p>
        ))}
      </section>
      <section>
        <h3>Research report</h3>
        <p>
          {score.decision} · {score.confidence}
        </p>
        <p>
          Source metadata describes the linked material. Classifications and
          claims are creator assessments. Check each link before relying on it.
        </p>
        {sources.map((s: any) => (
          <article key={s.id}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.evidence.title} ↗
            </a>
            <p>
              {s.annotation.signal || "Unclassified"} ·{" "}
              {s.annotation.claim || "No supporting claim recorded"}
            </p>
            <small>
              {s.id} · {s.retrieved}
            </small>
          </article>
        ))}
      </section>
    </>
  );
}
