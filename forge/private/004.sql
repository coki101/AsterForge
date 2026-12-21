BEGIN;
SELECT pg_advisory_xact_lock(818119,4);
SET LOCAL search_path=studio;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS retired(owner uuid REFERENCES accounts ON DELETE CASCADE,agent uuid,PRIMARY KEY(owner,agent));
CREATE TABLE IF NOT EXISTS inbox(seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 owner uuid NOT NULL REFERENCES accounts ON DELETE CASCADE, at timestamptz NOT NULL DEFAULT clock_timestamp(),
 category text NOT NULL, label text NOT NULL, destination text NOT NULL, seen boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS inbox_owner ON inbox(owner,seq DESC);
CREATE INDEX IF NOT EXISTS jobs_by_agent ON jobs(owner,agent,created DESC);
CREATE OR REPLACE FUNCTION signal_command() RETURNS trigger LANGUAGE plpgsql SET search_path=studio AS $$
DECLARE kind text:='Information'; msg text; dest text;
BEGIN
 CASE TG_TABLE_NAME
 WHEN 'sessions' THEN kind:='Security'; msg:='Session opened'; dest:='settings';
 WHEN 'versions' THEN msg:=CASE WHEN new.version=1 THEN 'Agent created' WHEN (new.config->>'archived')::boolean THEN 'Agent archived' ELSE 'Agent updated' END; dest:='agents/'||new.agent;
 WHEN 'retired' THEN msg:='Agent deleted'; dest:='agents';
 WHEN 'plans' THEN
  IF TG_OP='UPDATE' AND (new.hour,new.zone,new.paused,new.version) IS NOT DISTINCT FROM (old.hour,old.zone,old.paused,old.version) THEN RETURN new; END IF;
  kind:='Automation'; msg:=CASE WHEN new.paused THEN 'Automation paused' ELSE 'Automation scheduled' END; dest:='plans';
 WHEN 'jobs' THEN
  IF TG_OP='UPDATE' AND new.status=old.status THEN RETURN new; END IF;
  kind:=CASE new.status WHEN 'completed' THEN 'Completed' WHEN 'failed' THEN 'Error' ELSE kind END;
  msg:=CASE new.status WHEN 'completed' THEN 'Mission completed · report generated' WHEN 'running' THEN 'Mission started' ELSE 'Mission '||new.status END;
  dest:='history/'||new.id;
 END CASE;
 INSERT INTO inbox(owner,category,label,destination) VALUES(new.owner,kind,msg,dest);
 RETURN new;
END $$;
CREATE OR REPLACE TRIGGER notify_session AFTER INSERT ON sessions FOR EACH ROW EXECUTE FUNCTION signal_command();
CREATE OR REPLACE TRIGGER notify_version AFTER INSERT ON versions FOR EACH ROW EXECUTE FUNCTION signal_command();
CREATE OR REPLACE TRIGGER notify_remove AFTER INSERT ON retired FOR EACH ROW EXECUTE FUNCTION signal_command();
CREATE OR REPLACE TRIGGER notify_plan AFTER INSERT OR UPDATE ON plans FOR EACH ROW EXECUTE FUNCTION signal_command();
CREATE OR REPLACE TRIGGER notify_job AFTER INSERT OR UPDATE ON jobs FOR EACH ROW EXECUTE FUNCTION signal_command();
-- Serialize competing account mutations even across overlapping deploys.
CREATE OR REPLACE FUNCTION guard_instance() RETURNS trigger LANGUAGE plpgsql SET search_path=studio AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext(new.owner::text),hashtext(new.agent::text));
 IF EXISTS(SELECT FROM retired WHERE owner=new.owner AND agent=new.agent)
 OR (TG_TABLE_NAME='retired' AND EXISTS(SELECT FROM jobs WHERE owner=new.owner AND agent=new.agent AND status IN ('queued','running','awaiting_approval'))) THEN
 RAISE EXCEPTION 'inactive' USING ERRCODE='23505';
 END IF;
 IF TG_TABLE_NAME='jobs' OR TG_TABLE_NAME='plans' THEN
  IF NOT EXISTS(SELECT FROM versions WHERE owner=new.owner AND agent=new.agent AND version=new.version AND NOT (config->>'archived')::boolean AND version=(SELECT max(version) FROM versions WHERE owner=new.owner AND agent=new.agent)) THEN
  RAISE EXCEPTION 'stale' USING ERRCODE='23505';
  END IF;
 END IF;
 RETURN new;
END $$;
CREATE OR REPLACE TRIGGER guard_job BEFORE INSERT ON jobs FOR EACH ROW EXECUTE FUNCTION guard_instance();
CREATE OR REPLACE TRIGGER guard_plan BEFORE INSERT ON plans FOR EACH ROW EXECUTE FUNCTION guard_instance();
CREATE OR REPLACE TRIGGER guard_version BEFORE INSERT ON versions FOR EACH ROW EXECUTE FUNCTION guard_instance();
CREATE OR REPLACE TRIGGER guard_retired BEFORE INSERT ON retired FOR EACH ROW EXECUTE FUNCTION guard_instance();
COMMIT;
