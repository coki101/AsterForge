import { attest } from "./attest.ts";
import { env, one, emit, fail, type DB } from "../db.ts";
import { id } from "../auth.ts";
import { cached, now } from "./sources.ts";
import { identity } from "../../../../src/asterforge/public-config.ts";
import { validate, inspect } from "../prometheus/research.ts";

async function proof(c: DB, owner: string, project: string, input: any) {
  const x = await one(
    c,
    `select d.revision,d.manifest,v.files,v.created,s.id site,s.handler,s.html,s.created::text publication,s.revision published,
 (select count(*)::int from development_versions where project=d.project) versions,
 (select count(distinct member)::int from interactions where project=d.project and member<>d.owner) community
 from development d join development_versions v using(project,revision)
 left join development_sites s on s.project=d.project and length(s.html)>0
 where d.owner=$1 and d.project=$2`,
    [owner, project],
  );
  const names = Object.keys(x.files);
  const repo = String(input.repo || "").trim();
  let reference: any = null;
  if (repo) {
    validate("repository", repo);
    reference = await cached("github:" + repo, 21600000, async () => {
      const [entry] = await inspect(repo);
      return { url: entry.url, ...entry.repo, observedAt: now() };
    }).catch(() => null);
  }
  let dependencies = null;
  try {
    const p = JSON.parse(x.files["package.json"]);
    dependencies = Object.keys({
      ...p.dependencies,
      ...p.devDependencies,
    }).slice(0, 200);
  } catch {}
  const date = now(),
    expiresAt = new Date(Date.now() + 21600000).toISOString();
  const origin = new URL(
    env.SITE_ORIGIN || env.RENDER_EXTERNAL_URL || identity.domain,
  ).origin;
  const url = x.site ? origin + "/app/studio/site/" + x.site : null;
  const proofData = await attest(x, origin, repo, input);
  const live = proofData.live;
  const badges: any[] = [];
  const add = (name: string, criterion: string, evidence: any) => {
    if (evidence)
      badges.push({
        name,
        criterion,
        evidence,
        checked: date,
        version: x.revision,
        expiresAt,
        status: "OBSERVED",
      });
  };
  const source = names.filter(
    (k) =>
      /\.(tsx?|jsx?|html|py|rs|go|vue|svelte)$/.test(k) && x.files[k].trim(),
  );
  const docs = names.filter((k) => /\.md$/i.test(k) && x.files[k].trim());
  const recent =
    source.length && Date.now() - Date.parse(x.created) < 30 * 86400000;
  const current = live && x.published === x.revision;
  add(
    "PRODUCT LIVE",
    "Studio artifact accessible at current revision",
    current && url,
  );
  add(
    "ACTIVE DEVELOPMENT",
    "Source revision in previous 30 days",
    recent && x.created,
  );
  add("DOCUMENTED", "Nonempty Markdown files", docs.length && docs);
  add(
    "REPOSITORY LINKED",
    "Public reference supplied by owner, authorship unverified",
    reference?.url,
  );
  const license = reference?.license;
  const declared =
    license && !["Unknown", "NOASSERTION", "NONE"].includes(license);
  add("LICENSE IDENTIFIED", "Reference repository only", declared && license);
  add(
    "BUILD MATCH",
    "Rebuilt Studio artifact matches published bytes",
    proofData.buildConfirmed && proofData.sha256,
  );
  add(
    "COMMIT MATCH",
    "All workspace inputs match Git blobs at this public commit and rebuild matches publication",
    proofData.commitMatchesDeployment && proofData.commit,
  );
  const points = {
    product: current ? 25 : 0,
    development: source.length && x.versions > 1 ? 20 : 0,
    documentation: docs.length ? 10 : 0,
    transparency: dependencies ? 10 : 0,
    activity: recent ? 10 : 0,
    community: x.community ? 10 : 0,
    milestones: null,
    provenance: proofData.commitMatchesDeployment ? 5 : null,
  };
  const evidence = {
    checked: date,
    expiresAt,
    version: x.revision,
    project,
    score: Object.values(points).reduce<number>((n, v) => n + (v ?? 0), 0),
    points,
    badges,
    forgeAssessment: x.manifest.assessment,
    architecture: x.manifest.fields?.architecture,
    dependencies,
    versionCount: x.versions,
    source,
    site: url,
    publishedRevision: x.published,
    reference,
    publication: x.publication,
    ...proofData,
    note: "Evidence points out of 100. No points for unknown milestones or unverified provenance. Not a security audit. An external reference does not prove ownership.",
  };
  await c.query(
    "insert into sentinel_proofs(project,evidence) values($1,$2) on conflict(project) do update set checked=now(),evidence=excluded.evidence",
    [project, evidence],
  );
  await emit(
    c,
    owner,
    "sentinel.project.verified",
    { points: evidence.score, version: x.revision },
    project,
  );
  return evidence;
}
export async function privateSecurity(
  c: DB,
  owner: string,
  path: string,
  method: string,
  b: any,
) {
  const [, area, key, part] = path.split("/");
  if (area === "alerts" || area === "watchlists")
    return (await import("./watch.ts")).watch(c, owner, key, part, method, b);
  if (area === "verification") {
    if (!key && method === "GET")
      return (
        await c.query(
          "select p.id,p.title,d.revision from development d join projects p on p.id=d.project where d.owner=$1 order by p.created desc limit 100",
          [owner],
        )
      ).rows;
    const project = id.parse(key || b.project);
    if (method === "POST") return proof(c, owner, project, b);
    if (method === "DELETE")
      return one(
        c,
        "delete from sentinel_proofs s using projects p where s.project=p.id and p.owner=$1 and p.id=$2 returning s.project",
        [owner, project],
      );
    if (method === "GET") {
      const { evidence, revision, site, publication } = await one(
        c,
        "select s.evidence,d.revision,t.id site,t.created::text publication from sentinel_proofs s join development d using(project) left join development_sites t using(project) where d.owner=$1 and s.project=$2",
        [owner, project],
      );
      if (
        Date.parse(evidence.expiresAt) <= Date.now() ||
        publication !== evidence.publication ||
        revision !== evidence.version ||
        Boolean(site) !== Boolean(evidence.site)
      )
        fail(409, "Refresh expired or superseded evidence");
      if (part === "badges") return evidence.badges;
      if (part === "score") return evidence.score;
      return evidence;
    }
  }
  fail(404);
}
