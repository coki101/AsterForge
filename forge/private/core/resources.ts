import { enabled } from "./features.ts";
import { engines } from "./engines.ts";
import { modules } from "./registry.ts";
import { organizations } from "./organizations.ts";
import { append, revisions } from "./domain.ts";
import { z } from "zod";
import { emit, one, fail, updateProfile, env, type DB } from "./db.ts";
import { id, requireRole } from "./auth.ts";
import { provider, seal } from "./providers.ts";
import { access, network, read, prepare, signature } from "./solana.ts";
import { enqueue, control } from "./runs.ts";
import { upload, download, folderName } from "./storage.ts";
const title = z.string().trim().min(1).max(120);
const integer = z.string().regex(/^\d{1,18}$/);
const tables = [
  "projects",
  "runs",
  "tasks",
  "messages",
  "conversations",
  "files",
  "notifications",
  "events",
  "usage",
  "transactions",
] as const;
const preferences = z
  .object({
    motion: z.boolean().optional(),
    theme: z.enum(["system", "dark", "light"]).optional(),
    language: z.string().max(10).optional(),
    notifications: z.boolean().optional(),
    private: z.boolean().optional(),
  })
  .strict();
export async function events(c: DB, owner: string, after: string) {
  return (
    await c.query(
      "select * from events where owner=$1 and id>$2 order by id limit 100",
      [owner, integer.parse(after)],
    )
  ).rows;
}
export async function resource(
  c: DB,
  u: any,
  method: string,
  path: string,
  q: URLSearchParams,
  b: any,
  request: unknown,
) {
  const owner = u.id,
    [group, key, action] = path.split("/"),
    route = method + " " + path;
  if (group === "admin")
    return (await import("./admin.ts")).admin(c, u, path, method, b);
  if (["organizations", "roles"].includes(group))
    return organizations(c, u, method, path, b);
  if (route === "DELETE auth/others")
    return {
      revoked: (
        await c.query("delete from sessions where owner=$1 and id<>$2", [
          owner,
          u.device,
        ])
      ).rowCount,
    };
  if (route === "GET account/export") {
    return one(
      c,
      `select id,wallet,roles,profile,preferences,created,active,
      (select jsonb_agg(jsonb_build_object('id',id,'name',name,'folder',folder,'revision',revision,'bytes',bytes,'created',created)) from files where owner=$1) files,
      (select jsonb_agg(jsonb_build_object('id',id,'title',title)) from projects where owner=$1) projects,
      (select requested from account_requests where owner=$1 and cancelled is null) deletion_requested
      from users where id=$1`,
      [owner],
    );
  }
  if (path === "account/deletion" && ["POST", "DELETE"].includes(method)) {
    if (b.confirm !== u.wallet) fail(400);
    const row = await one(
      c,
      method === "POST"
        ? "insert into account_requests(owner) values($1) on conflict(owner) do update set requested=now(),cancelled=null where account_requests.cancelled is not null returning requested"
        : "update account_requests set cancelled=now() where owner=$1 and cancelled is null returning cancelled",
      [owner],
    );
    await c.query("insert into audit_logs(owner,action) values($1,$2)", [
      owner,
      method === "POST"
        ? "account.deletion_requested"
        : "account.deletion_cancelled",
    ]);
    return row;
  }
  if (group === "files" && method === "PATCH" && typeof b.trash === "boolean") {
    const row = await one(
      c,
      "update files set public=false,trashed=case when $3 then now() else null end where id=$1 and owner=$2 returning *",
      [id.parse(key), owner, b.trash],
    );
    if (b.trash)
      await c.query(
        "update users set profile=profile-'avatar' where id=$1 and profile->>'avatar'=$2",
        [owner, row.id],
      );
    return row;
  }
  if (group === "files" && method === "PATCH" && typeof b.folder === "string")
    return one(
      c,
      "update files set folder=$3 where id=$1 and owner=$2 and trashed is null returning *",
      [id.parse(key), owner, folderName.parse(b.folder)],
    );
  if (group === "files" && method === "PATCH" && typeof b.public === "boolean")
    return one(
      c,
      "update files set public=$3 where id=$1 and owner=$2 and trashed is null returning *",
      [id.parse(key), owner, b.public],
    );
  if (group === "files" && method === "PATCH")
    return one(
      c,
      "update files set name=$3 where id=$1 and owner=$2 returning *",
      [
        id.parse(key),
        owner,
        z
          .string()
          .regex(/^[\w .-]{1,120}$/)
          .parse(b.name),
      ],
    );
  if (modules.some((m) => m === group)) {
    if (!enabled(group)) fail(503);
    const restricted = env.AFORGE_HOLDER_FEATURES?.split(",") || [];
    if (
      (restricted.includes(group) ||
        restricted.includes(path) ||
        (["forge/ask", "forge/plan", "forge/dev/generate"].includes(path) &&
          restricted.includes("runs"))) &&
      !(await access(u.wallet, u.roles)).levels.includes("HOLDER")
    )
      fail(403, "Holder access required");
    return engines(c, u, method, path, b, q, request);
  }
  switch (route) {
    case "GET runs/partials":
      return (
        await c.query(
          "select id,run,partial_text from tasks where owner=$1 and partial_text<>'' order by created desc limit 50",
          [owner],
        )
      ).rows;
    case "GET users":
    case "GET auth/session":
      return u;
    case "GET wallets":
      return { address: u.wallet };
    case "GET wallets/access":
      return access(u.wallet, u.roles);
    case "GET wallets/read":
      return read(
        network.parse(q.get("network") || env.SOLANA_NETWORK || "devnet"),
        q.get("kind") || "balance",
        q.get("key") || u.wallet,
      );
    case "POST wallets/prepare":
      return prepare(u.wallet, b);
    case "POST wallets/track": {
      const n = network.parse(b.network),
        sig = signature.parse(b.signature);
      const t = await one(
        c,
        "insert into transactions(owner,network,signature) values($1,$2,$3) on conflict(owner,network,signature) do update set signature=excluded.signature returning *",
        [owner, n, sig],
      );
      return t;
    }
    case "GET profiles":
      return {
        profile: u.profile,
        followers: (
          await one(c, "select count(*) n from followers where owner=$1", [
            owner,
          ])
        ).n,
      };
    case "PUT profiles": {
      if (b.avatar)
        await one(
          c,
          "select id from files where id=$1 and owner=$2 and trashed is null and mime like 'image/%'",
          [id.parse(b.avatar), owner],
        );
      return (await updateProfile(c, owner, b))[0];
    }
    case "GET settings":
      return u.preferences;
    case "PATCH settings":
      return one(
        c,
        "update users set preferences=preferences||$2::jsonb where id=$1 returning preferences",
        [owner, preferences.parse(b)],
      );
    case "GET auth/devices":
      return (
        await c.query(
          "select id,device,expires from sessions where owner=$1 and expires>now()",
          [owner],
        )
      ).rows;
    case "POST auth/logout": {
      await c.query("delete from sessions where id=$1", [u.device]);
      await emit(c, owner, "wallet.disconnected", {});
      return { signedOut: true };
    }
    case "POST projects": {
      const row = await one(
        c,
        "insert into projects(owner,title,body) values($1,$2,$3) returning *",
        [
          owner,
          title.parse(b.title),
          {
            description: z
              .string()
              .max(4000)
              .parse(b.description || ""),
          },
        ],
      );
      await c.query(
        "update users set roles=array_append(roles,'Creator') where id=$1 and not ('Creator'=any(roles))",
        [owner],
      );
      await append(c, row.owner, {
        kind: "project_versions",
        key: "project",
        project: row.id,
        body: { title: row.title, ...row.body },
      });
      await emit(c, owner, "project.created", { id: row.id }, row.id);
      return row;
    }
    case "POST conversations":
      return one(
        c,
        "insert into conversations(owner,title,project) values($1,$2,$3) returning *",
        [owner, title.parse(b.title), id.optional().parse(b.project)],
      );
    case "POST messages":
      return one(
        c,
        `insert into messages(owner,conversation,role,content,attachment) select owner,id,'user',$3,$4 from conversations where owner=$1 and id=$2 and not archived returning *`,
        [
          owner,
          id.parse(b.conversation),
          z.string().trim().min(1).max(8000).parse(b.content),
          id.optional().parse(b.attachment),
        ],
      );
    case "POST runs": {
      const flags = new Set(env.AFORGE_HOLDER_FEATURES?.split(",") || []);
      if (
        Array.isArray(b.steps) &&
        b.steps.some((step: any) =>
          flags.has(
            step?.action === "inspect"
              ? "security"
              : step?.action === "snapshot"
                ? "markets"
                : "runs",
          ),
        ) &&
        !(await access(u.wallet, u.roles)).levels.includes("HOLDER")
      )
        fail(403, "Holder access required");
      if (
        env.AFORGE_HOLDER_FEATURES?.split(",").includes("runs") &&
        !(await access(u.wallet, u.roles)).levels.includes("HOLDER")
      )
        fail(403, "Holder access required");
      return enqueue(c, owner, b, request);
    }
    case "POST files":
      return upload(c, owner, b);
    case "GET events":
      return events(c, owner, q.get("after") || "0");
    case "GET system/metrics":
      requireRole(u, "Administrator", "System");
      return (await c.query("select status,count(*) from runs group by status"))
        .rows;
    case "GET providers/github": {
      const response = await fetch(
        "https://api.github.com/repos/coki101/AsterForge",
        {
          signal: AbortSignal.timeout(6000),
          redirect: "error",
          headers: env.GITHUB_TOKEN
            ? { Authorization: "Bearer " + env.GITHUB_TOKEN }
            : {},
        },
      );
      if (!response.ok) fail(503, "GitHub unavailable");
      const { full_name, html_url, default_branch, pushed_at } =
        await response.json();
      return { full_name, html_url, default_branch, pushed_at };
    }
  }
  if (group === "auth" && key === "devices" && method === "DELETE")
    return one(
      c,
      "delete from sessions where owner=$1 and id=$2 returning id",
      [owner, id.parse(action)],
    );
  if (group === "providers" && key && method === "PUT") {
    const p = provider.parse(key);
    if (p === "local") fail(400);
    if (p === "ollama") fail();
    return one(
      c,
      "insert into credentials values($1,$2,$3) on conflict(owner,provider) do update set cipher=excluded.cipher returning provider",
      [
        owner,
        p,
        seal(z.string().min(8).max(4096).parse(b.key), owner + ":" + p),
      ],
    );
  }
  if (group === "providers" && method === "DELETE")
    return one(
      c,
      "delete from credentials where owner=$1 and provider=$2 returning provider",
      [owner, provider.parse(key)],
    );
  if (group === "profiles" && key && action === "follow" && method === "DELETE")
    return one(
      c,
      "delete from followers where owner=$1 and follower=$2 returning owner",
      [id.parse(key), owner],
    );
  if (group === "profiles" && key) {
    const person = await one(
      c,
      "select id,profile from users where id=$1 and profile->>'public'='true'",
      [id.parse(key)],
    );
    if (action === "follow" && method === "POST")
      return one(
        c,
        "insert into followers values($1,$2) on conflict(owner,follower) do update set follower=excluded.follower returning owner",
        [person.id, owner],
      );
    if (method === "GET") return person;
  }
  if (group === "files" && key && method === "DELETE")
    return download(c, owner, key, q, true);
  if (
    group === "runs" &&
    method === "POST" &&
    ["pause", "cancel", "resume", "approve", "input"].includes(action)
  )
    return control(
      c,
      owner,
      id.parse(key),
      action,
      action === "input"
        ? z.string().trim().min(1).max(2000).parse(b.answer)
        : undefined,
    );
  if (group === "notifications" && method === "PATCH")
    return one(
      c,
      "update notifications set seen=true where owner=$1 and id=$2 returning *",
      [owner, integer.parse(key)],
    );
  if (group === "conversations" && key) {
    const args = [owner, id.parse(key)];
    if (method === "DELETE") {
      await one(
        c,
        "select id from conversations where owner=$1 and id=$2 for update",
        args,
      );
      if (
        (
          await c.query(
            "select id from runs where conversation=$1 and finished is null",
            [key],
          )
        ).rowCount
      )
        fail(409, "Cancel active runs first");
      await c.query(
        "delete from records where owner=$1 and kind='agent_memory' and split_part(key,':',2) in (select t.id::text from tasks t join runs r on t.run=r.id where r.conversation=$2)",
        args,
      );
      await c.query(
        "delete from events where owner=$1 and type='agent.delta' and correlation in(select id from runs where conversation=$2)",
        args,
      );
      return one(
        c,
        "delete from conversations where owner=$1 and id=$2 returning id",
        args,
      );
    }
    if (method === "PATCH")
      return one(
        c,
        "update conversations set title=coalesce($3,title),archived=coalesce($4,archived) where owner=$1 and id=$2 returning *",
        [
          ...args,
          title.optional().parse(b.title),
          z.boolean().optional().parse(b.archived),
        ],
      );
    if (method === "GET" && action === "export")
      return {
        conversation: await one(
          c,
          "select * from conversations where owner=$1 and id=$2",
          args,
        ),
        messages: (
          await c.query(
            "select * from messages where owner=$1 and conversation=$2 order by id",
            args,
          )
        ).rows,
      };
  }
  if (group === "projects" && key) {
    const args = [owner, id.parse(key)];
    if (method === "GET" && !action)
      return one(
        c,
        "select * from projects where id=$2 and (owner=$1 or exists(select from members where project=$2 and member=$1) or exists(select from organization_projects l join organization_members m on l.org=m.org where l.project=$2 and m.member=$1 and m.accepted))",
        args,
      );
    if (method === "GET" && action === "versions")
      return revisions(c, owner, "project_versions", "project", id.parse(key));
    if (method === "POST" && action === "members")
      return one(
        c,
        "insert into members select id,$3,'Contributor' from projects where owner=$1 and id=$2 returning *",
        [...args, id.parse(b.member)],
      );
    if (method === "PATCH") {
      const row = await one(
        c,
        "update projects set title=$3 where id=$2 and (owner=$1 or exists(select from organization_projects l join organization_members m on l.org=m.org where l.project=$2 and m.member=$1 and m.accepted and (m.role in ('Editor','Admin','Manager') or exists(select from team_members tm join team_editors te using(org,team) where tm.org=l.org and tm.member=$1 and te.project=l.project)))) returning *",
        [...args, title.parse(b.title)],
      );
      await append(c, row.owner, {
        kind: "project_versions",
        key: "project",
        project: row.id,
        body: { title: row.title, ...row.body },
      });
      await emit(c, row.owner, "project.updated", { id: key }, key);
      return row;
    }
  }
  if (method !== "GET" || action) fail(404);
  const table = z.enum(tables).parse(group === "jobs" ? "tasks" : group);
  if (key)
    return one(c, "select * from " + table + " where owner=$1 and id=$2", [
      owner,
      ["messages", "notifications", "usage"].includes(table)
        ? integer.parse(key)
        : id.parse(key),
    ]);
  const args: unknown[] = [owner];
  let sql = "select * from " + table + " where owner=$1";
  for (const [field, allowed] of Object.entries({
    conversation: ["messages"],
    run: ["tasks", "messages", "usage"],
    project: ["runs", "conversations"],
    status: ["runs", "tasks", "transactions"],
    agent: ["runs"],
  })) {
    if (q.has(field) && allowed.includes(table))
      sql +=
        " and " +
        field +
        "=$" +
        args.push(
          ["agent", "status"].includes(field)
            ? title.parse(q.get(field))
            : id.parse(q.get(field)),
        );
  }
  const dir = q.get("sort") === "asc" ? " asc" : " desc";
  return (
    await c.query(
      sql +
        " order by created" +
        dir +
        ",id" +
        dir +
        " limit $" +
        args.push(
          z.coerce
            .number()
            .int()
            .min(1)
            .max(100)
            .parse(q.get("limit") || 40),
        ) +
        " offset $" +
        args.push(
          z.coerce
            .number()
            .int()
            .min(0)
            .max(10000)
            .parse(q.get("offset") || 0),
        ),
      args,
    )
  ).rows;
}
