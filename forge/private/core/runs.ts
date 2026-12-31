import { enabled } from "./features.ts";
import { type DB, emit, one, fail } from "./db.ts";
import { plan, type Plan } from "./registry.ts";
import { id, address } from "./auth.ts";
export async function enqueue(
  c: DB,
  owner: string,
  value: unknown,
  key: unknown,
) {
  const input = plan.parse(value),
    request = id.parse(key);
  if (
    process.env.WORKER_ENABLED !== "true" ||
    input.steps.some((s) => !enabled(s.agent))
  )
    fail(503);
  if (
    input.steps.some((s) => s.action === "inspect" || s.action === "snapshot")
  )
    address.parse(input.prompt);
  await c.query("select id from users where id=$1 for update", [owner]);
  const [prior] = (
    await c.query("select * from runs where owner=$1 and request=$2", [
      owner,
      request,
    ])
  ).rows;
  if (prior) {
    if (
      !(
        await one(c, "select input=$1::jsonb as same from runs where id=$2", [
          input,
          prior.id,
        ])
      ).same
    )
      fail(409, "Idempotency conflict");
    return prior;
  }
  if (
    (
      await one(
        c,
        "select count(*) n from runs where owner=$1 and finished is null",
        [owner],
      )
    ).n >= 10
  )
    fail(429, "Too many active runs");
  if (input.conversation)
    await one(
      c,
      "select id from conversations where owner=$1 and id=$2 and project is not distinct from $3 and not archived",
      [owner, input.conversation, input.project],
    );
  const run = await one(
    c,
    "insert into runs(owner,project,conversation,parent,agent,input,request) values($1,$2,$3,$4,$5,$6,$7) returning *",
    [
      owner,
      input.project,
      input.conversation,
      input.parent,
      input.steps[0].agent,
      input,
      request,
    ],
  );
  for (const [i, s] of input.steps.entries())
    await c.query(
      "insert into tasks(owner,run,position,spec,due,priority) values($1,$2,$3,$4,now()+$5*interval '1 second',$6)",
      [owner, run.id, i, s, input.delay, input.priority],
    );
  if (input.conversation)
    await c.query(
      "insert into messages(owner,conversation,role,content,run) values($1,$2,'user',$3,$4)",
      [owner, input.conversation, input.prompt, run.id],
    );
  await emit(c, owner, "agent.queued", { run: run.id }, input.project, run.id);
  return run;
}
export async function control(
  c: DB,
  owner: string,
  run: string,
  action: string,
  answer?: string,
) {
  const r = await one(
    c,
    "select * from runs where owner=$1 and id=$2 and finished is null for update",
    [owner, run],
  );
  const next =
    action === "cancel"
      ? "CANCELLED"
      : action === "pause"
        ? "PAUSED"
        : "QUEUED";
  if (
    (action === "approve" && r.status !== "WAITING_FOR_APPROVAL") ||
    (action === "resume" &&
      !["PAUSED", "WAITING_FOR_PROVIDER"].includes(r.status)) ||
    (action === "pause" && !["RUNNING", "QUEUED"].includes(r.status))
  )
    fail(409, "Invalid transition");
  if (action === "input") {
    if (r.status !== "WAITING_FOR_INPUT" || !answer)
      fail(409, "Input not requested");
    await c.query(
      "update tasks set spec=spec||$2::jsonb where run=$1 and status='WAITING_FOR_INPUT'",
      [run, { needsInput: false, answer }],
    );
  }
  if (action === "approve")
    await c.query(
      `update tasks set spec=jsonb_set(spec,'{approval}','false') where run=$1 and status='WAITING_FOR_APPROVAL'`,
      [run],
    );
  await c.query(
    "update tasks set status=$2,lease=null,due=now() where run=$1 and status<>'COMPLETED'",
    [run, next],
  );
  await c.query(
    "update runs set status=$2,finished=case when $2::phase='CANCELLED' then now() end where id=$1",
    [run, next],
  );
  await emit(c, owner, "agent." + next.toLowerCase(), { run }, r.project, run);
  return { status: next };
}
export async function claim(c: DB) {
  const [r] = (
    await c.query(`select r.* from runs r where status in ('QUEUED','RUNNING') and expires>now()
 and exists(select from tasks t where t.run=r.id and t.status in ('QUEUED','RUNNING') and due<=now()
 and not exists(select from tasks d where d.run=t.run and (t.spec->'after') @> to_jsonb(d.position) and d.status<>'COMPLETED'))
 order by (select max(priority) from tasks where run=r.id and status='QUEUED') desc nulls last,r.created for update skip locked limit 1`)
  ).rows;
  if (!r) return;
  const tasks = (
    await c.query("select * from tasks where run=$1 order by position", [r.id])
  ).rows;
  const t = tasks.find(
    (t) =>
      ["QUEUED", "RUNNING"].includes(t.status) &&
      t.due <= new Date() &&
      t.spec.after.every((i: number) => tasks[i].status === "COMPLETED"),
  );
  if (!t) return;
  const spec: Plan["steps"][number] = t.spec;
  if (
    spec.needsInput ||
    spec.approval ||
    (t.attempt >= 3 && !t.response_ready)
  ) {
    const status = spec.needsInput
      ? "WAITING_FOR_INPUT"
      : spec.approval
        ? "WAITING_FOR_APPROVAL"
        : "FAILED";
    await c.query(
      "update runs set status=$2,finished=case when $2::phase='FAILED' then now() end where id=$1",
      [r.id, status],
    );
    await c.query(
      "update tasks set lease=null,status=case when id=$2 then $3::phase else 'PAUSED' end where run=$1 and status<>'COMPLETED'",
      [r.id, t.id, status],
    );
    await emit(
      c,
      r.owner,
      "agent." + status.toLowerCase(),
      { run: r.id },
      r.project,
      r.id,
    );
    return;
  }
  const { lease } = await one(
    c,
    "update tasks set lease=gen_random_uuid(),due=now()+interval '2 minutes',status='RUNNING',attempt=attempt+1 where id=$1 returning lease",
    [t.id],
  );
  await c.query(
    "update runs set status='RUNNING',started=coalesce(started,now()),step=$2 where id=$1",
    [r.id, spec.agent],
  );
  await emit(
    c,
    r.owner,
    r.started ? "agent.progress" : "agent.started",
    { run: r.id, step: t.position },
    r.project,
    r.id,
  );
  const history = r.conversation
    ? (
        await c.query(
          "select role,content from messages where owner=$1 and conversation=$2 and created<$3 order by id desc limit 12",
          [r.owner, r.conversation, r.created],
        )
      ).rows.reverse()
    : [];
  const memory = (
    await c.query(
      "select body from records where owner=$1 and project is not distinct from $2 and kind='agent_memory' and key like $3 order by created desc limit 3",
      [r.owner, r.project, spec.agent + ":%"],
    )
  ).rows;
  const dependencies = spec.after.map((i) => tasks[i].output);
  return {
    r,
    t,
    spec,
    lease,
    context: {
      history,
      memory,
      dependencies,
      prompt: r.input.prompt,
      answer: t.spec.answer,
    },
  };
}
