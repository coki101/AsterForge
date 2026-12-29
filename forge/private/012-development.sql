SET LOCAL search_path=aster;
CREATE TABLE development (
 project uuid PRIMARY KEY, owner uuid NOT NULL, conversation uuid NOT NULL,
 revision int NOT NULL DEFAULT 1, manifest jsonb NOT NULL, plan jsonb NOT NULL,
 FOREIGN KEY(owner,project) REFERENCES projects(owner,id),
 FOREIGN KEY(owner,conversation) REFERENCES conversations(owner,id)
);
CREATE TABLE development_versions (
 project uuid REFERENCES development, revision int NOT NULL, label text NOT NULL,
 files jsonb NOT NULL, symbols jsonb NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(project,revision)
);
CREATE TABLE development_jobs (
 id uuid PRIMARY KEY, project uuid REFERENCES development, revision int NOT NULL,
 target text NOT NULL, remote boolean NOT NULL, instruction text NOT NULL, created timestamptz DEFAULT now()
);
CREATE INDEX development_recent ON development_jobs(project,created DESC);
CREATE TABLE development_sites (
 project uuid PRIMARY KEY REFERENCES development, id uuid UNIQUE DEFAULT gen_random_uuid(),
 revision int NOT NULL, html text NOT NULL, created timestamptz DEFAULT now()
);
