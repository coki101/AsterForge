import { researchTick } from "./prometheus/research.ts";
import { generate, localReady } from "./local.ts";
import { enabled } from "./features.ts";
import { monitor } from "./monitor.ts";
import { market } from "./engines.ts";
import { studio, studioReady } from "./studio.ts";
import PgBoss from "pg-boss";
import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { pool, tx, env, one, emit, type DB } from "./db.ts";
import { config } from "./registry.ts";
import { infer, modelFor, unseal } from "./providers.ts";
import { claim } from "./runs.ts";
import { syncPending } from "./solana.ts";
if (env.WORKER_ENABLED !== "true") throw Error("Worker disabled");
const db = pool(),
  boss = new PgBoss({
    connectionString: env.DATABASE_DIRECT_URL || env.DATABASE_URL!,
    schema: "aster_queue",
    max: 4,
  });
boss.on("error", () => console.error("Queue unavailable"));
type Job = NonNullable<Awaited<ReturnType<typeof claim>>>;
type Result = {
  output: Record<string, unknown>;
  usage?: { totalTokens?: number };
  provider?: string;
  model?: string;
};
const state = Annotation.Root({
  job: Annotation<Job>(),
  result: Annotation<Result | undefined>(),
});
const valid = async (c: DB, j: Job) =>
  one(
    c,
    "select r.id from runs r join tasks t on t.run=r.id where t.id=$1 and t.lease=$2 and r.status='RUNNING' and r.expires>now() for update of r",
    [j.t.id, j.lease],
  );
