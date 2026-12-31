SET LOCAL search_path=aster;
CREATE TABLE helios_snapshots (
 pool text NOT NULL, slot bigint NOT NULL, observed bigint NOT NULL, positions jsonb NOT NULL,
 PRIMARY KEY(pool,slot)
);
CREATE INDEX helios_window ON helios_snapshots(pool,observed);
CREATE TABLE helios_preferences(owner uuid PRIMARY KEY REFERENCES users, settings jsonb NOT NULL,updated timestamptz NOT NULL DEFAULT now());
CREATE TABLE helios_epochs(
 launch uuid PRIMARY KEY REFERENCES genesis_launches,network text NOT NULL CHECK(network='devnet'),signature text NOT NULL,
 pool text NOT NULL,policy text NOT NULL, start_at bigint NOT NULL,end_at bigint NOT NULL,first_slot bigint NOT NULL,last_slot bigint NOT NULL,
 total numeric(20,0) NOT NULL CHECK(total>0), weight numeric NOT NULL CHECK(weight>0),root text NOT NULL,manifest jsonb NOT NULL,
 created timestamptz DEFAULT now(), UNIQUE(network,signature),FOREIGN KEY(network,signature) REFERENCES genesis_receipts
);
CREATE TABLE helios_log(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid REFERENCES users, launch uuid REFERENCES genesis_launches,
 kind text NOT NULL,reference text NOT NULL, data jsonb NOT NULL,created timestamptz DEFAULT now(), UNIQUE(kind,reference)
);
CREATE INDEX helios_activity ON helios_log(owner,created DESC);
CREATE INDEX helios_evidence ON helios_log(launch,created DESC);
GRANT SELECT,INSERT ON helios_snapshots,helios_epochs,helios_log TO aster_web;
GRANT SELECT,INSERT,UPDATE ON helios_preferences TO aster_web;
