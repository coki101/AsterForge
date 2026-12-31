import { Octokit } from "@octokit/rest";
import { load } from "cheerio";
import Parser from "rss-parser";
import type { Pool } from "pg";
import { tx, emit, env, fail, one, type DB } from "../db.ts";
import { z } from "zod";
import { enabled } from "../features.ts";
import { createHash } from "node:crypto";
const clean = (v: unknown, n = 800) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);
function plain(html: string) {
  const $ = load(html);
  $(
    "style,script,iframe,noscript,svg,nav,form,footer,template,[hidden],[aria-hidden=true]",
  ).remove();
  return clean($("article,main").first().text() || $("body").text(), 2500);
}
export const providers = z.enum([
  "github",
  "repository",
  "hn",
  "models",
  "papers",
  "openalex",
  "arxiv",
  "rss",
  "article",
  "reddit",
  "producthunt",
]);
export const hosts = () =>
  (env.FORGE_ARTICLE_HOSTS || "")
    .split(",")
    .filter((h) => /^[a-z0-9.-]+\.[a-z]+$/.test(h));
export function allowed(address: string) {
  try {
    const u = new URL(address);
    return (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      hosts().includes(u.hostname)
    );
  } catch {
    return false;
  }
}
const repoRE =
  /^(?:https:\/\/github\.com\/)?([a-z0-9-]{1,39})\/([a-z0-9_.-]{1,100})\/?$/i;
export function validate(provider: string, query: string) {
  if (provider === "article" && !allowed(query))
    fail(400, "Site not enabled. Paste authorized text instead.");
  if (
    provider === "repository" &&
    (!repoRE.test(query) || /\/\.{1,2}\/?$/.test(query))
  )
    fail(400, "Expected owner/repository");
  if (
    (provider === "reddit" && !env.FORGE_REDDIT_TOKEN) ||
    (provider === "producthunt" && !env.FORGE_PRODUCTHUNT_TOKEN)
  )
    fail(503);
}
async function request(url: string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(8500),
    redirect: "error",
  });
  if (!response.ok || !response.body) throw Error(String(response.status));
  let size = 0;
  const chunks = [];
  for await (const part of response.body) {
    size += part.length;
    if (size > 2000000) throw Error("size");
    chunks.push(part);
  }
  return Buffer.concat(chunks).toString("utf8");
}
const json = async (url: string, init?: RequestInit) =>
  JSON.parse(await request(url, init));
