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
    await db.query(`with next as (select id from aster.remote_jobs where status in ('queued','running','idle','pause_requested','resume_requested','cancel_requested','archive_requested') and (status='queued' or updated<now()-interval '15 seconds') order by updated for update skip locked limit 1)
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
      const dev = (
        await db.query(
          "select d.target,v.files from aster.development_jobs d left join aster.development_versions v using(project,revision) where d.id=$1 and d.remote",
          [j.id],
        )
      ).rows[0];
      if (!remote) {
        if (dev && !dev.files) throw Error("Expired revision");
        await engine.ready();
        const result = await engine.start(
          env.OPENHANDS_PROFILE_ID!,
          j.goal,
          !dev,
        );
        remote = result.id;
        await db.query(
          "update aster.remote_jobs set remote_id=$2 where id=$1",
          [j.id, remote],
        );
        if (dev) {
          const files = engine.workspace(remote);
          try {
            for (const [name, text] of Object.entries(dev.files))
              await files.uploadTextFile(
                String(text),
                "/workspace/" + name,
                name.split("/").pop(),
              );
          } finally {
            files.close();
          }
          await engine.resume(remote);
        }
      } else if (
        j.status === "cancel_requested" ||
        j.status === "archive_requested"
      ) {
        if (j.status === "cancel_requested") await engine.cancel(remote);
        else await engine.archive(remote);
        await db.query(
          "update aster.remote_jobs set status=$2,updated=now() where id=$1",
          [j.id, j.status === "cancel_requested" ? "cancelled" : "archived"],
        );
        return;
      } else if (j.status === "pause_requested") await engine.pause(remote);
      else if (j.status === "resume_requested") await engine.resume(remote);
      const state = await engine.status(remote);
      let answer =
        state === "finished"
          ? (await engine.result(remote)).response.slice(0, 32000)
          : null;
      if (dev && state === "finished") {
        const { path } = await import("./development.ts");
        const client = engine.workspace(remote);
        const changes: Record<string, string> = {};
        try {
          const last = answer?.match(/\[[^\[\]]*\]\s*$/)?.[0];
          let names = [dev.target];
          if (last) {
            try {
              names.push(...path.array().max(15).parse(JSON.parse(last)));
            } catch {}
          }
          for (const name of new Set(names)) {
            const value = await client.downloadTextFile(
              "/workspace/" + path.parse(name),
            );
            if (value !== dev.files?.[name] && value.length <= 150000)
              changes[name] = value;
          }
          answer = JSON.stringify({ summary: answer, changes });
          if (Buffer.byteLength(answer) > 650000)
            throw Error("Output too large");
        } finally {
          client.close();
        }
      }
      if (dev && state === "running") {
        const page = await engine.events(remote).catch(() => null);
        if (page)
          answer = JSON.stringify({
            events: (page as any).items?.map((e: any) => e.kind || e.type),
          });
      }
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