async function ask({ job: j }: typeof state.State) {
  const { r, spec, context } = j;
  if (j.t.response_ready)
    return {
      result: {
        output: j.t.output ?? { text: j.t.partial_text },
        provider:j.t.usage?.provider,
        model: j.t.partial_model,
        usage: j.t.usage,
      },
    };
  let partial: string = j.t.partial_text;

  const ctrl = new AbortController(),
    signal = AbortSignal.any([ctrl.signal, AbortSignal.timeout(60000)]);
  const watch = setInterval(
    () => tx(db, (c) => valid(c, j)).catch(() => ctrl.abort()),
    2000,
  );
  try {
    for (const fallback of [false, true]) {
      const { provider: p, model } = config(spec.agent, fallback);
      if (!p || !model) continue;
      const key = await tx(
        db,
        async (c) =>
          (
            await c.query(
              "select cipher from credentials where owner=$1 and provider=$2",
              [r.owner, p],
            )
          ).rows[0]?.cipher,
      );
      const lm = modelFor(
        p,
        model,
        key ? unseal(key, r.owner + ":" + p) : undefined,
      );
      if (!lm && !(p === "local" && localReady())) continue;
      const reservation = await tx(db, async (c) => {
        await valid(c, j);
        await c.query("select id from users where id=$1 for update", [r.owner]);
        const { n, subtotal } = await one(
          c,
          "select coalesce(sum(tokens),0) n,coalesce(sum(tokens) filter(where run=$2),0) subtotal from usage where owner=$1 and created>now()-interval '24 hours'",
          [r.owner, r.id],
        );
        const cap = Number(env.AI_DAILY_TOKENS || 20000);
        if (
          Number(subtotal) + 6000 > Number(env.AI_RUN_TOKENS || 12000) ||
          !Number.isSafeInteger(cap) ||
          Number(n) + 6000 > cap
        )
          throw Error("Quota");
        return one(
          c,
          "insert into usage(owner,run,provider,model,tokens) values($1,$2,$3,$4,6000) returning id",
          [r.owner, r.id, p, model],
        );
      });
      try {
        const persist = (delta: string) =>
          tx(db, async (c) => {
            await valid(c, j);
            const saved = await one(
              c,
              "update tasks set partial_text=partial_text||$2,partial_model=$3 where id=$1 and lease=$4 and length(partial_text)+length($2)<=32000 returning partial_text",
              [j.t.id, delta, model, j.lease],
            );
            partial = saved.partial_text;
            await emit(
              c,
              r.owner,
              "agent.delta",
              {
                run: r.id,
                task: j.t.id,
                attempt: j.lease,
                delta,
                offset: partial.length - delta.length,
              },
              r.project,
              r.id,
            );
          });
        const dev =
          spec.agent === "prometheus" && spec.action === "chat"
            ? (
                await db.query(
                  `select d.id,coalesce(v.files,'{}'::jsonb) files from aster.development_jobs d join aster.development w on w.project=d.project left join aster.development_versions v on v.project=d.project and v.revision=d.revision where d.id=$1 and w.owner=$2 and d.project=$3`,
                  [r.id, r.owner, r.project],
                )
              ).rows[0]
            : undefined;
        const respond = (prompt: string, push: typeof persist) =>
          p === "local"
            ? generate(
                prompt +
                  (context.dependencies.length
                    ? "\n" + JSON.stringify(context.dependencies).slice(0, 600)
                    : ""),
                spec.agent,
                signal,
                push,
                partial,
                spec.action === "structured",
              )
            : infer(
                lm!,
                JSON.stringify(dev ? { prompt } : { ...context, prompt }),
                spec.agent,
                spec.action === "structured",
                signal,
                push,
                partial,
              );
        const result = dev
          ? await (
              await import("./pi.ts")
            ).codeSession(
              dev,
              p,
              model,
              context.prompt,
              signal,
              respond,
              persist,
              !!partial,
            )
          : await respond(context.prompt, persist);
        if (spec.action === "chat")
          await tx(db, async (c) => {
            await valid(c, j);
            await c.query(
              "update tasks set response_ready=true,usage=$2,output=$4,partial_model=$5 where id=$1 and lease=$3",
              [j.t.id, {...result.usage,provider:p}, j.lease,result.output,model],
            );
          });
        await db.query("update aster.usage set tokens=$1 where id=$2", [
          result.usage.totalTokens ?? 6000,
          reservation.id,
        ]);
        return { result: { ...result, provider: p, model } };
      } catch (e) {
        if (signal.aborted || fallback || !config(spec.agent, true).provider)
          throw e;
      }
    }
    return { result: undefined };
  } finally {
    clearInterval(watch);
  }
}
const graph = new StateGraph(state)
  .addNode("context", ({ job }) => ({
    result: {
      output: {
        prompt: job.context.prompt,
        answer: job.context.answer,
        dependencies: job.context.dependencies,
      },
    },
  }))
  .addNode("skip", () => ({ result: { output: { skipped: true } } }))
  .addNode("specialist", async ({ job }) => {
    const mint = job.context.prompt;
    const output =
      job.spec.action === "inspect"
        ? (await (await import("./sentinel/api.ts")).analyze(db,mint)).assessment
        : await market(mint);
    return { result: { output } };
  })
  .addNode("model", ask)
  .addConditionalEdges(
    START,
    ({ job }) =>
      job.spec.whenContains &&
      !JSON.stringify(job.context.dependencies).includes(job.spec.whenContains)
        ? "skip"
        : ["inspect", "snapshot"].includes(job.spec.action)
          ? "specialist"
          : job.spec.action === "context"
            ? "context"
            : "model",
    {
      skip: "skip",
      context: "context",
      model: "model",
      specialist: "specialist",
    },
  )
  .addEdge("specialist", END)
  .addEdge("model", END)
  .addEdge("context", END)
  .addEdge("skip", END)
  .compile();
