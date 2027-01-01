import { features } from "./features.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { env, fail, tx } from "./db.ts";
import { cookieName, cookie, challenge, login, session } from "./auth.ts";
import { agents, connectors, modules } from "./registry.ts";
import { events, resource } from "./resources.ts";
import { download } from "./storage.ts";
import { publicConfig } from "../../../src/asterforge/public-config.ts";
async function body(req: IncomingMessage, max: number) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) fail(413, "Request too large");
    chunks.push(chunk);
  }
  if (!size) return {};
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    fail(415, "Expected JSON");
  try {
    const b = JSON.parse(Buffer.concat(chunks).toString());
    if (b && typeof b === "object" && !Array.isArray(b)) return b;
  } catch {}
  fail();
}
export function api(db: Pool | null, site: string) {
  let readiness: Promise<boolean> | undefined;
  let expires = 0;
  function ready() {
    if (!db) return false;
    if (!readiness || Date.now() >= expires) {
      expires = Date.now() + 60000;
      readiness = db
        .query(
          "select count(*)=20 as ready from aster.migrations where name in ('004-core.sql','005-domains.sql','006-management.sql','007-studio.sql','008-alerts.sql','009-visibility.sql','010-file-contents.sql','011-forge.sql','012-development.sql','013-site-data.sql','014-studio-services.sql','015-sentinel.sql','016-monitor.sql','017-nexus.sql','018-genesis.sql','019-helios.sql','020-access.sql','021-library.sql','022-tape.sql','023-global.sql')",
        )
        .then((result) => result.rows[0]?.ready === true)
        .catch(() => false);
    }
    return readiness;
  }
  const origins = new Set([
    site,
    ...(env.ALLOWED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^https:\/\/[\w.-]+(:\d+)?$/.test(s)),
  ]);
  const counts = new Map<string, number>(),
    streams = new Set<ServerResponse>();
  const reset = setInterval(() => counts.clear(), 60000);
  function limit(key: string, max: number) {
    const n = (counts.get(key) || 0) + 1;
    counts.set(key, n);
    if (n > max) fail(429, "Rate limited");
  }
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const request = randomUUID(),
      origin = req.headers.origin,
      method = req.method || "GET";
    res.setHeader("X-Request-ID", request);
    res.setHeader("Vary", "Origin");
    res.on("finish", () =>
      console.info(JSON.stringify({ request, method, status: res.statusCode })),
    );
    const send = (data: unknown, status = 200) => {
      if (Buffer.isBuffer(data)) {
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("Content-Disposition", "attachment");
      }
      res.writeHead(status);
      res.end(Buffer.isBuffer(data) ? data : JSON.stringify(data));
    };
    try {
      const url = new URL(req.url!, "http://localhost"),
        path = url.pathname.slice("/api/v1/".length),
        q = url.searchParams;
      if ((origin && !origins.has(origin)) || (!origin && method !== "GET"))
        fail(403, "Origin denied");
      if (origin) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader(
          "Access-Control-Allow-Headers",
          "Content-Type, Idempotency-Key, Last-Event-ID, X-Aster-User",
        );
        res.setHeader(
          "Access-Control-Allow-Methods",
          "GET,POST,PATCH,PUT,DELETE,OPTIONS",
        );
      }
      if (method === "OPTIONS") return send({}, 204);
      limit(req.socket.remoteAddress || "unknown", 240);
      if (method === "GET") {
        if (db && /^sites\/[a-f0-9-]{36}$/.test(path)) {
          const site = (
            await db.query(
              "select html from aster.development_sites where id::text=$1",
              [path.slice(6)],
            )
          ).rows[0];
          if (!site) fail(404);
          return send(site);
        }
        if (path === "agents") return send(agents());
        if (path === "system")
          return send({
            version: 1,
            commit: env.RENDER_GIT_COMMIT,
            configured: await ready(),
            features: {
              ...features(),
              development_studio: features().prometheus && (await ready()),
            },
            worker:
              env.WORKER_ENABLED !== "true"
                ? "disabled"
                : env.WORKER_MODE !== "embedded"
                  ? "external"
                  : Date.now() - Number(env.ASTER_LAST_CYCLE || 0) < 120000
                    ? "active"
                    : "waiting",
            quoteMode: env.JUPITER_API_KEY ? "authenticated" : "keyless",
            identity: publicConfig(env.ASTERFORGE_X_URL),
            modules,
            mainnetTransactions: false,
          });
        if (path === "providers") return send(connectors());
      }

      if (!db) fail(503);
      if (method === "POST" && /^sites\/[a-f0-9-]{36}\/data$/.test(path)) {
        const input = await body(req, 22000);
        if ((input as any)?.op === "call") limit(path, 30);
        return send(
          await tx(db, async (c) =>
            (await import("./sites.ts")).siteData(c, path.split("/")[1], input),
          ),
        );
      }
      if (method === "POST" && path === "studio/register") {
        const { register, registrationCookie } =
          await import("./github-app.ts");
        const input = await body(req, 1200);
        const prior = req.headers.cookie
          ?.split(/;\s*/)
          .find((v) => v.startsWith(registrationCookie + "="))
          ?.split("=")[1];
        const result = await tx(db, (c) => register(c, input, origin!, prior));
        res.setHeader(
          "Set-Cookie",
          registrationCookie +
            "=" +
            (result.state || "") +
            "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
            (result.state ? 900 : 0) +
            (origin?.startsWith("https:") ? "; Secure" : ""),
        );
        return send(result);
      }
      const token =
        req.headers.cookie
          ?.split(/;\s*/)
          .find((s) => s.startsWith(cookieName + "="))
          ?.slice(cookieName.length + 1) || "";
      if(path==="global/stream" && method==="GET") return (await import("./global.ts")).stream(db,res)
      if(path==="global" && (method==="GET"||method==="POST")){
        const g=await import("./global.ts")
        const data=method==="POST"?await body(req,1024):null
        return send(await tx(db,async c=>{
          if(!data)await c.query("set transaction isolation level repeatable read")
          const owner=await g.account(c,req,res,token,!data)
          if(!data)return g.snapshot(c,owner,q)
          limit(owner,45)
          await g.apply(c,owner,req.headers["idempotency-key"],data)
          return {ok:true}
        }))
      }
      if (path === "events/stream" && method === "GET") {
        let cursor = String(
          req.headers["last-event-id"] || q.get("after") || "0",
        );
        const user = await tx(db, (c) => session(c, token));
        if (q.has("owner") && q.get("owner") !== user.id)
          fail(401, "Session changed");
        if (streams.size >= 100) fail(429, "Stream limit");
        streams.add(res);
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "X-Accel-Buffering": "no",
        });
        res.write("retry: 4000\n\n");
        let busy = false,
          last = Date.now();
        const tick = async () => {
          if (busy || res.destroyed || res.writableNeedDrain) return;
          busy = true;
          try {
            const rows = await tx(db, async (c) => {
              await session(c, token);
              return events(c, user.id, cursor);
            });
            for (const row of rows) {
              cursor = row.id;
              if (
                !res.write(
                  "id: " + cursor + "\ndata: " + JSON.stringify(row) + "\n\n",
                )
              )
                break;
            }
            if (Date.now() - last > 15000) {
              res.write(": heartbeat\n\n");
              last = Date.now();
            }
          } catch {
            res.end();
          } finally {
            busy = false;
          }
        };
        const timer = setInterval(tick, 2500);
        res.once("close", () => {
          clearInterval(timer);
          streams.delete(res);
        });
        void tick();
        return;
      }
      const b =
        method === "GET"
          ? {}
          : await body(
              req,
              path === "files"
                ? 7200000
                : path.startsWith("forge/dev/")
                  ? 1100000
                  : 65536,
            );
      if(method==="POST" && path==="forge/research/public") {
        if(!features().prometheus)fail(503);
        limit("public-research",18);
        return send(await (await import("./prometheus/research.ts")).publicResearch(b));
      }
      if (/^security\/(analyze|tokens|assessment|reports|compare|recent|trending|wallets|developers|policies)(\/|$)/.test(path)) {
        if (env.FEATURE_SENTINEL!=="true" || env.FEATURE_SENTINEL_PUBLIC_ANALYSIS==="false") fail(503);
        if (!["GET","POST"].includes(method)) fail(400);
        limit("sentinel",60);
        const result=await (await import("./sentinel/api.ts")).security(db,path,q,b,method,res);
        if (!res.headersSent) return send(result);
        return;
      }
      if(method==="POST" && path==="trading/testnet" && features().nexus){
        limit("testnet-commands",150);
        if(String((b as any)?.path).startsWith("backtests"))limit("public-replay",6);
        return send(await (await import("./nexus/scanner.ts")).testnetTrading(db,b));
      }
      if(method==="GET"&&path==="trading/handoff"&&features().nexus)return send(await (await import("./nexus/handoff.ts")).handoff(db,Object.fromEntries(q)))
      if(method==="GET"&&path==="trading/battles"&&features().nexus)return send(await (await import("./nexus/battle.ts")).leaderboard(db,q))
      if(method==="GET" && /^trading\/(markets|discover)(\/|$)/.test(path)){
        if(!features().nexus)fail(503);
        limit("market",120);
        return send(await (await import("./nexus/market.ts")).publicTrading(path,q,db));
      }
      if(/^(helios|launchpool|staking|rewards)(\/|$)/.test(path)&&path!=="staking/preferences"){
        if(!features().helios||env.FEATURE_LAUNCHPOOL==="false")fail(503)
        const h=await import("./helios/staking.ts")
        const helios=await import("./helios/api.ts")
        if(method==="GET"&&(/^(launchpool|helios\/reserves)(\/|$)/.test(path)||["helios/statistics","helios/leaderboard"].includes(path)))return send(await tx(db,c=>helios.catalogue(c,path,q)))
        if(method==="POST"&&path==="launchpool/calculator")return send(h.estimate(b))
        if(method==="GET"&&path==="staking/pool")return send(await h.overview())
        return send(await tx(db,async c=>{
          const u=await session(c,token)
          if(req.headers["x-aster-user"]&&req.headers["x-aster-user"]!==u.id)fail(401)
          limit("helios:"+u.id,40)
          if(path.startsWith("staking/"))return h.staking(c,u,path,method,b)
          return helios.privateApi(c,u,path,method,b)
        }))
      }
      if(path.startsWith("launchpad/")&&!["launchpad/allocations","launchpad/liquidity"].includes(path)){
        if(!features().genesis||env.FEATURE_LAUNCHPAD==="false")fail(503)
        if(method==="GET"&&/^launchpad\/assets\/[a-f0-9-]{36}$/.test(path)){
          limit("genesis:assets",100)
          const image=(await db.query("select mime,payload from aster.files join aster.file_contents on file_id=id where id::text=$1 and public and mime in ('image/png','image/jpeg','image/webp') and bytes<=1048576",[path.split('/')[2]])).rows[0]
          if(!image)fail(404)
          res.writeHead(200,{"Content-Type":image.mime,"X-Content-Type-Options":"nosniff","Cache-Control":"private,max-age=60"})
          res.end(image.payload)
          return
        }
        if(method==="GET"&&path==="launchpad/pools"){
          limit("genesis:pools",20)
          return send(await (await import("./genesis/chain.ts")).inspect(Object.fromEntries(q)))
        }
        const g=await import("./genesis/api.ts")
        if((method==="GET"&&/^launchpad\/(discover|launches|token)(\/|$)/.test(path))||(method==="POST"&&/^launchpad\/(curves|fees|tokenomics)(\/|$)/.test(path))){
          limit("genesis:public",120)
          return send(await tx(db,c=>g.visible(c,path,q,b)))
        }
        return send(await tx(db,async c=>{
          const u=await session(c,token)
          if(req.headers["x-aster-user"]&&req.headers["x-aster-user"]!==u.id)fail(401)
          limit("genesis:"+u.id,60)
          return g.change(c,u,path,method,b)
        }))
      }
      let next: string | undefined;
      const value = await tx(db, async (c) => {
        if (method === "POST" && path === "auth/challenge") {
          limit("auth:" + req.socket.remoteAddress, 25);
          return challenge(c, origin!, b.wallet);
        }
        if (method === "POST" && path === "auth/verify") {
          const result = await login(
            c,
            origin!,
            b,
            req.headers["user-agent"] || "",
            token,
          );
          next = result.token;
          return result.user;
        }
        if (method === "GET" && path.startsWith("files/"))
          return download(
            c,
            token && !q.has("sig") ? (await session(c, token)).id : undefined,
            path.slice(6),
            q,
          );
        const u = await session(c, token);
        if (req.headers["x-aster-user"] && req.headers["x-aster-user"] !== u.id)
          fail(401, "Session changed");
        limit(u.id, 120);
        if(path==="trading/quotes"&&method==="POST"&&features().nexus){limit("quote:"+u.id,12);return (await import("./nexus/quotes.ts")).indicative(b)}
        if(/^trading\/(scanner|risk|strategies|signals|paper|backtests|alerts)(\/|$)/.test(path)){if(!features().nexus)fail(503);return (await import("./nexus/scanner.ts")).privateTrading(c,u.id,path,method,b)}
        if (/^security\/(verification|watchlists|alerts)(\/|$)/.test(path)){
          if(env.FEATURE_SENTINEL!=="true") fail(503);
          limit("security:"+u.id,30);
          return (await import("./sentinel/private.ts")).privateSecurity(c,u.id,path,method,b);
        }
        if (method === "POST" && path === "auth/logout") next = "";
        return resource(
          c,
          u,
          method,
          path,
          q,
          b,
          req.headers["idempotency-key"],
        );
      });
      if (next !== undefined) res.setHeader("Set-Cookie", cookie(next));
      send(value);
    } catch (e: any) {
      if (res.headersSent) {
        res.end();
        return;
      }
      const status =
        e instanceof ZodError
          ? 400
          : ["23503", "23505", "23514"].includes(e.code)
            ? 409
            : [400, 401, 403, 404, 409, 422, 413, 415, 429, 501, 503].includes(
                  e.status,
                )
              ? e.status
              : 503;
      send(
        {
          request,
          error:
            e instanceof ZodError
              ? "Invalid request"
              : status === 409
                ? (req.url?.startsWith("/api/v1/launchpad/") && e.status===409 ? e.message : "Resource conflict")
                : status === 503
                  ? "Service unavailable"
                  : e.message,
        },
        status,
      );
    }
  }
  return Object.assign(handle, {
    stop() {
      clearInterval(reset);
      for (const stream of streams) stream.end();
    },
  });
}
