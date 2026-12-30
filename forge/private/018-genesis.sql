SET LOCAL search_path=aster;
CREATE TABLE genesis_launches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES users,
 project uuid, revision int NOT NULL DEFAULT 1, draft jsonb NOT NULL,
 published jsonb, published_at timestamptz, hidden boolean NOT NULL DEFAULT false,
 featured boolean NOT NULL DEFAULT false, chain jsonb, synced timestamptz,
 created timestamptz NOT NULL DEFAULT now(), updated timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(owner,project) REFERENCES projects(owner,id)
);
CREATE UNIQUE INDEX genesis_asset ON genesis_launches ((chain->>'network'),(chain->>'mint')) WHERE chain IS NOT NULL;
CREATE INDEX genesis_owner ON genesis_launches(owner,updated DESC);
CREATE INDEX genesis_public ON genesis_launches(published_at DESC) WHERE published IS NOT NULL AND NOT hidden;
CREATE TABLE genesis_log (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), launch uuid NOT NULL REFERENCES genesis_launches,
 actor uuid REFERENCES users, kind text NOT NULL, payload jsonb NOT NULL, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX genesis_timeline ON genesis_log(launch,created DESC);
CREATE TABLE genesis_social (
 launch uuid REFERENCES genesis_launches, actor uuid REFERENCES users,
 kind text CHECK(kind IN ('vote','follow','waitlist','report')), note text NOT NULL DEFAULT '',
 created timestamptz DEFAULT now(), PRIMARY KEY(launch,actor,kind)
);
CREATE TABLE genesis_comments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), launch uuid NOT NULL REFERENCES genesis_launches,
 actor uuid NOT NULL REFERENCES users, body text NOT NULL, created timestamptz DEFAULT now());
CREATE INDEX genesis_thread ON genesis_comments(launch,created DESC);
CREATE TABLE genesis_receipts(network text NOT NULL, signature text NOT NULL, launch uuid NOT NULL REFERENCES genesis_launches,
 mint text NOT NULL, vault text NOT NULL, amount numeric(20,0) CHECK(amount>0), slot bigint NOT NULL, created timestamptz DEFAULT now(),
 PRIMARY KEY(network,signature));
GRANT SELECT,INSERT,UPDATE ON genesis_launches TO aster_web;
GRANT SELECT,INSERT ON genesis_log,genesis_comments,genesis_receipts TO aster_web;
GRANT SELECT,INSERT,DELETE ON genesis_social TO aster_web;
