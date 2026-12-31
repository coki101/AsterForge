SET LOCAL search_path=aster;
CREATE TABLE nexus_tape(
 mint text NOT NULL,pool text NOT NULL,trade_id text NOT NULL,
 observed timestamptz NOT NULL,tick jsonb NOT NULL,
 PRIMARY KEY(mint,pool,trade_id),
 CHECK(length(trade_id) BETWEEN 1 AND 256 AND jsonb_typeof(tick)='object')
);
CREATE INDEX nexus_tape_latest ON nexus_tape(mint,pool,observed DESC);
CREATE INDEX nexus_tape_expiry ON nexus_tape(observed);
GRANT SELECT,INSERT,DELETE ON nexus_tape TO aster_web;
