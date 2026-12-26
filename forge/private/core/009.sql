BEGIN;
ALTER TABLE sandbox_records ADD COLUMN artifactId TEXT REFERENCES artifacts(id) ON DELETE SET NULL;
CREATE INDEX sandbox_artifact ON sandbox_records(artifactId);
PRAGMA user_version=9;
COMMIT;
