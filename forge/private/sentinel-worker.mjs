import { setTimeout as wait } from "node:timers/promises";
import { pool } from "./core/db.ts";
import { enabled } from "./core/features.ts";
import { tick } from "./core/sentinel/watch.ts";
if (!enabled("sentinel") || process.env.FEATURE_SENTINEL_MONITORING === "false")
  throw new Error("Monitoring disabled");
const db = pool(),
  abort = new AbortController();
for (const name of ["SIGINT", "SIGTERM"])
  process.once(name, () => abort.abort());
try {
  do {
    await tick(db).catch(() =>
      console.warn(new Date().toISOString(), "Check deferred"),
    );
    if (process.argv.includes("--once")) break;
    await wait(60000, null, { signal: abort.signal }).catch(() => {});
  } while (!abort.signal.aborted);
} finally {
  await db.end();
}
