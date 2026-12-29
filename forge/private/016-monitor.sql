SET LOCAL search_path=aster;
ALTER TABLE sentinel_watch ADD COLUMN lease_until timestamptz,
 ADD COLUMN attempted timestamptz, ADD COLUMN attempts jsonb NOT NULL DEFAULT '[]';
CREATE INDEX sentinel_creator_history ON sentinel_reports ((data->'launch'->>'curveCreator'),mint,observed DESC)
 WHERE data->'launch'->>'curveCreator' IS NOT NULL;
CREATE INDEX sentinel_watch_owner ON sentinel_watch(owner,attempted DESC);
