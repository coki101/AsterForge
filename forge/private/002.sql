BEGIN;
SELECT pg_advisory_xact_lock(818119, 2);
CREATE SCHEMA IF NOT EXISTS studio;
SET LOCAL search_path=studio;
CREATE TABLE IF NOT EXISTS accounts(id uuid primary key default gen_random_uuid(),name text unique not null,salt text not null,verifier text not null);
CREATE TABLE IF NOT EXISTS members(owner uuid references accounts on delete cascade,member uuid references accounts on delete cascade,role text check(role in ('owner','editor','viewer')),primary key(owner,member));
CREATE TABLE IF NOT EXISTS sessions(digest text primary key,owner uuid references accounts on delete cascade,expires timestamptz not null);
CREATE INDEX IF NOT EXISTS expiration on sessions(expires);
CREATE TABLE IF NOT EXISTS versions(owner uuid references accounts on delete cascade,agent uuid,version integer,config jsonb not null,created timestamptz default now(),primary key(owner,agent,version));
CREATE TABLE IF NOT EXISTS jobs(id uuid primary key default gen_random_uuid(),owner uuid not null,agent uuid not null,version int not null,request text not null,status text default 'queued' check(status in ('queued','running','awaiting_approval','completed','failed','cancelled')),created timestamptz default now(),started timestamptz,result jsonb,share uuid unique,previous uuid,attempt int default 0,unique(owner,request),unique(owner,id),foreign key(owner,agent,version) references versions on delete cascade,foreign key(owner,previous) references jobs(owner,id) on delete cascade);
CREATE INDEX IF NOT EXISTS history on jobs(owner,created desc);
CREATE INDEX IF NOT EXISTS ready on jobs(status,created);
CREATE TABLE IF NOT EXISTS events(seq bigint generated always as identity primary key,job uuid references jobs on delete cascade,at timestamptz default clock_timestamp(),action text not null);
CREATE INDEX IF NOT EXISTS cursor_index on events(job,seq);
CREATE TABLE IF NOT EXISTS plans(owner uuid,agent uuid,version int not null,zone text not null,hour int check(hour between 0 and 23),due timestamptz,paused boolean default false,primary key(owner,agent),foreign key(owner,agent,version) references versions on delete cascade);
CREATE INDEX IF NOT EXISTS due_index on plans(due) where not paused;
CREATE TABLE IF NOT EXISTS audit(owner uuid references accounts on delete cascade,at timestamptz default now(),action text not null);
CREATE OR REPLACE FUNCTION trace() returns trigger language plpgsql set search_path=studio as $$
BEGIN
 INSERT INTO audit(owner,action) values(new.owner,TG_TABLE_NAME||' '||TG_OP);
 IF TG_TABLE_NAME='jobs' THEN
  IF TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status THEN
   INSERT INTO events(job,action) values(new.id,new.status);
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER trace_jobs AFTER INSERT OR UPDATE ON jobs FOR EACH ROW EXECUTE FUNCTION trace();
CREATE OR REPLACE TRIGGER trace_versions AFTER INSERT ON versions FOR EACH ROW EXECUTE FUNCTION trace();
CREATE OR REPLACE TRIGGER trace_plans AFTER INSERT OR UPDATE ON plans FOR EACH ROW EXECUTE FUNCTION trace();
CREATE OR REPLACE TRIGGER trace_sessions AFTER INSERT ON sessions FOR EACH ROW EXECUTE FUNCTION trace();
COMMIT;
