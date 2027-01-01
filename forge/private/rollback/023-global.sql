-- Solo para una instalación vacía. Con actividad, revertir el código y conservar el libro.
BEGIN;
SET LOCAL search_path=aster;
SELECT pg_advisory_xact_lock(834023);
LOCK TABLE tn_accounts IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN IF EXISTS(SELECT FROM tn_accounts) THEN RAISE EXCEPTION 'Testnet accounts exist'; END IF; END $$;
DROP FUNCTION tn_apply(text,uuid,text,text,bigint,text,boolean),tn_reward(text,tn_tokens);
DROP TABLE tn_decisions,tn_positions,tn_stakes,tn_tokens,tn_events,tn_total,tn_accounts;
DROP FUNCTION tn_changed(),tn_record();
DELETE FROM migrations WHERE name='023-global.sql';
COMMIT;