async function finish(c: DB, j: Job, result?: Result, failed = false) {
  const { t, r, spec } = j;
  await valid(c, j);
  if (!result) {
    const status = failed
      ? t.attempt >= 2
        ? "FAILED"
        : "QUEUED"
      : "WAITING_FOR_PROVIDER";
    await c.query(
      "update tasks set status=$2,lease=null,due=now()+interval '10 seconds'*power(2,attempt),attempt=attempt-$3 where id=$1",
      [t.id, status, failed ? 0 : 1],
    );
    if (status !== "QUEUED") {
      await c.query(
        "update tasks set lease=null,status='PAUSED' where run=$1 and status='RUNNING'",
        [r.id],
      );
      await c.query(
        "update runs set status=$2,error=$3,finished=case when $2::phase='FAILED' then now() end where id=$1",
        [r.id, status, failed ? "Execution failed" : "Provider unavailable"],
      );
    }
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
  const { output, usage, provider, model } = result;
  await c.query(
    "update tasks set output=$2,usage=$3,status='COMPLETED',partial_text='',response_ready=false,lease=null where id=$1",
    [t.id, output, usage],
  );
  if (!output.skipped) {
    const text = String(output.text ?? JSON.stringify(output)).slice(0, 12000);
    await c.query(
      "insert into records(owner,project,kind,key,body) values($1,$2,'agent_memory',$3,$4)",
      [r.owner, r.project, spec.agent + ":" + t.id, { text }],
    );
    if (r.conversation)
      await c.query(
        "insert into messages(owner,conversation,role,content,run) values($1,$2,'assistant',$3,$4)",
        [r.owner, r.conversation, text, r.id],
      );
  }
  const { progress, outputs } = await one(
    c,
    "select (100*count(output)/count(*))::int progress,jsonb_agg(output order by position) outputs from tasks where run=$1",
    [r.id],
  );
  const done = progress === 100;
  await c.query(
    `update runs set progress=$2,output=$3,provider=coalesce($4,provider),model=coalesce($5,model),error=null,
 usage=(select jsonb_build_object('tokens',coalesce(sum(tokens),0)) from usage where run=$1),
 status=case when $6 then 'COMPLETED' else status end,finished=case when $6 then now() end where id=$1`,
    [r.id, progress, JSON.stringify(outputs), provider, model, done],
  );
  await emit(
    c,
    r.owner,
    done ? "agent.completed" : "agent.progress",
    { run: r.id, progress },
    r.project,
    r.id,
  );
}
async function execute() {
  const job = await tx(db, claim);
  if (!job) return;
  let renewing=false;
  const heartbeat=setInterval(async()=>{
    if(renewing)return;
    renewing=true;
    try{
      await db.query("update aster.tasks set due=now()+interval '2 minutes' where id=$1 and lease=$2 and status='RUNNING' and due>now()",[job.t.id,job.lease]);
    }catch{console.warn("Task lease renewal deferred")}
    finally{renewing=false}
  },30000);
  heartbeat.unref();
  let result: Result | undefined,
    failed = false;
  try {
    if (!enabled(job.spec.agent)) throw Error("Agent disabled");
    result = (
      await graph.invoke({ job, result: undefined }, { recursionLimit: 8 })
    ).result;
  } catch {
    failed = true;
  } finally {clearInterval(heartbeat)}
  try {
    await tx(db, (c) => finish(c, job, result, failed));
  } catch (e) {
    if ((e as any).status !== 404) throw e;
  }
}
let checking=false;
async function maintenance() {
  await tx(db, async (c) => {
    await c.query(
      "delete from challenges where expires<now(); delete from sessions where expires<now()",
    );
    await c.query("delete from nexus_tape where ctid in(select ctid from nexus_tape order by observed desc offset 50000 limit 5000)");
    await c.query("delete from nexus_tape where ctid in(select ctid from nexus_tape where observed<now()-interval '1 hour' order by observed limit 5000)");
    for (const r of (
      await c.query(
        "update runs set status='EXPIRED',finished=now() where expires<now() and finished is null returning *",
      )
    ).rows) {
      await c.query(
        "update tasks set status='EXPIRED',lease=null where run=$1 and status<>'COMPLETED'",
        [r.id],
      );
      await emit(c, r.owner, "agent.expired", { run: r.id }, r.project, r.id);
    }
  });
  if(!checking && enabled("sentinel") && env.FEATURE_SENTINEL_MONITORING!=="false"){
    checking=true;
    void import("./sentinel/watch.ts").then(m=>m.tick(db)).catch(()=>console.warn("Sentinel monitor deferred")).finally(()=>{checking=false});
  }
  await syncPending(db);
}
async function deliver() {
  await db.query(`with batch as (select id from aster.events where processed is null order by id limit 500 for update skip locked),
 sent as (update aster.events set processed=now() where id in(select id from batch) returning *)
 insert into aster.notifications(id,owner,type) select id,owner,type from sent where type in ('agent.completed','agent.failed','agent.waiting_for_approval','transaction.confirmed','transaction.failed','organization.invitation','organization.role','roles.changed','development.finished','security.risk.detected','sentinel.alert.triggered','nexus.alert.triggered','signal.generated','helios.snapshot.closed','helios.allocation.recorded','helios.finalized','helios.retry','helios.claim.observed') on conflict do nothing`);
}
if (env.WORKER_MODE === "embedded") {
  let busy = false;
  async function cycle() {
    if (busy) return;
    busy = true;
    try {
      await execute();
      env.ASTER_LAST_CYCLE = String(Date.now());
    } catch {console.warn("Task execution deferred")} finally {busy=false}
  }
  let maintaining=false;
  async function upkeep(){
    if(maintaining)return;
    maintaining=true;
    try{
        await maintenance();
        if(enabled("helios")&&env.HELIOS_STAKING_POOL_DEVNET&&env.FEATURE_LAUNCHPOOL!=="false"){
          try{await tx(db,async c=>{
            if((await one(c,"select pg_try_advisory_xact_lock(834019) as ok")).ok) await (await import("./helios/staking.ts")).capture(c)
          });await (await import("./helios/api.ts")).reconcile(db)}catch{console.warn("HELIOS snapshot unavailable")}
        }
        if (studioReady()) await studio(db);
        if (enabled("nexus")) await monitor(db);
        if (enabled("genesis") && env.FEATURE_LAUNCHPAD!=="false") await (await import("./genesis/chain.ts")).sync(db);
    } catch (error) {
      console.error(
        "Background cycle failed",
        (error as any).code || (error as Error).name,
      );
    } finally {
      maintaining = false;
    }
  }
  let searching = false;
  async function search() {
    if (searching) return;
    searching = true;
    try {
      await researchTick(db);
    } catch {
      console.error("Research job deferred");
    } finally {
      searching = false;
    }
  }
  setInterval(search, 4500).unref();
  setInterval(cycle, 5000).unref();
  let delivering=false;
  setInterval(async()=>{
    if(delivering)return;
    delivering=true;
    try{await deliver()}catch{console.warn("Notification delivery deferred")}finally{delivering=false}
  },5000).unref();
  setInterval(upkeep,60000).unref();
  void search();
  void upkeep();
  void cycle();
  console.info("ASTER worker started (embedded)");
} else {
  await boss.start();
  await boss.createQueue("forge.research");
  await boss.work("forge.research", () => researchTick(db));
  await boss.schedule("forge.research", "* * * * *");
  await boss.createQueue("market.scan");
  await boss.work("market.scan", async () => {
    if (enabled("nexus")) await monitor(db);
  });
  await boss.schedule("market.scan", "* * * * *");
  if (studioReady()) {
    await boss.createQueue("project.build");
    await boss.work("project.build", () => studio(db));
    await boss.schedule("project.build", "* * * * *");
  }
  const concurrency = Math.max(
    1,
    Math.min(8, parseInt(env.WORKER_CONCURRENCY || "2") || 2),
  );
  for (const name of ["agent.execute", "notification.send", "blockchain.sync"])
    await boss.createQueue(name);
  await boss.work(
    "agent.execute",
    { batchSize: concurrency, pollingIntervalSeconds: 2 },
    async (jobs) => {
      await Promise.all(jobs.map(() => execute()));
    },
  );
  await boss.work("notification.send", deliver);
  await boss.work("blockchain.sync", maintenance);
  await boss.schedule("blockchain.sync", "* * * * *");
  let busy = false;
  async function pump() {
    if (busy) return;
    busy = true;
    try {
      const pending = await db.query(
        "select 1 from aster.tasks t join aster.runs r on r.id=t.run where r.status in ('RUNNING','QUEUED') and t.status in ('QUEUED','RUNNING') and t.due<=now() limit $1",
        [concurrency],
      );
      for (let i = 0; i < pending.rows.length; i++)
        await boss.send(
          "agent.execute",
          {},
          {
            singletonKey: String(i),
            singletonSeconds: 5,
            retryLimit: 2,
            retryBackoff: true,
            expireInSeconds: 120,
          },
        );
      if (
        (
          await db.query(
            "select 1 from aster.events where processed is null limit 1",
          )
        ).rowCount
      )
        await boss.send("notification.send", {}, { singletonSeconds: 5 });
    } catch {
      console.error("Dispatch delayed");
    } finally {
      busy = false;
    }
  }
  const timer = setInterval(pump, 5000);
  for (const s of ["SIGINT", "SIGTERM"])
    process.once(s, async () => {
      clearInterval(timer);
      await boss.stop({ graceful: true, timeout: 75000 });
      await db.end();
    });
}

if(enabled("nexus")){
 let scanning=false
 setInterval(async()=>{
 if(scanning)return
 scanning=true
 try{await (await import("./nexus/scanner.ts")).scanDue(db);
 await (await import("./nexus/battle.ts")).round(db)}
 catch{console.warn("NEXUS delayed")}
 finally{scanning=false}
 },15000).unref()
}

if(enabled("nexus")){
 let active=false
 async function refreshPools(){
   if(active)return
   active=true
   try {await (await import("./nexus/global.ts")).scanGlobal(db)}
   catch {console.warn("Global Testnet scan deferred")}
   finally {active=false}
 }
 void refreshPools()
 setInterval(refreshPools,5000).unref()
}
