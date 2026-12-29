SET LOCAL search_path=aster;
CREATE TABLE sentinel_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), mint text NOT NULL,
 observed timestamptz NOT NULL, data jsonb NOT NULL, UNIQUE(mint,observed)
);
CREATE INDEX sentinel_recent ON sentinel_reports(observed DESC);
CREATE TABLE sentinel_watch (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 target text NOT NULL, kind text NOT NULL, rule text NOT NULL, threshold numeric NOT NULL,
 minutes int NOT NULL, paused boolean DEFAULT false, due timestamptz DEFAULT now(), baseline jsonb, updated timestamptz,
 UNIQUE(owner,target,kind,rule)
);
CREATE INDEX sentinel_due ON sentinel_watch(due) WHERE NOT paused AND minutes>0;
CREATE TABLE sentinel_changes (
 watch uuid REFERENCES sentinel_watch ON DELETE CASCADE, observed timestamptz NOT NULL DEFAULT now(),
 evidence jsonb NOT NULL, PRIMARY KEY(watch,observed)
);
CREATE TABLE sentinel_proofs (
 project uuid PRIMARY KEY REFERENCES projects ON DELETE CASCADE, checked timestamptz NOT NULL DEFAULT now(), evidence jsonb NOT NULL
);
