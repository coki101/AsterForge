import type { Pool } from "pg";
import { tx, emit, env } from "./db.ts";
import { append } from "./domain.ts";
export const studioReady = () =>
  !!(
    env.FEATURE_BUILD_STUDIO === "true" &&
    env.OPENHANDS_SERVER_URL &&
    env.OPENHANDS_API_KEY &&
    env.OPENHANDS_PROFILE_ID &&
    env.OPENHANDS_ISOLATED === "true" &&
    (env.OPENHANDS_LOCAL_MODEL === "true" ||
      env.AI_PAID_PROVIDERS_ENABLED === "true")
  );
export async function studio(db: Pool) {
  if (!studioReady()) return;
  // A remote create with an unknown outcome is never blindly repeated.
  await db.query(
    "update aster.remote_jobs set status='needs_review' where status='starting' and updated<now()-interval '2 minutes'",
  );
  const [j] = (
    await db.query(`with next as (select id from aster.remote_jobs where status in ('queued','running','idle','pause_requested','resume_requested') and (status='queued' or updated<now()-interval '15 seconds') order by updated for update skip locked limit 1)
 update aster.remote_jobs set updated=now(),status=case when status='queued' then 'starting' else status end where id in(select id from next) returning *`)
  ).rows;
  if (!j) return;
  let remote = j.remote_id;
  try {
    const { privateEngine } = await import("../engine.ts");
    const engine = privateEngine({
      ...env,
      AGENT_SERVER_URL: env.OPENHANDS_SERVER_URL,
      AGENT_SERVER_KEY: env.OPENHANDS_API_KEY,
    });
    try {
      if (!remote) {
        await engine.ready();
        const result = await engine.start(env.OPENHANDS_PROFILE_ID!, j.goal);
        remote = result.id;
        await db.query(
          "update aster.remote_jobs set remote_id=$2 where id=$1",
          [j.id, remote],
        );
      } else if (j.status === "pause_requested") await engine.pause(remote);
      else if (j.status === "resume_requested") await engine.resume(remote);
      const state = await engine.status(remote);
      const answer =
        state === "finished"
          ? (await engine.result(remote)).response.slice(0, 32000)
          : null;
      await tx(db, async (c) => {
        const saved = await c.query(
          "update remote_jobs set status=$2,updated=now(),result=$3 where id=$1 and status=$4",
          [j.id, state, answer, j.status],
        );
        if (!saved.rowCount) return;
        if (state !== j.status) {
          await append(c, j.owner, {
            kind: "development_tasks",
            key: j.id,
            project: j.project,
            body: { goal: j.goal, remote, state },
          });
          await emit(
            c,
            j.owner,
            "development." + state,
            { id: j.id },
            j.project,
          );
        }
      });
    } finally {
      engine.close();
    }
  } catch {
    await db.query(
      "update aster.remote_jobs set status=case when remote_id is null then 'needs_review' else 'unavailable' end where id=$1 and status=$2",
      [j.id, j.status],
    );
  }
}
