import { createServer } from "node:http";
import { pool } from "./core/db.ts";
import { api } from "./core/api.ts";
import { identity } from "../../src/asterforge/public-config.ts";

const env = process.env;
const site = env.SITE_ORIGIN || env.RENDER_EXTERNAL_URL || identity.domain;
const configured = !!env.DATABASE_URL && env.SESSION_SECRET?.length >= 32;
const db = configured ? pool() : null;
const handle = api(db, new URL(site).origin);
export function serve(req,res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options","nosniff");
  if (!req.url?.startsWith("/api/v1/")) {
    res.writeHead(404);
    return res.end("{}");
  }
  return handle(req,res);
}
if (import.meta.main) {
  const server = createServer(serve);
  server.listen(Number(env.PORT || 8787), "127.0.0.1");
  process.once("SIGTERM", () => {
    handle.stop();
    server.close(() => db?.end());
  });
}
