import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { parseDraft, type API, type Agent, type Run } from "../contract.ts";
export const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function start(port = 4180) {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    url.pathname.length < 2 ||
    url.search ||
    url.hash
  )
    throw Error("Invalid DATABASE_URL");
  const db = new Pool({
    connectionString: url.href,
    max: 4,
    connectionTimeoutMillis: 5000,
    ssl: ["localhost", "127.0.0.1"].includes(url.hostname)
      ? false
      : { rejectUnauthorized: true },
  });
  await db.query(await readFile(new URL("./001.sql", import.meta.url), "utf8"));
  const server = createServer(async (req, res) => {
    res.setHeader("content-type", "application/json");
    res.setHeader("cache-control", "no-store");
    function send(status: number, data: API[keyof API] | { error: string }) {
      res.writeHead(status);
      res.end(JSON.stringify(data));
    }
    const fail = (status: number, error: string) => send(status, { error });
    try {
      const token = /^Bearer ([a-f0-9]{64})$/.exec(
        req.headers.authorization ?? "",
      )?.[1];
      if (!token) return fail(401, "Unauthorized");
      const user = (
        await db.query<{ id: string }>(
          "SELECT id FROM forge_users WHERE digest=$1 AND revoked_at IS NULL",
          [hash(token)],
        )
      ).rows[0];
      if (!user) return fail(401, "Unauthorized");
      const route = req.method + " " + req.url;
      if (route === "GET /me") return send(200, user);
      if (route === "GET /agents")
        return send(
          200,
          (
            await db.query<Agent>(
              "SELECT id,role,goal,format FROM forge_agents WHERE owner=$1 ORDER BY created_at DESC",
              [user.id],
            )
          ).rows,
        );
      if (route === "GET /runs")
        return send(
          200,
          (
            await db.query<Run>(
              "SELECT id,agent_id,created_at,status FROM forge_runs WHERE owner=$1 ORDER BY created_at DESC",
              [user.id],
            )
          ).rows,
        );
      if (route !== "POST /agents" && route !== "POST /runs")
        return fail(404, "Not found");
      if (req.headers["content-type"]?.split(";")[0] !== "application/json")
        return fail(415, "JSON required");
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 8192) return fail(413, "Too large");
        chunks.push(chunk);
      }
      let input;
      try {
        input = JSON.parse(Buffer.concat(chunks).toString());
      } catch {
        return fail(400, "Invalid JSON");
      }
      if (route === "POST /agents") {
        let draft;
        try {
          draft = parseDraft(input);
        } catch {
          return fail(400, "Invalid draft");
        }
        const { role, goal, format } = draft;
        return send(
          201,
          (
            await db.query<Agent>(
              "INSERT INTO forge_agents(owner,role,goal,format) VALUES ($1,$2,$3,$4) RETURNING id,role,goal,format",
              [user.id, role, goal, format],
            )
          ).rows[0],
        );
      }
      if (
        typeof input?.agent_id !== "string" ||
        !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.agent_id)
      )
        return fail(400, "Invalid agent");
      if (
        !(
          await db.query(
            "SELECT 1 FROM forge_agents WHERE owner=$1 AND id=$2",
            [user.id, input.agent_id],
          )
        ).rowCount
      )
        return fail(404, "Not found");
      // Do not accept work until an isolated worker can claim it.
      return fail(503, "Execution unavailable");
    } catch {
      return fail(500, "Internal error");
    }
  });
  server.listen(port, "127.0.0.1");
  return { server, db };
}
if (import.meta.main) await start();
