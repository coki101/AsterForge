import { randomBytes } from "node:crypto";
import { type DB, env, fail } from "./db.ts";
import { seal, unseal } from "./providers.ts";
import { z } from "zod";
const owner = 70378023;
const scope = "studio.github." + owner;
export async function appCredentials(c: DB, needSecret = false) {
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET)
    return {
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      slug: "",
    };
  const row = (
    await c.query(
      "select client_id,encrypted_secret,slug from studio_github_app where singleton",
    )
  ).rows[0];
  if (row)
    return {
      client_id: row.client_id,
      client_secret: needSecret ? unseal(row.encrypted_secret, scope) : "",
      slug: row.slug,
    };
}
export const registrationCookie =
  env.NODE_ENV === "production" ? "__Host-studio-setup" : "studio-setup";
export async function register(c: DB, b: any, origin: string, cookie?: string) {
  if (origin !== new URL(env.SITE_ORIGIN || env.RENDER_EXTERNAL_URL!).origin)
    fail(403);
  if (await appCredentials(c)) return { registered: true };
  if (b.begin === true) {
    const state = randomBytes(32).toString("hex");
    return {
      state,
      manifest: {
        name: "AsterForge Studio " + state.slice(0, 6),
        url: origin,
        description: "Review and export projects to selected repositories.",
        hook_attributes: { active: false },
        redirect_url: origin + "/app/studio/register",
        callback_urls: [origin + "/app/studio/authorize"],
        public: true,
        default_permissions: { contents: "write" },
        default_events: [],
      },
    };
  }
  if (!cookie || cookie !== b.state || !/^[a-f0-9]{64}$/.test(cookie))
    fail(403);
  const code = z
    .string()
    .regex(/^[\w-]{8,180}$/)
    .parse(b.code);
  const response = await fetch(
    "https://api.github.com/app-manifests/" + code + "/conversions",
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "AsterForge-Studio",
      },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!response.ok) fail(400, "Registration expired or already used");
  const app = await response.json();
  if (
    app.owner?.id !== owner ||
    !app.client_id ||
    !app.client_secret ||
    !app.slug ||
    app.html_url !== "https://github.com/apps/" + app.slug
  )
    fail(403, "Only the repository owner can register Studio.");
  await c.query(
    "insert into studio_github_app(app_id,slug,client_id,encrypted_secret) values($1,$2,$3,$4)",
    [app.id, app.slug, app.client_id, seal(app.client_secret, scope)],
  );
  return { registered: true, slug: app.slug };
}
