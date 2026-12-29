import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import { type DB, fail, env, one } from "./db.ts";
import { seal, unseal } from "./providers.ts";
import { studioReady } from "./studio.ts";
import { privateEngine } from "../engine.ts";

export async function delegated(c: DB, u: any, action: string, b: any) {
  const device = u.id + ":" + u.device;
  if (action === "shell") {
    if (!studioReady() || b.approved !== true)
      fail(403, "Remote isolation is required");
    const { remote_id } = await one(
      c,
      `select r.remote_id from remote_jobs r join development_jobs j on j.id=r.id and j.project=r.project
 where r.owner=$1 and r.id=$2 and r.project=$3 and r.remote_id is not null and r.status in ('finished','paused','idle') and j.remote`,
      [
        u.id,
        z.string().uuid().parse(b.job),
        z.string().uuid().parse(b.project),
      ],
    );
    const command = z.string().trim().min(1).max(1200).parse(b.command);
    const engine = privateEngine({
      ...env,
      AGENT_SERVER_URL: env.OPENHANDS_SERVER_URL,
      AGENT_SERVER_KEY: env.OPENHANDS_API_KEY,
    });
    const terminal = engine.terminal(remote_id);
    try {
      const output = await terminal.executeCommand(command, "/workspace", 7);
      return {
        stdout: output.stdout?.slice(0, 20000),
        stderr: output.stderr?.slice(0, 10000),
        exit: output.exit_code,
      };
    } finally {
      terminal.close();
      engine.close();
    }
  }
  const app = await (
    await import("./github-app.ts")
  ).appCredentials(c, action === "exchange");
  if (!app) fail(503);
  const { client_id, client_secret } = app;
  const redirect_uri = new URL(
    "/app/studio/authorize",
    env.SITE_ORIGIN || env.RENDER_EXTERNAL_URL,
  ).href;
  if (action === "authorize") {
    const state = randomBytes(32).toString("base64url"),
      verifier = randomBytes(48).toString("base64url");
    const code_challenge = createHash("sha256")
      .update(verifier)
      .digest("base64url");
    await c.query(
      "insert into credentials(owner,provider,cipher) values($1,'studio-pkce',$2) on conflict(owner,provider) do update set cipher=excluded.cipher",
      [
        u.id,
        seal(
          JSON.stringify({
            state,
            verifier,
            expires: Date.now() + 600000,
            project: z.string().uuid().parse(b.project),
          }),
          device,
        ),
      ],
    );
    return {
      url:
        "https://github.com/login/oauth/authorize?" +
        new URLSearchParams({
          client_id,
          redirect_uri,
          code_challenge,
          code_challenge_method: "S256",
          state,
        }),
    };
  }
  if (action === "exchange") {
    const { cipher } = await one(
      c,
      "delete from credentials where owner=$1 and provider='studio-pkce' returning cipher",
      [u.id],
    );
    const saved = JSON.parse(unseal(cipher, device));
    if (saved.state !== b.state || saved.expires < Date.now()) fail(403);
    const r = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      redirect: "error",
      headers: { Accept: "application/json" },
      body: new URLSearchParams({
        client_id,
        client_secret,
        code: z.string().min(1).max(300).parse(b.code),
        redirect_uri,
        code_verifier: saved.verifier,
      }),
      signal: AbortSignal.timeout(7000),
    });
    const data = await r.json();
    if (
      !r.ok ||
      !data.access_token ||
      data.token_type?.toLowerCase() !== "bearer"
    )
      fail(403, "GitHub authorization failed");
    return { token: data.access_token, project: saved.project };
  }
  fail(404);
}
