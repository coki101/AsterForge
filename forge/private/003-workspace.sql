-- Additive local workspace migration. Apply explicitly to the existing PostgreSQL database.
BEGIN;
CREATE SCHEMA IF NOT EXISTS studio;
CREATE TABLE IF NOT EXISTS studio.af_workspace (
 id text PRIMARY KEY CHECK (id = 'local'), created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO studio.af_workspace(id) VALUES ('local') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS studio.af_revision (
 workspace text REFERENCES studio.af_workspace(id), collection text NOT NULL,
 revision bigint NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace, collection)
);
CREATE TABLE IF NOT EXISTS studio.af_record (
 workspace text NOT NULL, collection text NOT NULL, id text NOT NULL,
 position integer NOT NULL CHECK(position >= 0), body jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace, collection, id),
 FOREIGN KEY(workspace, collection) REFERENCES studio.af_revision ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS studio.af_message (
 workspace text NOT NULL, collection text NOT NULL CHECK(collection = 'conversations'),
 conversation text NOT NULL, id text NOT NULL, position integer NOT NULL CHECK(position >= 0),
 body jsonb NOT NULL, PRIMARY KEY(workspace, conversation, id),
 FOREIGN KEY(workspace, collection, conversation) REFERENCES studio.af_record ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS studio.af_file (
 id uuid PRIMARY KEY, workspace text NOT NULL REFERENCES studio.af_workspace(id),
 name text NOT NULL, type text NOT NULL, content bytea NOT NULL CHECK(octet_length(content) <= 10485760),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS af_file_workspace_date ON studio.af_file(workspace, created_at DESC);
CREATE TABLE IF NOT EXISTS studio.af_activity (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 workspace text NOT NULL REFERENCES studio.af_workspace(id),
 collection text NOT NULL, operation text NOT NULL, at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS af_activity_workspace_time ON studio.af_activity(workspace, at DESC);
COMMIT;
