import { z } from "zod";
import { one, emit, fail, type DB } from "../db.ts";
import { requireRole, address } from "../auth.ts";
import { schema, review } from "./economy.ts";
const uuid = z.string().uuid();
const listing = `select l.id,l.published as plan,l.chain,l.published_at,l.featured,u.wallet,
 (select count(*)::int from genesis_social s where s.launch=l.id and kind='vote') votes,
 (select count(*)::int from genesis_social s where s.launch=l.id and kind='follow') followers
 from genesis_launches l join users u on u.id=l.owner where published is not null and not hidden`;
export async function visible(c: DB, path: string, q: URLSearchParams, b: any) {
  const [, area, key, op] = path.split("/");
  if (area === "tokenomics" || area === "curves") return review(b);
  if (area === "fees") {
    const raw = z.string().regex(/^\d{1,20}$/);
    const gross = BigInt(raw.parse(b.gross)),
      mandatory = BigInt(raw.parse(b.mandatory));
    if (mandatory > gross) fail(422);
    const net = gross - mandatory,
      platform = (net * 6n) / 10n,
      creator = (net * 3n) / 10n;
    return {
      proposalOnly: true,
      platform: String(platform),
      creator: String(creator),
      ecosystem: String(net - platform - creator),
    };
  }
  if ((area === "launches" && key) || area === "token") {
    const row = await one(
      c,
      listing +
        (area === "token"
          ? " and chain->>'network'='mainnet-beta' and chain->>'mint'=$1"
          : " and l.id=$1"),
      [area === "token" ? address.parse(key) : uuid.parse(key)],
    );
    const plan = row.plan;
    if (row.chain?.network === "mainnet-beta") {
      row.assessment = (
        await c.query(
          "select data->'assessment' as a from sentinel_reports where mint=$1 order by observed desc limit 1",
          [row.chain.mint],
        )
      ).rows[0]?.a;
    }
    if (op === "metadata")
      return {
        name: plan.name,
        symbol: plan.symbol,
        description: plan.description,
        image: plan.image,
        external_url: plan.website,
      };
    if (op === "events" || op === "history")
      return (
        await c.query(
          "select kind,created from genesis_log where launch=$1 and kind in ('published','issued','migrated','receipt') order by created desc limit 50",
          [row.id],
        )
      ).rows;
    const comments = (
      await c.query(
        "select c.body,c.created,u.wallet from genesis_comments c join users u on u.id=c.actor where launch=$1 order by created desc limit 50",
        [row.id],
      )
    ).rows;
    return { ...row, review: review(plan), comments };
  }
  const filter =
    key === "graduated"
      ? " and chain->>'migrated'='true'"
      : key === "upcoming"
        ? " and chain is null"
        : key === "featured"
          ? " and featured"
          : "";
  const order =
    key === "trending"
      ? "followers desc,"
      : key === "picks"
        ? "votes desc,"
        : "";
  return (
    await c.query(
      listing +
        filter +
        " and (published->>'name' ilike $1 or published->>'symbol' ilike $1) order by " +
        order +
        "published_at desc,l.id limit 50 offset $2",
      [
        "%" + (q.get("q") || "").slice(0, 60) + "%",
        z.coerce
          .number()
          .int()
          .min(0)
          .max(5000)
          .parse(q.get("offset") || 0),
      ],
    )
  ).rows;
}
export async function change(
  c: DB,
  u: any,
  path: string,
  method: string,
  b: any,
) {
  const [, area, key, op] = path.split("/"),
    get = method === "GET";
  const uid = u.id;
  if (
    ![
      "assets",
      "sources",
      "admin",
      "drafts",
      "launches",
      "reserves",
      "creator",
      "community",
    ].includes(area)
  )
    fail(404);
  if (get && area === "assets")
    return (
      await c.query(
        "select id,name from files join file_contents on file_id=id where owner=$1 and public and mime in ('image/png','image/jpeg','image/webp') and bytes<=1048576 order by created desc limit 50",
        [uid],
      )
    ).rows;
  if (get && area === "sources")
    return (
      await c.query(
        `select p.id,p.title,d.revision as studio,left(coalesce(nullif(f.fields->>'summary',''),f.fields->>'solution'),1000) as description from projects p left join development d on d.project=p.id left join forge_drafts f on f.project=p.id where p.owner=$1 order by p.created desc limit 100`,
        [uid],
      )
    ).rows;
  if (get && area === "admin") {
    requireRole(u, "Moderator");
    return (
      await c.query(
        "select l.id,l.hidden,l.featured,l.published->>'name' as name,s.note from genesis_launches l left join genesis_social s on s.launch=l.id and kind='report' where published is not null order by s.created desc nulls last,l.updated desc limit 100",
      )
    ).rows;
  }
  if (
    get &&
    ((!key && area === "drafts") || (area === "creator" && key === "launches"))
  )
    return (
      await c.query(
        "select id,revision,draft,published_at,chain,updated,(select count(*) from genesis_social where launch=l.id and kind='waitlist') interested from genesis_launches l where owner=$1 order by updated desc limit 100",
        [uid],
      )
    ).rows;
  const id = key ? uuid.parse(key) : undefined;
  if (!id && area !== "drafts") fail(404);
  if (!get && id && area === "admin") {
    requireRole(u, "Moderator");
    const action = z
      .enum(["hide", "restore", "feature", "unfeature"])
      .parse(b.action);
    if (action.includes("feature")) requireRole(u, "Administrator");
    const r = await one(
      c,
      "update genesis_launches set hidden=coalesce($2,hidden),featured=coalesce($3,featured) where id=$1 returning owner",
      [
        id,
        action.includes("feature") ? null : action === "hide",
        action.includes("feature") ? action === "feature" : null,
      ],
    );
    await record(c, id, uid, action, {}, r.owner);
    return { action };
  }
  if (!get && id && area === "community") {
    const r = await one(
      c,
      "select owner from genesis_launches where id=$1 and published is not null and not hidden for share",
      [id],
    );
    const kind = z
      .enum(["vote", "follow", "comment", "waitlist", "report"])
      .parse(b.kind);
    const note = ["comment", "report"].includes(kind)
      ? z.string().trim().min(1).max(500).parse(b.note)
      : "";
    if (kind === "comment")
      await c.query(
        "insert into genesis_comments(launch,actor,body) values($1,$2,$3)",
        [id, uid, note],
      );
    else if (b.remove === true && kind !== "report")
      await c.query(
        "delete from genesis_social where launch=$1 and actor=$2 and kind=$3",
        [id, uid, kind],
      );
    else
      await c.query(
        "insert into genesis_social(launch,actor,kind,note) values($1,$2,$3,$4) on conflict do nothing",
        [id, uid, kind, note],
      );
    if (kind !== "report" && r.owner !== uid)
      await emit(c, r.owner, "genesis.community", { launch: id, kind });
    return { kind };
  }
  const row = id
    ? await one(
        c,
        "select * from genesis_launches where owner=$1 and id=$2" +
          (get ? "" : " for update"),
        [uid, id],
      )
    : null;
  if (get && row) {
    if (op === "history" || op === "events")
      return (
        await c.query(
          "select kind,payload,created from genesis_log where launch=$1 order by created desc limit 50",
          [id],
        )
      ).rows;
    if (area === "reserves")
      return {
        expected: review(row.draft).allocations.helios,
        receipts: (
          await c.query("select * from genesis_receipts where launch=$1", [id])
        ).rows,
      };
    const proof = row.project
      ? (
          await c.query(
            "select checked,evidence from sentinel_proofs where project=$1",
            [row.project],
          )
        ).rows[0]
      : null;
    return { ...row, proof, review: review(row.draft) };
  }
  if (method !== "POST") fail(405);
  if (row && op === "validate") {
    const validation = review(row.draft);
    const evidence = row.project
      ? await (
          await import("../sentinel/private.ts")
        )
          .privateSecurity(
            c,
            uid,
            "security/verification/" + row.project,
            "GET",
            {},
          )
          .catch((err) => {
            if ([409, 404].includes(err.status)) return null;
            throw err;
          })
      : null;
    const issues = ["name", "symbol", "description", "image", "uri"].filter(
      (k) => !row.draft[k],
    );
    return {
      ...validation,
      missing: issues,
      projectEvidence: evidence,
      policy: {
        supply: "fixed SPL",
        mintAuthority: "must revoke",
        freezeAuthority: "must revoke",
        permanentLpTargetBps: 10000,
        creatorTeamBps: row.draft.team * 100,
      },
      status:
        issues.length || !("model" in validation)
          ? "REQUIRES_CHANGES"
          : !evidence
            ? "INSUFFICIENT_DATA"
            : "RESTRICTED",
    };
  }
  if (row && op !== "duplicate" && b.revision !== row.revision)
    fail(409, "Reload latest revision");
  if (row && ["prepare", "reconcile", "verify"].includes(op)) {
    if (
      op === "prepare" &&
      (process.env.GENESIS_ENABLE_DEVNET_PREPARATION !== "true" || process.env.HELIOS_DEVNET_CUSTODY_VERIFIED !== "true")
    )
      fail(
        409,
        "Devnet preparation locked until HELIOS configuration is approved",
      );
    if (op === "prepare") {
      if (!row.project || process.env.FEATURE_SENTINEL !== "true")
        fail(409, "Linked project and SENTINEL review required");
      await (
        await import("../sentinel/private.ts")
      ).privateSecurity(
        c,
        uid,
        "security/verification/" + row.project,
        "GET",
        {},
      );
    }
    return (await import("./chain.ts")).operation(c, row, u.wallet, op, b);
  }
  if (row && ["publish", "withdraw"].includes(op)) {
    const p = row.draft;
    if (
      op === "publish" &&
      (!p.name || !p.symbol || !p.description || b.confirm !== true)
    )
      fail(422, "Confirm the public name, ticker and description");
    const r = await one(
      c,
      "update genesis_launches set published=$2,published_at=case when $2::jsonb is null then null else now() end,revision=revision+1,updated=now() where id=$1 returning *",
      [id, op === "publish" ? { ...p, project: undefined } : null],
    );
    await record(c, row.id, uid, op === "publish" ? "published" : "withdrawn", {
      revision: r.revision,
    });
    return r;
  }
  if (area !== "drafts" || (op && op !== "duplicate")) fail(404);
  const p = schema.parse(op === "duplicate" ? row.draft : b.plan);
  review(p);
  if (p.project)
    await one(c, "select id from projects where owner=$1 and id=$2", [
      uid,
      p.project,
    ]);
  let saved;
  if (!row || op === "duplicate") {
    await c.query("select id from users where id=$1 for update", [uid]);
    if (
      (
        await one(
          c,
          "select count(*)::int as n from genesis_launches where owner=$1",
          [uid],
        )
      ).n >= 100
    )
      fail(409, "Workspace limit reached");
    saved = await one(
      c,
      "insert into genesis_launches(owner,project,draft) values($1,$2,$3) returning *",
      [uid, p.project, p],
    );
  } else {
    if (row.chain) fail(409, "Verified launch is immutable");
    saved = await one(
      c,
      "update genesis_launches set project=$2,draft=$3,revision=revision+1,updated=now() where id=$1 returning *",
      [id, p.project, p],
    );
  }
  await record(c, saved.id, uid, "saved", {
    revision: saved.revision,
    plan: p,
  });
  return saved;
}
export async function record(
  c: DB,
  id: string,
  actor: string,
  kind: string,
  payload: object,
  owner = actor,
) {
  await c.query(
    "insert into genesis_log(launch,actor,kind,payload) values($1,$2,$3,$4)",
    [id, actor, kind, payload],
  );
  await emit(c, owner, "genesis." + kind, { launch: id, kind });
}
