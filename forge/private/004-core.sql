CREATE SCHEMA IF NOT EXISTS aster;
SET LOCAL search_path=aster;
CREATE TABLE users(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), wallet text UNIQUE NOT NULL,
 roles text[] NOT NULL DEFAULT '{User}' CHECK(roles <@ ARRAY['User','Creator','Contributor','Moderator','Administrator','System']),
 profile jsonb NOT NULL DEFAULT '{}', preferences jsonb NOT NULL DEFAULT '{}',
 created timestamptz DEFAULT now(), active timestamptz DEFAULT now());
CREATE UNIQUE INDEX username ON users(lower(profile->>'username'));
CREATE TABLE followers(owner uuid REFERENCES users, follower uuid REFERENCES users, PRIMARY KEY(owner,follower),CHECK(owner<>follower));
CREATE TABLE sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES users, digest text UNIQUE NOT NULL, device text, expires timestamptz NOT NULL);
CREATE INDEX devices ON sessions(owner,expires);
CREATE TABLE challenges(id uuid PRIMARY KEY, wallet text NOT NULL, origin text NOT NULL,message text NOT NULL, expires timestamptz NOT NULL);
CREATE INDEX expiry ON challenges(expires);
CREATE TABLE projects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES users, title text NOT NULL, body jsonb DEFAULT '{}', created timestamptz DEFAULT now(), UNIQUE(owner,id));
CREATE TABLE members(project uuid REFERENCES projects, member uuid REFERENCES users, role text CHECK(role IN ('Contributor','Moderator')), PRIMARY KEY(project,member));
CREATE TABLE conversations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES users, project uuid, title text NOT NULL, archived boolean DEFAULT false, created timestamptz DEFAULT now(), UNIQUE(owner,id),FOREIGN KEY(owner,project) REFERENCES projects(owner,id));
CREATE TYPE phase AS ENUM('CREATED','QUEUED','RUNNING','WAITING_FOR_INPUT','WAITING_FOR_APPROVAL','WAITING_FOR_PROVIDER','PAUSED','COMPLETED','FAILED','CANCELLED','EXPIRED');
CREATE TABLE runs(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner uuid NOT NULL REFERENCES users, project uuid, conversation uuid, parent uuid,
 agent text NOT NULL CHECK(agent IN ('prometheus','genesis','sentinel','helios','nexus')),
 input jsonb NOT NULL, output jsonb, status phase NOT NULL DEFAULT 'QUEUED', progress int DEFAULT 0 CHECK(progress BETWEEN 0 AND 100), step text,
 provider text,model text,usage jsonb DEFAULT '{}',error text, request uuid NOT NULL, created timestamptz DEFAULT now(),
 started timestamptz,finished timestamptz,expires timestamptz DEFAULT now()+interval '1 day',
 UNIQUE(owner,id),UNIQUE(owner,request),FOREIGN KEY(owner,project) REFERENCES projects(owner,id),
 FOREIGN KEY(owner,conversation) REFERENCES conversations(owner,id) ON DELETE CASCADE, FOREIGN KEY(owner,parent) REFERENCES runs(owner,id) ON DELETE SET NULL (parent));
CREATE TABLE tasks(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner uuid NOT NULL,run uuid NOT NULL, position int NOT NULL,
 spec jsonb NOT NULL, status phase NOT NULL DEFAULT 'QUEUED', output jsonb,usage jsonb,attempt int DEFAULT 0,
 due timestamptz DEFAULT now(),lease uuid,priority int DEFAULT 0,created timestamptz DEFAULT now(),
 UNIQUE(run,position), FOREIGN KEY(owner,run) REFERENCES runs(owner,id) ON DELETE CASCADE);
CREATE INDEX ready ON tasks(status,priority DESC,due);
CREATE TABLE files(id uuid PRIMARY KEY,owner uuid NOT NULL REFERENCES users,name text NOT NULL,mime text NOT NULL,bytes int NOT NULL CHECK(bytes>0),public boolean DEFAULT false,created timestamptz DEFAULT now(),UNIQUE(owner,id));
CREATE TABLE messages(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, owner uuid NOT NULL,conversation uuid NOT NULL,role text CHECK(role IN ('user','assistant')),content text NOT NULL,attachment uuid,run uuid,created timestamptz DEFAULT now(),
 FOREIGN KEY(owner,attachment) REFERENCES files(owner,id), FOREIGN KEY(owner,conversation) REFERENCES conversations(owner,id) ON DELETE CASCADE,FOREIGN KEY(owner,run) REFERENCES runs(owner,id) ON DELETE CASCADE);
CREATE INDEX context ON messages(owner,conversation,id);
CREATE TABLE events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner uuid NOT NULL REFERENCES users, type text NOT NULL, source text DEFAULT 'core',version int DEFAULT 1,correlation uuid DEFAULT gen_random_uuid(),project uuid REFERENCES projects, data jsonb NOT NULL,created timestamptz DEFAULT now(),processed timestamptz);
CREATE TABLE notifications(id bigint PRIMARY KEY REFERENCES events,owner uuid NOT NULL REFERENCES users,type text NOT NULL,seen boolean DEFAULT false,created timestamptz DEFAULT now());
CREATE TABLE usage(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner uuid NOT NULL REFERENCES users,run uuid,provider text,model text,tokens int CHECK(tokens>=0),created timestamptz DEFAULT now());
CREATE TABLE credentials(owner uuid REFERENCES users, provider text,cipher text NOT NULL, PRIMARY KEY(owner,provider));
CREATE TABLE transactions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner uuid NOT NULL REFERENCES users,network text NOT NULL CHECK(network IN ('mainnet-beta','devnet','testnet')),signature text NOT NULL,status text DEFAULT 'pending' CHECK(status IN ('pending','confirmed','failed')),slot bigint,created timestamptz DEFAULT now(),UNIQUE(owner,network,signature));
-- Versioned domain records. Parent links are scoped to one owner.
CREATE TABLE records(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner uuid NOT NULL REFERENCES users,project uuid,parent uuid,
 kind text NOT NULL, key text NOT NULL,version integer NOT NULL DEFAULT 1 CHECK(version>0),body jsonb NOT NULL,
 network text,mint text,amount numeric(78,0),tx uuid REFERENCES transactions,created timestamptz DEFAULT now(),
 CHECK(amount IS NULL OR (network IN ('mainnet-beta','devnet','testnet') AND network IS NOT NULL AND mint IS NOT NULL)),
 UNIQUE(owner,id),FOREIGN KEY(owner,project) REFERENCES projects(owner,id),FOREIGN KEY(owner,parent) REFERENCES records(owner,id),
 UNIQUE NULLS NOT DISTINCT(owner,project,kind,key,version));
CREATE INDEX lineage ON records(owner,parent,kind);
CREATE INDEX pending ON events(id) WHERE processed IS NULL;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['projects','conversations','runs','tasks','messages','files','events','notifications','usage','transactions','records']
 LOOP EXECUTE format('CREATE INDEX ON aster.%I(owner,created DESC,id)',t); END LOOP;
END $$;