function source(
  title: any,
  url: any,
  date: any,
  excerpt: any,
  extra: any = {},
) {
  return {
    title: clean(title, 180),
    url: String(url || ""),
    publishedAt:
      date && Number.isFinite(Date.parse(date))
        ? new Date(date).toISOString()
        : null,
    excerpt: clean(excerpt, 2500),
    ...extra,
  };
}
const github = new Octokit({
  userAgent: "AsterForge-Research",
  request: { timeout: 8500, redirect: "error" },
});
function repository(r: any) {
  return source(r.full_name, r.html_url, r.created_at, r.description, {
    repo: {
      owner: r.owner.login,
      name: r.name,
      license: r.license?.spdx_id || "Unknown",
      language: r.language,
      stars: r.stargazers_count,
      forks: r.forks_count,
      openIssuesIncludingPRs: r.open_issues_count,
      lastPush: r.pushed_at,
      branch: r.default_branch,
      archived: r.archived,
      topics: r.topics,
    },
  });
}
export async function inspect(query: string) {
  const [, owner, repo] = query.match(repoRE)!;
  const ref = { owner, repo };
  const { data: r } = await github.repos.get(ref);
  if (r.private) throw Error("private");
  const item = repository(r);
  const optional = async (p: Promise<any>) =>
    p.then((x) => x.data).catch(() => null);
  const [languages, release, files, readme] = await Promise.all([
    optional(github.repos.listLanguages(ref)),
    optional(github.repos.getLatestRelease(ref)),
    optional(github.repos.getContent({ ...ref, path: "" })),
    optional(github.repos.getReadme(ref)),
  ]);
  const tree = Array.isArray(files)
    ? files.slice(0, 100).map((f) => f.name)
    : [];
  const manifests = tree.filter((n) =>
    /^(package.json|go.mod|Cargo.toml|requirements.txt|pyproject.toml|pom.xml|composer.json|Dockerfile|compose.yaml|Gemfile)$/.test(
      n,
    ),
  );
  const pkg = manifests.includes("package.json")
    ? await optional(github.repos.getContent({ ...ref, path: "package.json" }))
    : null;
  let dependencies: Record<string, string> = {},
    engines = {};
  if (pkg?.content)
    try {
      const p = JSON.parse(Buffer.from(pkg.content, "base64").toString("utf8"));
      dependencies = Object.fromEntries(
        Object.entries({ ...p.dependencies, ...p.peerDependencies })
          .slice(0, 75)
          .map(([k, v]) => [clean(k, 100), clean(v, 80)]),
      );
      engines = p.engines || {};
    } catch {}
  const doc = readme?.content
    ? Buffer.from(readme.content, "base64").toString("utf8")
    : "";
  Object.assign(item.repo, {
    languages,
    release: release?.tag_name,
    releaseDate: release?.published_at,
    structure: tree,
    manifests,
    dependencies,
    engines,
    documentation: readme?.html_url,
    readme: clean(doc, 3000),
    installation: clean(
      doc.match(
        /^#{1,4} .*(?:install|requirements|setup|getting started).*$[\s\S]{0,800}/im,
      )?.[0],
    ),
    sdk: tree.filter((x) => /sdk|client/i.test(x)),
    complexity: pkg
      ? Object.keys(dependencies).length + " observed JS dependencies"
      : "Unknown",
    infrastructure: manifests.filter((x) => /docker|compose/i.test(x)),
    cost: "Estimate using deployment requirements",
    partial: !readme || !languages || !files,
  });
  return [item];
}
async function collect(provider: string, q: string) {
  validate(provider, q);
  const term = encodeURIComponent(q);
  switch (provider) {
    case "repository":
      return inspect(q);
    case "github":
      return (
        await github.search.repos({ q: q + " is:public", per_page: 8 })
      ).data.items
        .filter((r) => !r.private)
        .map(repository);
    case "hn":
      return (
        await json(
          "https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=10&query=" +
            term,
        )
      ).hits.map((h: any) =>
        source(
          h.title,
          "https://news.ycombinator.com/item?id=" + h.objectID,
          h.created_at,
          h.story_text ? plain(h.story_text) : h.title,
          { comments: h.num_comments, points: h.points },
        ),
      );
    case "models":
      return (
        await json("https://huggingface.co/api/models?limit=8&search=" + term)
      ).map((h: any) =>
        source(
          h.id,
          "https://huggingface.co/" + h.id,
          h.createdAt,
          h.pipeline_tag,
          { downloads: h.downloads, likes: h.likes },
        ),
      );
    case "openalex": {
      const data = await json(
        "https://api.openalex.org/works?per_page=6&select=id,doi,title,publication_date,cited_by_count,is_retracted&search=" +
          term,
      );
      return data.results
        .filter((v: any) => v.is_retracted === false)
        .map((v: any) =>
          source(v.title, v.doi || v.id, v.publication_date, "", {
            publisher: "OpenAlex",
            record: v.id,
            citations: v.cited_by_count,
          }),
        );
    }
    case "arxiv": {
      const xml = await request(
        "https://export.arxiv.org/api/query?start=0&max_results=6&search_query=" +
          encodeURIComponent('all:"' + q.replace(/"/g, " ") + '"'),
      );
      const $ = load(xml, { xml: true });
      if (!$("feed").length || $("entry title").first().text() === "Error")
        throw Error("Invalid Atom feed");
      return $("entry")
        .toArray()
        .map((entry) => {
          const field = (k: string) =>
            $(entry).children(k).first().text().trim();
          return source(
            field("title"),
            field("id").replace(/^http:\/\/arxiv.org\//, "https://arxiv.org/"),
            field("published"),
            field("summary"),
            { publisher: "arXiv · preprint", updated: field("updated") },
          );
        });
    }
    case "papers":
      return (
        await json(
          "https://api.crossref.org/works?rows=6&query.title=" +
            term +
            "&select=title,URL,publisher,issued,abstract",
        )
      ).message.items.map((p: any) =>
        source(
          p.title?.[0],
          p.URL,
          p.issued?.["date-parts"]?.[0]?.join("-"),
          plain(p.abstract || ""),
          { publisher: clean(p.publisher) },
        ),
      );
    case "rss": {
      const feed = await new Parser().parseString(
        await request(env.FORGE_RSS_URL || "https://github.blog/feed/"),
      );
      return feed.items
        .filter((i) =>
          q
            .toLowerCase()
            .split(/\s+/)
            .some((t) =>
              (i.title + " " + i.contentSnippet).toLowerCase().includes(t),
            ),
        )
        .slice(0, 10)
        .map((i) => source(i.title, i.link, i.isoDate, i.contentSnippet));
    }
    case "article": {
      const html = await request(q);
      const $ = load(html);
      return [
        source(
          $("title").text(),
          q,
          $('meta[property="article:published_time"]').attr("content"),
          plain(html),
        ),
      ];
    }
    case "reddit":
      return (
        await json("https://oauth.reddit.com/search?limit=8&q=" + term, {
          headers: {
            Authorization: "Bearer " + env.FORGE_REDDIT_TOKEN,
            "User-Agent": "AsterForge/1.0",
          },
        })
      ).data.children.map(({ data: i }: any) =>
        source(
          i.title,
          "https://www.reddit.com" + i.permalink,
          new Date(i.created_utc * 1000).toISOString(),
          i.selftext,
        ),
      );
    case "producthunt": {
      const data = await json("https://api.producthunt.com/v2/api/graphql", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.FORGE_PRODUCTHUNT_TOKEN!,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query:
            "query($topic:String!){posts(first:8,topic:$topic){edges{node{name tagline url createdAt}}}}",
          variables: { topic: q.toLowerCase().replace(/\s+/g, "-") },
        }),
      });
      return data.data.posts.edges.map(({ node: i }: any) =>
        source(i.name, i.url, i.createdAt, i.tagline),
      );
    }
    default:
      throw Error("Unsupported");
  }
}
export async function saveSource(
  c: DB,
  project: string,
  p: string,
  query: string,
  item: any,
) {
  const normalized = normalizeEvidence(p, query, item);
  if (!normalized) return;
  const { url, evidence } = normalized;
  await c.query(
    `insert into forge_sources(project,url,evidence) values($1,$2,$3)
 on conflict(project,url) do update set previous=forge_sources.evidence,evidence=excluded.evidence,retrieved=now()`,
    [project, url.href, evidence],
  );
}
function normalizeEvidence(p: string, query: string, item: any) {
  let url: URL;
  try {
    url = new URL(item.url);
  } catch {
    return;
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !item.title ||
    url.href.length > 1000
  )
    return;
  if (url.hostname === "doi.org" || url.hostname === "dx.doi.org") {
    url.hostname = "doi.org";
    url.pathname = url.pathname.toLowerCase();
    url.search = "";
  }
  url.hash = "";
  for (const k of [...url.searchParams.keys()])
    if (/^utm_|^fbclid$/.test(k)) url.searchParams.delete(k);
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = terms.filter((t) =>
    (item.title + " " + item.excerpt).toLowerCase().includes(t),
  ).length;
  const evidence = {
    ...item,
    url: url.href,
    publisher: item.publisher || url.hostname,
    sourceType: p,
    retrievedAt: new Date().toISOString(),
    relevance: Math.round((100 * hits) / Math.max(1, terms.length)),
    confidence:
      p === "repository" ||
      p === "github" ||
      ["papers", "arxiv", "openalex"].includes(p)
        ? "Primary metadata"
        : p === "manual"
          ? "User supplied"
          : "Unverified signal",
    supportingClaims: [item.title],
    query,
  };
  return { url, evidence };
}

