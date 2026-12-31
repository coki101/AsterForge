SET LOCAL search_path=aster;
SET LOCAL lock_timeout='3s';
ALTER TABLE files ADD COLUMN folder text NOT NULL DEFAULT '' CHECK(length(folder)<=180),
 ADD COLUMN trashed timestamptz,
 ADD COLUMN series uuid,
 ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK(revision>0);
UPDATE files SET series=id;
ALTER TABLE files ALTER COLUMN series SET DEFAULT gen_random_uuid(), ALTER COLUMN series SET NOT NULL;
CREATE UNIQUE INDEX file_revisions ON files(owner,series,revision);
CREATE INDEX library_folder ON files(owner,folder,created DESC) WHERE trashed IS NULL;
CREATE TABLE account_requests(
 owner uuid PRIMARY KEY REFERENCES users,
 requested timestamptz NOT NULL DEFAULT now(),
 cancelled timestamptz
);
GRANT SELECT,INSERT,UPDATE ON account_requests TO aster_web;
CREATE INDEX helios_withdrawals ON helios_log ((data->>'pool'),((data->>'slot')::bigint)) WHERE kind='finalized' AND data->>'action'='withdraw';
CREATE INDEX research_queue_provider ON forge_searches(provider,updated DESC) WHERE attempt>0;
