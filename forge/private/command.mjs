import { Issue, targetFor } from "./evidence.mjs";
const categories = [
  "Information",
  "Completed",
  "Error",
  "Automation",
  "Security",
  "Services",
];
let cache,
  expires = 0;
async function probe(url, body) {
  try {
    const r = await fetch(url, {
      signal: AbortSignal.timeout(4200),
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "AsterForge-status",
      },
      ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    });
    if (!r.ok) {
      await r.body?.cancel();
      return "Degraded";
    }
    const data = await r.json();
    return (body ? data.result === "ok" : data.rate)
      ? "Operational"
      : "Degraded";
  } catch {
    return "Offline";
  }
}
function probes() {
  if (Date.now() > expires) {
    expires = Date.now() + 180000;
    cache = Promise.all([
      probe("https://api.github.com/rate_limit"),
      probe("https://api.mainnet-beta.solana.com", {
        jsonrpc: "2.0",
        id: 1,
        method: "getHealth",
      }),
    ]);
  }
  return cache;
}
export async function command({
  path,
  post,
  b,
  owner,
  rows,
  one,
  requireValue,
  id,
  config,
  state,
}) {
  const page = b.page ?? 0;
  requireValue(Number.isInteger(page) && page >= 0 && page < 100000);
  const offset = page * 24;
  if (path === "/command" && !post) {
    const profile = await one(
      "select name,preferences from accounts where id=$1",
      [owner],
    );
    const totals = await one(
      `select
 (select count(distinct agent)::int from versions v where owner=$1 and not exists(select from retired r where (r.owner,r.agent)=(v.owner,v.agent))) agents,
 (select count(*)::int from plans where owner=$1 and not paused) scheduled,
 count(*) filter(where status in ('queued','running','awaiting_approval'))::int active,
 count(*) filter(where status='completed')::int completed,count(*) filter(where status='failed')::int failed,
 (select count(*)::int from inbox where owner=$1 and not seen and not (category=any($2::text[]))) unread
 from jobs where owner=$1`,
      [owner, profile.preferences.muted || []],
    );
    return {
      ...profile,
      totals,
      state,
      recent: await rows(
        "select * from inbox where owner=$1 order by seq desc limit 6",
        [owner],
      ),
    };
  }
  requireValue(post);
  if (path === "/command/services") {
    const [github, solana] = await probes();
    const services = {
      GitHub: github,
      "Solana RPC": solana,
      SmolLM2: state.model
        ? "Operational"
        : state.modelState === "loading"
          ? "Degraded"
          : "Not configured",
      QuickJS: state.sandbox ? "Operational" : "Not configured",
    };
    await rows(
      `with changed as (update accounts set preferences=jsonb_set(preferences,'{health}',$2::jsonb) where id=$1 and preferences->'health' is distinct from $2::jsonb returning id)
 insert into inbox(owner,category,label,destination) select id,'Services','Service snapshot updated','integrations' from changed`,
      [owner, services],
    );
    return services;
  }
  if (path === "/command/preferences") {
    requireValue(
      typeof b.compact === "boolean" &&
        Array.isArray(b.muted) &&
        b.muted.length <= 6 &&
        b.muted.every((c) => categories.includes(c)),
    );
    return one(
      "update accounts set preferences=preferences||$2::jsonb where id=$1 returning preferences",
      [owner, { compact: b.compact, muted: b.muted }],
    );
  }
  if (path === "/command/read") {
    requireValue(b.seq === "all" || /^\d{1,18}$/.test(b.seq));
    return rows(
      "update inbox set seen=true where owner=$1 and not seen and ($2::bigint is null or seq=$2)",
      [owner, b.seq === "all" ? null : b.seq],
    );
  }
  if (path === "/command/inbox") {
    return rows(
      "select * from inbox where owner=$1 and ($2::text is null or category=$2) order by seq desc limit 25 offset $3",
      [owner, b.category || null, offset],
    );
  }
  if (path === "/command/activity") {
    const start = new Date(b.start),
      end = new Date(b.end);
    requireValue(end > start && end - start <= 366 * 86400000);
    return rows(
      `select floor(extract(epoch from (j.created-$2::timestamptz))*12/extract(epoch from ($3::timestamptz-$2::timestamptz)))::int bucket,status,count(*)::int n,
 round(avg(extract(epoch from (finish.at-started)))::numeric,2) seconds
 from jobs j left join lateral (select at from events where job=j.id and action=j.status order by seq desc limit 1) finish on true
 where owner=$1 and created>=$2 and created<$3 and status in ('completed','failed','cancelled') group by 1,2`,
      [owner, start, end],
    );
  }
  if (path === "/command/agents") {
    requireValue(!b.agent || id(b.agent));
    return rows(
      `with latest as (select distinct on(agent) agent,config,version,min(created) over(partition by agent) created from versions v where owner=$1 and not exists(select from retired r where r.owner=$1 and r.agent=v.agent) order by agent,version desc)
 select l.*,p.paused,p.due,j.last,j.completed from latest l left join plans p on p.owner=$1 and p.agent=l.agent
 cross join lateral (select max(created) last,count(*) filter(where status='completed')::int completed from jobs where owner=$1 and agent=l.agent) j
 where ($2::uuid is null or l.agent=$2) order by l.created desc,l.agent limit 25 offset $3`,
      [owner, b.agent || null, offset],
    );
  }
  if (path === "/command/versions") {
    requireValue(id(b.agent));
    return rows(
      "select config,version,created from versions where owner=$1 and agent=$2 and not exists(select from retired where owner=$1 and agent=$2) order by version desc limit 25 offset $3",
      [owner, b.agent, offset],
    );
  }
  if (path === "/command/delete") {
    requireValue(id(b.agent) && Number.isInteger(b.version));
    const result = await rows(
      `with removed as (insert into retired select $1,$2 where (select max(version) from versions where owner=$1 and agent=$2)=$3 and not exists(select from jobs where owner=$1 and agent=$2 and status in ('queued','running','awaiting_approval')) on conflict do nothing returning *),
 clear as (delete from plans using removed where (plans.owner,plans.agent)=(removed.owner,removed.agent))
 select agent from removed`,
      [owner, b.agent, b.version],
    );
    requireValue(
      result.length,
      "Agent missing, changed or still running.",
      409,
    );
    return {};
  }
  if (path === "/command/validate") {
    targetFor(config(b));
    return {};
  }
  if (path === "/command/search") {
    requireValue(
      typeof b.q === "string" &&
        b.q.length <= 120 &&
        (!b.agent || id(b.agent)) &&
        ["", "Agents", "Missions", "Reports", "Sources", "Active"].includes(
          b.kind,
        ),
    );
    return rows(
      `with hits as (
 select 'Agents' kind,agent id,config->>'name' title,config->>'role' detail,created,config::text hay from
 (select distinct on(agent) * from versions v where owner=$1 and not exists(select from retired r where r.owner=$1 and r.agent=v.agent) order by agent,version desc) a
 union all
 select x.kind,j.id,v.config->>'name',j.status||' · '||(v.config->>'target'),j.created,
 case x.kind when 'Reports' then (j.result-'diff')::text||coalesce(j.analysis,'') when 'Sources' then (j.result->'sources')::text else v.config::text||j.status||j.id end
 from jobs j join versions v using(owner,agent,version) cross join (values('Missions'),('Reports'),('Sources'),('Active')) x(kind)
 where j.owner=$1 and ($4::uuid is null or j.agent=$4) and (x.kind='Missions' or (x.kind='Active' and j.status in('queued','running','awaiting_approval')) or (x.kind in ('Reports','Sources') and j.status='completed')))
 select kind,id,title,detail,created from hits where (kind=$2 or ($2='' and kind<>'Active')) and strpos(lower(title||detail||hay),lower($3))>0 order by created desc,id,kind limit 25 offset $5`,
      [owner, b.kind, b.q, b.agent || null, offset],
    );
  }
  throw new Issue("Not found", 404);
}
