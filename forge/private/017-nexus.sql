SET LOCAL search_path=aster;
CREATE TABLE nexus_bars(mint text NOT NULL,pool text NOT NULL,frame int NOT NULL,t bigint NOT NULL,bar jsonb NOT NULL,PRIMARY KEY(mint,pool,frame,t));
CREATE INDEX nexus_age ON nexus_bars(t);
CREATE TABLE nexus_profiles(owner uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,state jsonb NOT NULL,due timestamptz,revision int NOT NULL DEFAULT 0);
CREATE INDEX nexus_due ON nexus_profiles(due) WHERE due IS NOT NULL;
CREATE TABLE nexus_log(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner uuid REFERENCES users ON DELETE CASCADE,kind text NOT NULL,mint text,created timestamptz NOT NULL DEFAULT now(),data jsonb NOT NULL);
CREATE INDEX nexus_history ON nexus_log(owner,kind,created DESC);
CREATE TABLE nexus_battle(season text PRIMARY KEY,state jsonb NOT NULL,due timestamptz NOT NULL);
