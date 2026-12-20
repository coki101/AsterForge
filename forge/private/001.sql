BEGIN;
CREATE TABLE IF NOT EXISTS forge_users(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 digest char(64) UNIQUE NOT NULL,
 revoked_at timestamptz
);
CREATE TABLE IF NOT EXISTS forge_agents(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL REFERENCES forge_users ON DELETE CASCADE,
 role text NOT NULL CHECK(role IN ('Researcher','Developer','Solana Analyst')),
 goal text NOT NULL CHECK(length(trim(goal)) BETWEEN 1 AND 1500),
 format text NOT NULL CHECK(format IN ('Brief','Checklist','Report')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner,id)
);
CREATE TABLE IF NOT EXISTS forge_runs(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL,
 agent_id uuid NOT NULL,
 FOREIGN KEY(owner,agent_id) REFERENCES forge_agents(owner,id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 conversation_id uuid UNIQUE,
 status text NOT NULL CHECK(status IN ('queued','running','failed','cancelled','completed'))
);
CREATE INDEX IF NOT EXISTS forge_history ON forge_runs(owner,created_at DESC);
COMMIT;
