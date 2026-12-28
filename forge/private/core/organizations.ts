import { z } from "zod";
import { id, address, requireRole } from "./auth.ts";
import { type DB, one, fail, emit } from "./db.ts";
const name = z.string().trim().min(1).max(100);
const role = z.enum(["Viewer", "Editor", "Moderator", "Admin"]);
export async function organizations(
  c: DB,
  user: any,
  method: string,
  path: string,
  b: any,
) {
  const actor = user.id,
    [area, key, op, target] = path.split("/");
  if (area === "roles") {
    requireRole(user, "Administrator");
    if (method === "GET")
      return (
        await c.query(
          "select id,wallet,roles from users order by active desc limit 100",
        )
      ).rows;
    if (method !== "PUT" || actor === key?.toLowerCase()) fail(403);
    await c.query("select pg_advisory_xact_lock(834007)");
    const fresh = await one(
      c,
      "select roles from users where id=$1 for update",
      [actor],
    );
    requireRole(fresh, "Administrator");
    const grant = z
      .enum(["Creator", "Contributor", "Moderator", "Administrator"])
      .parse(b.role);
    const add = z.boolean().parse(b.grant);
    const row = await one(
      c,
      "update users set roles=case when $3 then array_append(array_remove(roles,$2),$2) else array_remove(roles,$2) end where id=$1 and not ('System'=any(roles)) returning id,roles",
      [id.parse(key), grant, add],
    );
    await c.query(
      "insert into audit_logs(owner,action,resource) values($1,$2,$3)",
      [actor, (add ? "grant." : "revoke.") + grant, key],
    );
    await emit(c, key, "roles.changed", { role: grant, add });
    return row;
  }
  if (!key) {
    if (method === "GET")
      return (
        await c.query(
          `select o.*,case when o.owner=$1 then 'Owner' else m.role end role, (o.owner=$1 or m.accepted) accepted from organizations o left join organization_members m on m.org=o.id and m.member=$1 where o.owner=$1 or m.accepted or m.expires>now() order by o.created desc`,
          [actor],
        )
      ).rows;
    if (method === "POST")
      return one(
        c,
        "insert into organizations(owner,name) values($1,$2) returning *",
        [actor, name.parse(b.name)],
      );
    fail(404);
  }
  const org = await one(
    c,
    "select * from organizations where id=$1 for update",
    [id.parse(key)],
  );
  const owner = actor === org.owner;
  const member = (
    await c.query(
      "select * from organization_members where org=$1 and member=$2",
      [key, actor],
    )
  ).rows[0];
  if (method === "POST" && op === "accept")
    return one(
      c,
      "update organization_members set accepted=true where org=$1 and member=$2 and expires>now() and not accepted returning *",
      [key, actor],
    );
  if (method === "DELETE" && op === "leave")
    return one(
      c,
      "delete from organization_members where org=$1 and member=$2 returning member",
      [key, actor],
    );
  if (!owner && !member?.accepted) fail(403);
  const admin = owner || member.role === "Admin";
  if (method === "GET")
    return {
      members: (
        await c.query(
          "select m.member,m.role,m.accepted,m.expires,u.wallet from organization_members m join users u on u.id=m.member where m.org=$1 and (m.accepted or $2)",
          [key, admin],
        )
      ).rows,
      projects: (
        await c.query(
          "select p.id,p.title from projects p join organization_projects l on l.project=p.id where l.org=$1",
          [key],
        )
      ).rows,
    };
  if (!admin) fail(403);
  await c.query(
    "insert into audit_logs(owner,action,resource) values($1,$2,$3)",
    [actor, "org." + method + "." + (op || "settings"), key],
  );
  if (op === "members") {
    const who = target
      ? id.parse(target)
      : (
          await one(c, "select id from users where wallet=$1", [
            address.parse(b.wallet),
          ])
        ).id;
    if (who.toLowerCase() === actor || who.toLowerCase() === org.owner)
      fail(403);
    const prior = (
      await c.query(
        "select role from organization_members where org=$1 and member=$2",
        [key, who],
      )
    ).rows[0];
    if (!owner && (prior?.role === "Admin" || b.role === "Admin")) fail(403);
    if (method === "DELETE")
      return one(
        c,
        "delete from organization_members where org=$1 and member=$2 returning member",
        [key, who],
      );
    if (method !== "PUT") fail(404);
    const row = await one(
      c,
      `insert into organization_members(org,member,role,invited_by) values($1,$2,$3,$4) on conflict(org,member) do update set role=excluded.role,invited_by=$4,expires=excluded.expires returning *`,
      [key, who, role.parse(b.role), actor],
    );
    await emit(
      c,
      who,
      row.accepted ? "organization.role" : "organization.invitation",
      { org: key, role: row.role },
    );
    return row;
  }
  if (!owner) fail(403);
  if (op === "projects") {
    if (method === "DELETE")
      return one(
        c,
        "delete from organization_projects where org=$1 and project=$2 returning project",
        [key, id.parse(target)],
      );
    if (method === "PUT")
      return one(
        c,
        "insert into organization_projects select $1,id from projects where owner=$2 and id=$3 returning *",
        [key, actor, id.parse(target)],
      );
  }
  if (!op && method === "PATCH")
    return one(c, "update organizations set name=$2 where id=$1 returning *", [
      key,
      name.parse(b.name),
    ]);
  if (!op && method === "DELETE")
    return one(
      c,
      "delete from organizations where id=$1 and name=$2 returning id",
      [key, name.parse(b.name)],
    );
  fail(404);
}
