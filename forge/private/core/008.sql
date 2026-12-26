BEGIN;
CREATE TABLE artifacts (
 id TEXT PRIMARY KEY,
 run TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
 agentId TEXT NOT NULL,
 path TEXT NOT NULL,
 content TEXT NOT NULL,
 bytes INTEGER NOT NULL CHECK(bytes BETWEEN 1 AND 24000),
 sha256 TEXT NOT NULL,
 created INTEGER NOT NULL
);
CREATE INDEX artifacts_run ON artifacts(run, created, id);
CREATE INDEX sessions_owner ON sessions(owner, expires DESC);
CREATE INDEX sandbox_owner ON sandbox_records(owner, created DESC);
CREATE INDEX flows_due ON flows(paused,due);
PRAGMA user_version=8;
COMMIT;
