import { collect, Issue } from "./evidence.mjs";
// Civil time recalculated each day so a DST change doesn't shift the schedule.
export const due = `((date_trunc('day',now() at time zone zone)+hour*interval '1 hour'+
 case when extract(hour from now() at time zone zone)>=hour then interval '1 day' else interval '0 day' end) at time zone zone)`;
export function queue(db) {
  const active = new Map();
  const pending = new Set();
  let busy = false,
    ticks = 0;
  const cancel = (id) => active.get(id)?.abort();
  async function execute(job) {
    const ctl = new AbortController();
    active.set(job.id, ctl);
    const signal = AbortSignal.any([ctl.signal, AbortSignal.timeout(30000)]);
    const notify = async (action) => {
      signal.throwIfAborted();
      const { rowCount } = await db.query(
        "insert into events(job,action) select id,$2 from jobs where id=$1 and status='running'",
        [job.id, action],
      );
      if (!rowCount) ctl.abort();
      signal.throwIfAborted();
    };
    try {
      const {
        rows: [data],
      } = await db.query(
        "select config from versions where owner=$1 and agent=$2 and version=$3",
        [job.owner, job.agent, job.version],
      );
      const report = await collect(data.config, signal, notify);
      if (job.previous) {
        const {
          rows: [source],
        } = await db.query(
          "select result->'sources' as sources from jobs where owner=$1 and id=$2 and status='completed'",
          [job.owner, job.previous],
        );
        report.priorSources = source.sources;
      }
      signal.throwIfAborted();
      await db.query(
        "update jobs set status='completed',result=$2 where id=$1 and status='running'",
        [job.id, report],
      );
    } catch (e) {
      const error =
        e instanceof Issue
          ? e.message
          : signal.aborted
            ? "Stopped or time limit reached"
            : "Source unavailable. Try again later.";
      await db.query(
        "update jobs set status='failed',result=$2 where id=$1 and status='running'",
        [job.id, { error }],
      );
    } finally {
      active.delete(job.id);
    }
  }
  async function tick() {
    if (busy || active.size >= 2) return;
    busy = true;
    try {
      if (ticks++ % 60 === 0) {
        await db.query("delete from sessions where expires<now()");
        await db.query(
          "update jobs set status='failed',result=jsonb_build_object('error','Worker interrupted') where status='running' and started<now()-interval '1 minute'",
        );
        await db.query(`with ready as (select * from plans where not paused and due<=now() order by due limit 10 for update skip locked),
 add_jobs as (insert into jobs(owner,agent,version,request)
 select owner,agent,version,'plan:'||agent||':'||extract(epoch from due) from ready on conflict do nothing)
 update plans set due=${due} where (owner,agent) in (select owner,agent from ready)`);
      }
      const {
        rows: [job],
      } = await db.query(`update jobs set status='running',started=now()
 where id=(select id from jobs where status='queued' order by created limit 1 for update skip locked) returning *`);
      if (job) {
        const task = execute(job).catch(() =>
          console.error("Job persistence failed"),
        );
        pending.add(task);
        task.finally(() => pending.delete(task));
      }
    } catch {
      console.error("Queue unavailable");
    } finally {
      busy = false;
    }
  }
  let ticking;
  const timer = setInterval(() => {
    if (!busy) ticking = tick();
  }, 1000);
  return {
    cancel,
    async stop() {
      clearInterval(timer);
      await ticking;
      for (const id of active.keys()) cancel(id);
      await Promise.all(pending);
    },
  };
}
