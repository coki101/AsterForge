import { command } from "./command.mjs";
import { hosted } from "./hosted.mjs";
import { createServer } from "node:http";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { parseDraft } from "../contract.ts";
import { links } from "../web/config.ts";
import { Issue, collect, targetFor } from "./evidence.mjs";
import { queue, due } from "./queue.mjs";
const random = () => randomBytes(32).toString("hex");
const digest = (s) => createHash("sha256").update(s).digest("hex");
const id = (s) =>
  typeof s === "string" &&
  /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
function requireValue(ok, message = "Invalid request", status = 400) {
  if (!ok) throw new Issue(message, status);
}
function config(d) {
  let core;
  try {
    core = parseDraft({ role: d.role, goal: d.goal, format: d.format });
  } catch {
    throw new Issue("Invalid mission or credentials detected");
  }
  const {
    name,
    tone,
    memory,
    cap,
    minutes,
    access,
    archived,
    target = "",
    activity = false,
  } = d;
  requireValue(
    id(d.id) &&
      [name, tone, memory, target].every((x) => typeof x === "string") &&
      name.trim() &&
      name.length <= 70 &&
      tone.length <= 200 &&
      memory.length <= 700 &&
      target.length <= 250,
  );
  requireValue(
    Number.isFinite(cap) &&
      cap >= 0 &&
      cap <= 1000 &&
      Number.isInteger(minutes) &&
      minutes > 0 &&
      minutes <= 120 &&
      typeof archived === "boolean" &&
      typeof activity === "boolean",
  );
  requireValue(
    Array.isArray(access) &&
      access.length <= 4 &&
      access.every((n) => [2, 3, 4, 5].includes(n)),
  );
  requireValue(
    !/(?:password|token|key|secret|seed phrase)\s*[:=]|bearer\s+\S+|-----BEGIN|:\/\/[^/\s]+:[^/\s]+@|\b(?:sk-|ghp_|github_pat_)[\w-]{10,}|\b[a-f0-9]{64}\b|\b[\w-]{80,}|\x00/i.test(
      [name, tone, memory, target, d.goal].join("\n"),
    ),
    "Remove credentials.",
  );
  return {
    ...core,
    id: d.id,
    name,
    tone,
    memory,
    cap,
    minutes,
    access,
    archived,
    ...(archived && d.draft === true ? { draft: true } : {}),
    target,
    activity,
  };
}
async function body(req) {
  let size = 0;
  const chunks = [];
  for await (const part of req) {
    size += part.length;
    requireValue(size <= 16384);
    chunks.push(part);
  }
  try {
    const b = JSON.parse(Buffer.concat(chunks).toString());
    if (b && typeof b === "object" && !Array.isArray(b)) return b;
  } catch {}
  throw new Issue("Expected JSON");
}
const summary = (row) => ({
  specialty: row.role,
  completed: row.created,
  sourceCount: row.result.sources.length,
  scope: "Public evidence checks only",
});
const notFound = () => {
  throw new Issue("Not found", 404);
};
export async function start(port = Number(process.env.PORT || 4181)) {
  const url = new URL(process.env.DATABASE_URL);
  url.search = "";
  // Session settings and migrations require a direct Neon endpoint.
  if (url.hostname.endsWith(".neon.tech"))
    url.hostname = url.hostname.replace("-pooler.", ".");
  const db = new Pool({
    connectionString: url.href,
    ssl: ["127.0.0.1", "localhost"].includes(url.hostname)
      ? false
      : { rejectUnauthorized: true },
    options: "-c search_path=studio",
    max: 5,
    connectionTimeoutMillis: 10000,
    statement_timeout: 10000,
  });
  db.on("error", () => console.warn("Idle database connection closed."));
  await db.query(await readFile(new URL("./002.sql", import.meta.url), "utf8"));
  await db.query(await readFile(new URL("./003.sql", import.meta.url), "utf8"));
  await db.query(await readFile(new URL("./004.sql", import.meta.url), "utf8"));
  const runner = queue(db);
  const workers = hosted();
  const origin =
    process.env.SITE_ORIGIN || "https://asterforge-design-preview.onrender.com";
  const counts = new Map();
  const reset = setInterval(() => counts.clear(), 60000);
  function limit(key, max) {
    const n = (counts.get(key) || 0) + 1;
    counts.set(key, n);
    requireValue(n <= max, "Too many requests. Retry in a minute.", 429);
  }
  const rows = async (...args) => (await db.query(...args)).rows;
  const one = async (...args) => (await rows(...args))[0] || notFound();
  let mintCache;
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", "application/json");
    function send(value, status = 200) {
      res.writeHead(status);
      res.end(JSON.stringify(value));
    }
    try {
      const { pathname: path, searchParams } = new URL(req.url, "http://local");
      if (path === "/health") {
        try {
          await db.query("select analysis from studio.jobs limit 0");
          return send({
            ready: true,
            database: "ready",
            ...workers.state,
            revision: process.env.RENDER_GIT_COMMIT || null,
          });
        } catch {
          return send({ ready: false }, 503);
        }
      }
      if (req.headers.origin === origin) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader(
          "Access-Control-Allow-Headers",
          "Content-Type, Authorization",
        );
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      }
      if (req.method === "OPTIONS") return send({}, 204);
      const post = req.method === "POST";
      requireValue(post || req.method === "GET");
      if (!post && /^\/public\/[a-f0-9-]+$/.test(path) && id(path.slice(8))) {
        return send(
          summary(
            await one(
              "select j.created,v.config->>'role' role,j.result from jobs j join versions v using(owner,agent,version) where j.share=$1 and j.status='completed'",
              [path.slice(8)],
            ),
          ),
        );
      }
      requireValue(req.headers.origin === origin, "Origin denied", 403);
      if (path === "/mint" && !post) {
        if (!links.mint) return send({ mint: null });
        if (!mintCache || Date.now() - mintCache.at > 60000) {
          const info = await collect(
            { role: "Solana Analyst", target: links.mint, access: [5] },
            AbortSignal.timeout(8000),
          );
          mintCache = { at: Date.now(), mint: info.mint ? links.mint : null };
        }
        return send(mintCache);
      }
      const b = post ? await body(req) : {};
      if (post && ["/register", "/login"].includes(path)) {
        limit("auth", 20);
        requireValue(
          typeof b.name === "string" &&
            /^[a-zA-Z0-9_-]{4,32}$/.test(b.name) &&
            typeof b.password === "string" &&
            b.password.length >= 12 &&
            b.password.length <= 128,
          "Use 4–32 letters, digits, _ or - and a password of 12–128 characters.",
        );
        const name = b.name.toLowerCase();
        let account = (
          await rows("select * from accounts where name=$1", [name])
        )[0];
        const salt = account?.salt || random();
        const key = await promisify(scrypt)(b.password, salt, 64, {
          N: 32768,
          r: 8,
          p: 3,
          maxmem: 64 * 1024 * 1024,
        });
        if (path === "/register") {
          requireValue(!account, "Name unavailable", 409);
          account = await one(
            "with a as (insert into accounts(name,salt,verifier) values($1,$2,$3) returning id) insert into members select id,id,'owner' from a returning owner id",
            [name, salt, key.toString("hex")],
          );
        } else
          requireValue(
            account &&
              timingSafeEqual(key, Buffer.from(account.verifier, "hex")),
            "Invalid account or password",
            401,
          );
        const token = random();
        await db.query(
          "insert into sessions values($1,$2,now()+interval '8 hours')",
          [digest(token), account.id],
        );
        return send({ token, name });
      }
      const token = /^Bearer ([a-f0-9]{64})$/.exec(
        req.headers.authorization || "",
      )?.[1];
      const session =
        token &&
        (
          await rows(
            "select owner from sessions where digest=$1 and expires>now()",
            [digest(token)],
          )
        )[0];
      requireValue(session, "Sign in again", 401);
      const owner = session.owner;
      limit(owner, 180);
      if (path === "/command" || path.startsWith("/command/")) {
        limit(owner + "command", 90);
        return send(
          await command({
            path,
            post,
            b,
            owner,
            rows,
            one,
            requireValue,
            id,
            config,
            state: workers.state,
          }),
        );
      }
      if (post && (path === "/generate" || path === "/execute")) {
        const ai = path === "/generate";
        limit(path, ai ? 10 : 30);
        limit(owner + path, ai ? 4 : 10);
        if (!ai) {
          requireValue(
            typeof b.code === "string" &&
              b.code.trim() &&
              Buffer.byteLength(b.code) <= 8192,
            "Check 1–8192 bytes of JavaScript.",
          );
          return send(await workers.execute("execute", { code: b.code }, res));
        }
        let draft;
        try {
          draft = parseDraft(b);
        } catch {
          throw new Issue("Check the mission and remove credentials.");
        }
        return send(await workers.execute("generate", draft, res));
      }
      if (post && path === "/logout") {
        await db.query("delete from sessions where digest=$1", [digest(token)]);
        return send({});
      }
      if (post && path === "/delete") {
        for (const j of await rows(
          "select id from jobs where owner=$1 and status='running'",
          [owner],
        ))
          runner.cancel(j.id);
        await db.query("delete from accounts where id=$1", [owner]);
        return send({});
      }
      if (path === "/agents") {
        if (!post)
          return send(
            (
              await rows(
                "select distinct on(agent) config,version from versions v where owner=$1 and not exists(select from retired r where r.owner=$1 and r.agent=v.agent) order by agent,version desc",
                [owner],
              )
            ).map((r) => ({ ...r.config, version: r.version })),
          );
        const data = config(b);
        const version = b.version ?? 0;
        requireValue(Number.isInteger(version) && version >= 0);
        const r = await rows(
          `with saved as (insert into versions(owner,agent,version,config)
 select $1::uuid,$2::uuid,$3::int+1,$4::jsonb where not exists(select from retired where owner=$1 and agent=$2) and (select coalesce(max(version),0) from versions where owner=$1 and agent=$2)=$3 returning version),
 paused as (update plans set paused=true where owner=$1 and agent=$2 and exists(select from saved))
 select version from saved`,
          [owner, b.id, version, data],
        );
        requireValue(r.length, "Draft changed. Reload your agents.", 409);
        return send({ ...data, version: r[0].version });
      }
      if (path === "/plans" && !post)
        return send(
          await rows(
            "select agent,version,hour,zone,due,paused from plans where owner=$1",
            [owner],
          ),
        );
      if (path === "/runs" && !post)
        return send(
          await rows(
            "select id,agent,version,created,status from jobs where owner=$1 order by created desc limit 100",
            [owner],
          ),
        );
      if (post && (path === "/runs" || path === "/plans")) {
        requireValue(id(b.agent) && Number.isInteger(b.version));
        const a = await one(
          "select config,version from versions where owner=$1 and agent=$2 and not exists(select from retired where owner=$1 and agent=$2) order by version desc limit 1",
          [owner, b.agent],
        );
        requireValue(
          a.version === b.version && !a.config.archived,
          "Select the active version",
          409,
        );
        targetFor(a.config);
        if (path === "/plans") {
          requireValue(
            Number.isInteger(b.hour) &&
              b.hour >= 0 &&
              b.hour <= 23 &&
              typeof b.paused === "boolean" &&
              typeof b.zone === "string",
          );
          await one("select name from pg_timezone_names where name=$1", [
            b.zone,
          ]);
          return send(
            await one(
              `insert into plans(owner,agent,version,zone,hour,paused,due)
 select $1,$2,$3,zone,hour,$6,${due} from (select $4::text as zone,$5::int as hour) p
 on conflict(owner,agent) do update set version=excluded.version,zone=excluded.zone,hour=excluded.hour,paused=excluded.paused,due=excluded.due returning due,paused`,
              [owner, b.agent, b.version, b.zone, b.hour, b.paused],
            ),
          );
        }
        requireValue(id(b.key));
        // A replay, even after losing the HTTP response, does not spend quota.
        const quota = "run" + owner;
        const seen = counts.get(quota) || new Set();
        if (!seen.has(b.key)) {
          if (seen.size >= 10) {
            requireValue(
              (
                await rows("select 1 from jobs where owner=$1 and request=$2", [
                  owner,
                  b.key,
                ])
              ).length,
              "Too many runs. Retry in a minute.",
              429,
            );
          } else {
            seen.add(b.key);
            counts.set(quota, seen);
          }
        }
        if (b.previous) {
          requireValue(id(b.previous));
          await one(
            "select 1 from jobs where owner=$1 and id=$2 and status='completed' and previous is null",
            [owner, b.previous],
          );
        }
        const j = await one(
          `insert into jobs(owner,agent,version,request,previous) values($1,$2,$3,$4,$5)
 on conflict(owner,request) do update set request=excluded.request returning id,agent,version,previous`,
          [owner, b.agent, b.version, b.key, b.previous || null],
        );
        requireValue(
          j.agent === b.agent &&
            j.version === b.version &&
            j.previous === (b.previous || null),
          "Key already used",
          409,
        );
        return send(j);
      }
      const m =
        /^\/runs\/([a-f0-9-]+)(?:\/(cancel|share|revoke|events|retry|analysis|generate))?$/.exec(
          path,
        );
      if (!m || !id(m[1])) return notFound();
      const [, job, action] = m,
        params = [owner, job];
      const j = await one(
        "select j.*,v.config as draft,v.config->>'role' role from jobs j join versions v using(owner,agent,version) where j.owner=$1 and j.id=$2",
        params,
      );
      if (!post && !action)
        return send({
          id: job,
          status: j.status,
          version: j.version,
          created: j.created,
          report: j.result,
          analysis: j.analysis,
          mission: {
            role: j.role,
            goal: j.draft.goal,
            tone: j.draft.tone,
            format: j.draft.format,
          },
          share: j.share,
          preview: j.status === "completed" ? summary(j) : null,
        });
      if (!post && action === "events") {
        const after = Number(searchParams.get("after") || 0);
        requireValue(Number.isSafeInteger(after) && after >= 0);
        const events = await rows(
          "select seq,at,action from events where job=$1 and seq>$2 order by seq",
          [job, after],
        );
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        for (const ev of events)
          res.write("id: " + ev.seq + "\ndata: " + JSON.stringify(ev) + "\n\n");
        return res.end();
      }
      if (post && action === "generate") {
        requireValue(j.status === "completed" && j.result);
        limit("/generate", 10);
        limit(owner + "/generate", 4);
        const { role, goal, format } = j.draft;
        const { diff, sources, ...facts } = j.result;
        return send(
          await workers.execute(
            "generate",
            {
              role,
              goal,
              format,
              evidence: JSON.stringify(facts).slice(0, 480),
            },
            res,
          ),
        );
      }
      if (post && action === "analysis") {
        requireValue(
          j.status === "completed" &&
            typeof b.text === "string" &&
            b.text.trim() &&
            Buffer.byteLength(b.text) <= 12000 &&
            !b.text.includes("\0"),
        );
        return send(
          await one(
            "update jobs set analysis=$3 where owner=$1 and id=$2 returning id",
            [...params, b.text],
          ),
        );
      }
      if (post && action === "cancel") {
        await db.query(
          "update jobs set status='cancelled' where owner=$1 and id=$2 and status in ('running','queued','awaiting_approval')",
          params,
        );
        runner.cancel(job);
        return send({});
      }
      if (post && action === "retry") {
        await one(
          "select 1 from versions where owner=$1 and agent=$2 and version=$3 and version=(select max(version) from versions where owner=$1 and agent=$2) and not (config->>'archived')::boolean and not exists(select from retired where owner=$1 and agent=$2)",
          [owner, j.agent, j.version],
        );
        requireValue(
          ["failed", "cancelled"].includes(j.status) && j.attempt < 2,
          "Retry limit or invalid state",
        );
        return send(
          await one(
            `insert into jobs(owner,agent,version,request,previous,attempt) select owner,agent,version,'retry:'||id,previous,attempt+1 from jobs where owner=$1 and id=$2 on conflict(owner,request) do update set request=excluded.request returning id`,
            params,
          ),
        );
      }
      if (post && ["share", "revoke"].includes(action)) {
        requireValue(
          j.status === "completed" &&
            (action === "revoke" || b.confirm === true),
        );
        return send(
          await one(
            "update jobs set share=case when $3 then coalesce(share,gen_random_uuid()) else null end where owner=$1 and id=$2 returning share",
            [...params, action === "share"],
          ),
        );
      }
      notFound();
    } catch (e) {
      if (e instanceof Issue) return send({ error: e.message }, e.status);
      if (e.code === "23505")
        return send({ error: "Already exists. Refresh and retry." }, 409);
      console.error("API error", e.code?.slice?.(0, 12) || e.name);
      send({ error: "Service unavailable. Please retry." }, 503);
    }
  });
  await new Promise((resolve) =>
    server.listen(port, process.env.RENDER ? "0.0.0.0" : "127.0.0.1", resolve),
  );
  return {
    origin,
    port: server.address().port,
    async close() {
      clearInterval(reset);
      const closed = new Promise((resolve) => server.close(resolve));
      await Promise.all([runner.stop(), closed, workers.close()]);
      await db.end();
    },
  };
}
if (import.meta.main)
  start()
    .then((app) => {
      process.once("SIGTERM", () =>
        app.close().catch(() => {
          process.exitCode = 1;
        }),
      );
    })
    .catch((e) => {
      console.error("Database startup failed", e.code || e.name);
      process.exit(1);
    });
