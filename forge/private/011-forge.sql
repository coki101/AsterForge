SET LOCAL search_path=aster;
CREATE TABLE forge_drafts (
 project uuid PRIMARY KEY,owner uuid NOT NULL,conversation uuid NOT NULL,mode text NOT NULL,
 revision integer NOT NULL DEFAULT 1,stage text NOT NULL DEFAULT 'draft',fields jsonb NOT NULL,
 updated timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(owner,project) REFERENCES projects(owner,id),
 FOREIGN KEY(owner,conversation) REFERENCES conversations(owner,id)
);
CREATE TABLE forge_history (
 project uuid REFERENCES forge_drafts(project),revision integer NOT NULL,
 fields jsonb NOT NULL,stage text NOT NULL,created timestamptz DEFAULT now(),PRIMARY KEY(project,revision)
);
CREATE TABLE forge_searches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),project uuid REFERENCES forge_drafts(project),owner uuid NOT NULL,
 query text NOT NULL,provider text NOT NULL,status text NOT NULL DEFAULT 'queued',
 due timestamptz DEFAULT now(),attempt integer DEFAULT 0,lease uuid,error text,
 created timestamptz DEFAULT now(),updated timestamptz DEFAULT now(),
 FOREIGN KEY(owner,project) REFERENCES projects(owner,id)
);
CREATE INDEX forge_queue ON forge_searches(status,due);
CREATE TABLE forge_sources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),project uuid REFERENCES forge_drafts(project),url text NOT NULL,
 evidence jsonb NOT NULL,previous jsonb,annotation jsonb NOT NULL DEFAULT '{}',
 retrieved timestamptz DEFAULT now(),UNIQUE(project,url)
);
CREATE TABLE forge_entries (
 project uuid REFERENCES publications ON DELETE CASCADE,week date NOT NULL,
 entered timestamptz DEFAULT now(),PRIMARY KEY(project,week)
);
CREATE TABLE forge_handoffs (
 project uuid REFERENCES forge_drafts(project),revision integer NOT NULL,manifest jsonb NOT NULL,
 created timestamptz DEFAULT now(),PRIMARY KEY(project,revision)
);
CREATE INDEX forge_recent ON forge_drafts(owner,updated DESC);
CREATE INDEX forge_sources_project ON forge_sources(project,retrieved DESC);