// Public queries are transient. Only fixed public providers are allowed.
export async function publicResearch(input: unknown) {
  const { provider, query } = z
    .object({
      provider: z.enum([
        "github",
        "repository",
        "hn",
        "models",
        "papers",
        "openalex",
        "arxiv",
        "manual",
      ]),
      query: z.string().trim().min(1).max(500),
    })
    .parse(input);
  const items =
    provider === "manual"
      ? [
          (() => {
            const v = z
              .object({
                title: z.string().trim().min(1).max(120),
                url: z.string().url().max(1000),
                text: z.string().max(2500),
                date: z.string().max(10),
              })
              .parse(input);
            return source(v.title, v.url, v.date, v.text);
          })(),
        ]
      : await collect(provider, query);
  return items.slice(0, 10).flatMap((item: any) => {
    const row = normalizeEvidence(provider, query, item);
    if (!row) return [];
    return [
      {
        id: createHash("sha256")
          .update(row.url.href)
          .digest("hex")
          .slice(0, 16),
        url: row.url.href,
        retrieved: row.evidence.retrievedAt,
        evidence: row.evidence,
        annotation: {},
      },
    ];
  });
}
export async function researchTick(db: Pool) {
  if (!enabled("prometheus")) return;
  const [job] = (
    await db.query(`with pick as(select id from aster.forge_searches where status in('queued','running') and due<=now()
 and (provider<>'arxiv' or (pg_try_advisory_xact_lock(834021) and not exists(
 select from aster.forge_searches a where a.provider='arxiv' and a.attempt>0 and
 ((a.status='running' and a.due>now()) or a.updated>now()-interval '4 seconds'))))
 order by due for update skip locked limit 1)
 update aster.forge_searches set lease=gen_random_uuid(),due=now()+interval '90 seconds',attempt=attempt+1,status='running',updated=now() where id in(select id from pick) returning *`)
  ).rows;
  if (!job) return;
  try {
    const rows = await collect(job.provider, job.query);
    await tx(db, async (c) => {
      const done = await c.query(
        "update forge_searches set status='completed',lease=null,updated=now(),error=null where id=$1 and lease=$2 returning id",
        [job.id, job.lease],
      );
      if (!done.rowCount) return;
      for (const item of rows)
        await saveSource(c, job.project, job.provider, job.query, item);
      await emit(
        c,
        job.owner,
        "forge.researched",
        { id: job.id, provider: job.provider },
        job.project,
      );
    });
  } catch (e) {
    const reason = (e as Error).message;
    const code =
      (e as any).status || (/^\d{3}$/.test(reason) ? Number(reason) : 0);
    const retry = job.attempt < 2 && (!code || code === 429 || code >= 500);
    await db.query(
      "update aster.forge_searches set status=$3,error=$4,updated=now(),due=now()+interval '30 seconds',lease=null where id=$1 and lease=$2",
      [
        job.id,
        job.lease,
        retry ? "queued" : "failed",
        code ? "Source HTTP " + code : "Source unavailable",
      ],
    );
  }
}
