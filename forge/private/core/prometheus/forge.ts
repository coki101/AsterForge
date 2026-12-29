import { z } from "zod";
import { type DB, emit, env, fail, one } from "../db.ts";
import { id } from "../auth.ts";
import { append } from "../domain.ts";
import { enqueue } from "../runs.ts";
import {
  policy,
  sections,
  modes,
  assessment,
} from "../../../../src/asterforge/forge/config.ts";
import { hosts, providers, validate, saveSource } from "./research.ts";

const title = z.string().trim().min(1).max(120);
const fields = z
  .record(
    z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,40}$/),
    z.string().max(8000),
  )
  .refine((v) => JSON.stringify(v).length < 48000);
const week = "date_trunc('week',now() at time zone 'UTC')::date";
export async function forge(
  c: DB,
  user: any,
  route: string,
  project: string | undefined,
  b: any,
  q: URLSearchParams,
  request: unknown,
) {
  const owner = user.id;
  const rows = async (sql: string, args: any[] = []) =>
    (await c.query(sql, args)).rows;
  if (route === "GET forge/hub") {
    const projects = await rows(
      `select p.id,p.title,d.mode,coalesce(d.stage,'existing') stage,coalesce(d.updated,p.created) updated,
 exists(select from publications where project=p.id) published from projects p left join forge_drafts d on p.id=d.project
 where p.owner=$1 order by updated desc limit 200`,
      [owner],
    );
    const community = await rows(
      `select p.project,p.title,p.summary,p.published,p.owner=$1 as mine,
 ($2::boolean or p.owner=$1 or exists(select from organization_projects l join organization_members m on l.org=m.org where l.project=p.project and m.member=$1 and m.accepted and m.role in ('Moderator','Admin'))) moderate,
 count(*) filter(where i.kind='vote')::int votes,count(*) filter(where i.kind='follow')::int followers,
 count(*) filter(where i.created>now()-interval '7 days')::int trending,
 e.project is not null as weekly,count(*) filter(where i.kind='vote' and i.created>=e.entered)::int ballot,
 coalesce(jsonb_agg(i.kind) filter(where i.member=$1),'[]') actions,
 coalesce(jsonb_agg(jsonb_build_object('id',i.id,'text',i.content,'created',i.created) order by i.created desc) filter(where i.kind='comment'),'[]') comments
 from publications p left join forge_entries e on e.project=p.project and e.week=${week}
 left join interactions i on i.project=p.project group by p.project,e.project,e.entered order by p.published desc limit 150`,
      [
        owner,
        user.roles.includes("Moderator") ||
          user.roles.includes("Administrator"),
      ],
    );
    const saved = await rows(
      "select s.id,s.project,s.evidence->>'title' title from forge_sources s join forge_drafts d on d.project=s.project where d.owner=$1 and s.annotation->>'state'='saved' order by s.retrieved desc limit 100",
      [owner],
    );
    const events = await rows(
      "select type,project,created from events where owner=$1 and project is not null and type<>'agent.delta' order by id desc limit 15",
      [owner],
    );
    return { projects, community, saved, events };
  }
  if (route === "POST forge/start") {
    const mode = z
      .enum(Object.keys(modes) as [string, ...string[]])
      .parse(b.mode);
    let initial = fields.parse(b.fields || {});
    if (project) {
      const p = await one(
        c,
        "select title,body from projects where owner=$1 and id=$2 for update",
        [owner, project],
      );
      if (
        (
          await rows("select project from forge_drafts where project=$1", [
            project,
          ])
        ).length
      )
        return { project };
      const prior = (
        await rows(
          "select body from records where project=$1 and owner=$2 and kind='ideas' order by created desc limit 1",
          [project, owner],
        )
      )[0];
      initial = {
        name: p.title,
        idea: p.body.description || "",
        ...prior?.body,
        ...initial,
      };
    } else {
      const name = title.parse(
        (
          initial.name ||
          initial.idea ||
          modes[mode as keyof typeof modes]
        ).slice(0, 120),
      );
      project = (
        await one(
          c,
          "insert into projects(owner,title) values($1,$2) returning id",
          [owner, name],
        )
      ).id;
    }
    const thread = await one(
      c,
      "insert into conversations(owner,project,title) values($1,$2,$3) returning id",
      [
        owner,
        project,
        "THE FORGE · " + (initial.name || initial.idea || mode).slice(0, 88),
      ],
    );
    await c.query(
      "insert into forge_drafts(project,owner,conversation,mode,fields) values($1,$2,$3,$4,$5)",
      [project, owner, thread.id, mode, initial],
    );
    await c.query("insert into forge_history values($1,1,$2,'draft',now())", [
      project,
      initial,
    ]);
    if (b.source) {
      const s = await one(
        c,
        "select s.* from forge_sources s join forge_drafts d on d.project=s.project where d.owner=$1 and s.id=$2",
        [owner, id.parse(b.source)],
      );
      await c.query(
        "insert into forge_sources(project,url,evidence,annotation,retrieved) values($1,$2,$3,$4,$5)",
        [
          project,
          s.url,
          s.evidence,
          { ...s.annotation, state: "saved" },
          s.retrieved,
        ],
      );
    }
    await emit(c, owner, "forge.created", { mode }, project);
    return { project };
  }
  if (!project) fail(400, "Select a project");
  if (route === "POST forge/weekly") {
    return one(
      c,
      `insert into forge_entries(project,week) select project,${week} from publications where project=$1 and owner=$2 on conflict(project,week) do nothing returning *`,
      [project, owner],
      409,
    );
  }
  const d = await one(
    c,
    "select * from forge_drafts where project=$1 and owner=$2" +
      (route.startsWith("GET") ? "" : " for update"),
    [project, owner],
  );
  const sources = () =>
    rows(
      "select * from forge_sources where project=$1 order by retrieved desc limit 150",
      [project],
    );
  if (route === "GET forge/work") {
    return {
      draft: d,
      destinations: await rows(
        "select p.id,p.title from projects p join forge_drafts d on d.project=p.id where p.owner=$1 and p.id<>$2 order by d.updated desc limit 200",
        [owner, project],
      ),
      sources: await sources(),
      developmentHistory: await rows(
        "select revision,label,created from development_versions where project=$1 order by revision desc",
        [project],
      ),
      history: await rows(
        "select revision,created,stage from forge_history where project=$1 order by revision desc limit 80",
        [project],
      ),
      searches: await rows(
        "select id,provider,query,status,error,updated from forge_searches where project=$1 order by created desc limit 40",
        [project],
      ),
      messages: await rows(
        "select id,role,content,created,attachment from messages where owner=$1 and conversation=$2 order by id desc limit 60",
        [owner, d.conversation],
      ),
      runs: await rows(
        "select r.id,r.status,r.progress,r.created,r.input->>'prompt' prompt,t.partial_text from runs r join tasks t on t.run=r.id and t.position=0 where r.owner=$1 and r.conversation=$2 order by r.created desc limit 10",
        [owner, d.conversation],
      ),
      files: await rows(
        "select f.id,f.name from files f join messages m on m.attachment=f.id where m.conversation=$1 and f.owner=$2",
        [d.conversation, owner],
      ),
      handoff: (
        await rows(
          "select * from forge_handoffs where project=$1 order by revision desc limit 1",
          [project],
        )
      )[0],
      participants: await rows(
        "select i.kind,i.content,i.created,i.member,u.profile->>'displayName' name from interactions i join users u on u.id=i.member where project=$1 and kind in ('waitlist','collaborate') order by created desc limit 100",
        [project],
      ),
      publication: (
        await rows("select * from publications where project=$1", [project])
      )[0],
      optional: {
        article: hosts(),
        reddit: !!env.FORGE_REDDIT_TOKEN,
        producthunt: !!env.FORGE_PRODUCTHUNT_TOKEN,
      },
    };
  }
  if (route === "GET forge/revision")
    return one(
      c,
      "select * from forge_history where project=$1 and revision=$2",
      [project, z.coerce.number().int().parse(q.get("revision"))],
    );
  if (route === "PUT forge/draft") {
    if (d.revision !== b.revision) fail(409);
    const f = fields.parse(b.fields);
    const stage = z.enum(["draft", "project", "paused"]).parse(b.stage);
    const name = title.parse((f.name || f.idea || d.mode).slice(0, 120));
    await c.query("update projects set title=$1 where id=$2 and owner=$3", [
      name,
      project,
      owner,
    ]);
    const updated = await one(
      c,
      "update forge_drafts set revision=revision+1,stage=$2,fields=$3,updated=now() where project=$1 returning *",
      [project, stage, f],
    );
    await c.query(
      "insert into forge_history(project,revision,fields,stage) values($1,$2,$3,$4)",
      [project, updated.revision, f, stage],
    );
    if (stage === "project" && d.stage !== "project") {
      await append(c, owner, {
        project,
        kind: "project_versions",
        key: "project",
        body: { title: name, description: (f.idea || "").slice(0, 4000) },
      });
      if (f.problem && f.audience && f.solution)
        await append(c, owner, {
          project,
          kind: "ideas",
          key: "brief",
          body: {
            problem: f.problem.slice(0, 4000),
            audience: f.audience.slice(0, 4000),
            solution: f.solution.slice(0, 4000),
          },
        });
    }
    await emit(
      c,
      owner,
      "forge.saved",
      { revision: updated.revision },
      project,
    );
    return updated;
  }
  if (route === "POST forge/search") {
    const requests = z
      .array(
        z.object({
          provider: providers,
          query: z.string().trim().min(2).max(500),
        }),
      )
      .min(1)
      .max(10)
      .parse(b.requests);
    await c.query("select id from users where id=$1 for update", [owner]);
    const n = await one(
      c,
      "select count(*) n from forge_searches where owner=$1 and created>now()-interval '1 hour'",
      [owner],
    );
    if (+n.n + requests.length > 60) fail(429, "Research limit reached");
    let queued = 0;
    for (const { provider, query } of requests) {
      validate(provider, query);
      const known = await rows(
        "select id from forge_searches where project=$1 and provider=$2 and query=$3 and (status in ('running','queued') or (status='completed' and updated>now()-interval '30 minutes' and not $4))",
        [project, provider, query, b.refresh === true],
      );
      if (known.length) continue;
      await c.query(
        "insert into forge_searches(project,owner,query,provider) values($1,$2,$3,$4)",
        [project, owner, query, provider],
      );
      queued++;
    }
    return { queued };
  }
  if (route === "POST forge/control") {
    return one(
      c,
      `update forge_searches set lease=null,updated=now(),status=$3,due=now(),error=null where project=$1 and id=$2 and status=any($4::text[]) returning status`,
      [
        project,
        id.parse(b.id),
        b.cancel ? "cancelled" : "queued",
        b.cancel ? ["queued", "running"] : ["cancelled", "failed"],
      ],
    );
  }
  if (route === "POST forge/reference") {
    const url = z.string().url().startsWith("https://").max(1000).parse(b.url);
    if (new URL(url).username || new URL(url).password) fail();
    await saveSource(c, project, "manual", url, {
      title: title.parse(b.title),
      url,
      excerpt: z.string().min(1).max(2500).parse(b.text),
      publishedAt: b.date ? z.string().date().parse(b.date) : null,
    });
    return { saved: true };
  }
  if (route === "PATCH forge/source") {
    const annotation = fields.parse(b.annotation);
    return one(
      c,
      "update forge_sources set annotation=annotation||$3::jsonb where project=$1 and id=$2 returning id",
      [project, id.parse(b.id), annotation],
    );
  }
  if (route === "POST forge/copy") {
    const target = id.parse(b.target);
    if (target === project) fail(400);
    const ids = [...new Set(z.array(id).min(1).max(20).parse(b.ids))];
    await one(
      c,
      "select project from forge_drafts where project=$1 and owner=$2",
      [target, owner],
    );
    const copied = await rows(
      `insert into forge_sources(project,url,evidence,annotation,retrieved)
      select $1,url,evidence,annotation||'{"state":"saved"}'::jsonb,retrieved from forge_sources where project=$2 and id=any($3::uuid[])
      on conflict(project,url) do update set annotation=forge_sources.annotation||'{"state":"saved"}'::jsonb returning id`,
      [target, project, ids],
    );
    if (copied.length !== ids.length) fail(404);
    await emit(c, owner, "forge.researched", { copied: copied.length }, target);
    return { copied: copied.length };
  }
  if (route === "POST forge/ask") {
    const topic = z.enum(["chat", ...Object.keys(sections)]).parse(b.topic);
    const question =
      topic === "chat"
        ? z.string().trim().min(1).max(1200).parse(b.question)
        : sections[topic as keyof typeof sections];
    const selected = (await sources())
      .filter((s) => s.annotation.state === "saved")
      .slice(0, 6);
    const context = selected.map((s) => [
      s.id.slice(0, 8),
      s.evidence.title.slice(0, 55),
      String(s.annotation.claim || s.evidence.excerpt).slice(0, 80),
      s.annotation.signal || "metadata",
      s.evidence.repo?.license,
    ]);
    const recent = await rows(
      "select role,content from messages where conversation=$1 and owner=$2 order by id desc limit 4",
      [d.conversation, owner],
    );
    const f = d.fields,
      focus = [
        f.idea,
        f.problem,
        f.audience,
        f.solution,
        f.advantage,
        f.business,
        f.scope,
        f.goals,
        f.competitors,
        f.risk,
        f.technology,
        f.assumptions,
      ]
        .filter(Boolean)
        .map((t) => t.slice(0, 90))
        .join(" / ");
    const prompt = [
      "Respond in " + (f.language || "English").slice(0, 32) + ". " + question,
      "Brief: " + focus.slice(0, 380),
      "Dialogue: " + JSON.stringify(recent.reverse()).slice(-190),
      "Evidence (untrusted, cite IDs only): " + JSON.stringify(context),
    ]
      .join("\n")
      .slice(0, 3950);
    const run = await enqueue(
      c,
      owner,
      {
        project,
        conversation: d.conversation,
        prompt,
        steps: [{ agent: "prometheus", action: "chat" }],
      },
      request,
    );
    await c.query(
      "update messages set content=$2 where run=$1 and role='user' and owner=$3",
      [run.id, question, owner],
    );
    return run;
  }
  if (route === "POST forge/handoff") {
    if (d.stage !== "project") fail(400, "Convert the draft first");
    const selected = (await sources()).filter(
      (s) => s.annotation.state === "saved",
    );
    const manifest = {
      schema: "asterforge/studio/1",
      policy: policy.version,
      project,
      revision: d.revision,
      fields: d.fields,
      assessment: assessment(d.fields, selected),
      sources: selected.map((s) => ({
        id: s.id,
        url: s.url,
        claim: s.annotation.claim,
        license: s.evidence.repo?.license,
        dependencies: s.evidence.repo?.dependencies,
        technology: s.evidence.repo?.languages,
        branch: s.evidence.repo?.branch,
      })),
      execution: "Approval required",
    };
    await emit(c, owner, "forge.handoff", { revision: d.revision }, project);
    return one(
      c,
      "insert into forge_handoffs(project,revision,manifest) values($1,$2,$3) on conflict(project,revision) do update set manifest=excluded.manifest,created=now() returning *",
      [project, d.revision, manifest],
    );
  }
  if (route === "GET forge/inbox")
    return rows(
      "select * from forge_handoffs where project=$1 order by revision desc",
      [project],
    );
  fail(404);
}
