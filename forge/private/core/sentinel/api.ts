import { randomUUID } from "node:crypto";
import { reports } from "./reports.ts";
import { address } from "../auth.ts";
import { risk, policy, outcomes } from "./risk.ts";
import { depth, marketQuality } from "./market.ts";
import { launchHistory, launches } from "./launch.ts";
import { wallet, graph, activity } from "./activity.ts";
import { owners,checks } from "./owners.ts";
import type { Pool } from "pg";
import { fail, env } from "../db.ts";
import { supplement, collect, resolve, ttl } from "./sources.ts";
const pending = new Map<string, Promise<any>>();
export async function analyze(
  db: Pool,
  input: string,
  refresh = false,
  progress: Function = () => {},
) {
  const key = await resolve(input);
  if (pending.has(key)) return pending.get(key);
  const prior = (
    await db.query(
      "select id,data from aster.sentinel_reports where mint=$1 order by observed desc limit 1",
      [key],
    )
  ).rows[0];
  if (
    prior?.data?.assessment?.methodologyVersion === "1.2" &&
    Date.parse(prior.data.assessment.expiresAt) > Date.now() &&
    Date.now() - Date.parse(prior.data.observedAt) <
      (refresh ? 10000 : ttl("MARKET", 30))
  )
    return { ...prior.data, id: prior.id };

  if (pending.has(key)) return pending.get(key);
  if (pending.size >= (Number(env.SENTINEL_MAX_CONCURRENT_ANALYSES) || 2))
    fail(429, "Analysis slots busy. Retry shortly.");
  const work = (async () => {
    const report: any = await collect(key, progress);
    const history = activity(report.mint).catch(() => null);
    await Promise.all([supplement(report), owners(report, refresh)]);
    report.authorities = checks(report);
    progress(
      "Holder sample",
      report.distribution?.reconciled
        ? "AVAILABLE"
        : report.holders
          ? "PARTIAL"
          : "UNAVAILABLE",
    );
    await graph(report, await history);
    progress(
      "Transaction sample",
      report.activity?.transactions.length ? "PARTIAL" : "UNAVAILABLE",
    );
    await launchHistory(db, report);
    progress(
      "Launch evidence",
      report.creator.initialization ? "PARTIAL" : "UNAVAILABLE",
    );
    await marketQuality(report, prior?.data);
    progress("Market quality", report.market.pair ? "PARTIAL" : "UNAVAILABLE");
    risk(report);
    progress("Risk rules", report.score.classification);
    const { mint, observedAt } = report;
    const id = randomUUID();
    report.assessment.reportId = id;
    await db.query(
      "with saved as (insert into aster.sentinel_reports(id,mint,observed,data) values($1,$2,$3,$4)) delete from aster.sentinel_reports where id in (select id from aster.sentinel_reports order by observed desc offset 1499 limit 30)",
      [id, mint, observedAt, report],
    );
    return { ...report, id };
  })().finally(() => pending.delete(key));
  pending.set(key, work);
  return work;
}
export async function security(
  db: Pool,
  path: string,
  q: URLSearchParams,
  b: any,
  method: string,
  res: any,
) {
  const [, area, key, part] = path.split("/");
  if (["tokens", "wallets", "developers"].includes(area) && part === "ledger") {
    const { page } = await import("./ledger.ts");
    return page(key, q.get("before"), q.has("fast"));
  }
  if (area === "tokens" && part === "bundle")
    return (await import("./ledger.ts")).bundleEvidence(key, q.get("id") || "");
  if (area === "tokens" && part === "locks")
    return (await import("./locks.ts")).inspectPool(
      key,
      q.get("pool") || "",
      Number(q.get("offset") || 0),
    );
  const input = String(b.input || key || q.get("input") || "").slice(0, 512);
  if (
    ["reports", "trending", "recent"].includes(area) ||
    (area === "tokens" && part === "history")
  )
    return reports(db, area, key, part, q);
  if (area === "compare") {
    const ids = [...new Set(b.mints ?? q.getAll("mint"))];
    if (!ids.length || ids.length > 5) fail(400, "Use one to five mints");
    const rows = [];
    for (const m of ids) {
      const mint = address.parse(m);
      try {
        const r = await analyze(db, mint, method === "POST");
        rows.push({
          mint,
          id: r.id,
          market: r.market,
          assessment: r.assessment,
          uniqueBuyers: r.volume?.uniqueBuyers,
          developer: r.creator?.curveCreator,
          volumeToCap: r.volume?.volumeToCap,
        });
      } catch {
        rows.push({ mint, error: "Unavailable" });
      }
    }
    return rows;
  }
  if (area === "policies" && key === "outcomes")
    return (await import("./sources.ts")).cached("risk-outcomes", 300000, () =>
      outcomes(db),
    );
  if (area === "policies" && ["nexus", "genesis", "helios"].includes(key))
    return key === "nexus"
      ? policy
      : { manualReview: true, transactions: false, critical: "RESTRICTED" };
  if (area === "tokens" && part === "depth")
    return depth(key, q.get("amount") || "100");
  if (area === "wallets" || area === "developers") {
    const w: any = await wallet(key);
    if (area === "developers") w.launches = await launches(db, key);
    if (!part) return w;
    if (part === "tokens") return w.positions;
    if (part === "history") return w.activity;
    if (Object.hasOwn(w, part)) return w[part];
    fail(404);
  }
  if (area === "analyze" && key === "resolve")
    return { mint: await resolve(q.get("input") || "") };
  if (area === "analyze" && part === "status")
    return { running: pending.has(key) };
  if (area === "analyze" || area === "tokens" || area === "assessment") {
    if (area === "analyze" && q.has("stream")) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "X-Accel-Buffering": "no",
      });
      const send = (event: string, data: any) =>
        !res.destroyed &&
        !res.writableEnded &&
        res.write("data: " + JSON.stringify({ event, data }) + "\n\n");
      send("sentinel.analysis.started", {});
      try {
        send(
          "sentinel.analysis.completed",
          await analyze(
            db,
            input,
            method === "POST" || q.has("refresh"),
            (source: string, status: string) =>
              send("sentinel.analysis.progress", { source, status }),
          ),
        );
      } catch (e: any) {
        send(
          "sentinel.analysis.failed",
          e.status ? e.message : "Analysis unavailable",
        );
      }
      res.end();
      return;
    }
    const r = await analyze(db, input, method === "POST");
    if (area === "assessment") {
      if (!r.assessment || Date.parse(r.assessment.expiresAt) <= Date.now())
        fail(503, "Stale assessment");
      if (part && part !== "eligibility") fail(404);
      return r.assessment;
    }
    if (!part || part === "refresh") return r;
    if (Object.hasOwn(r, part)) return r[part];
  }
  fail(404);
}
