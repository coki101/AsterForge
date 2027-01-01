SET LOCAL search_path=aster;
CREATE TABLE tn_accounts(
 owner text PRIMARY KEY, cash bigint NOT NULL DEFAULT 50000000000 CHECK(cash>=0),
 available bigint NOT NULL DEFAULT 10000 CHECK(available>=0),
 stake bigint NOT NULL DEFAULT 0 CHECK(stake>=0 AND stake+available=10000)
);
CREATE TABLE tn_total(id boolean PRIMARY KEY CHECK(id), stake bigint NOT NULL CHECK(stake>=0));
INSERT INTO tn_total VALUES(true,0);
CREATE TABLE tn_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, owner text NOT NULL REFERENCES tn_accounts,
 command uuid NOT NULL, action text NOT NULL, symbol text, quantity bigint NOT NULL DEFAULT 0,
 usd bigint NOT NULL DEFAULT 0, fee bigint NOT NULL DEFAULT 0, price numeric,
 agent text NOT NULL, created timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(owner,command)
);
CREATE INDEX tn_history ON tn_events(owner,id DESC);
CREATE INDEX tn_tape ON tn_events(symbol,id DESC) WHERE price IS NOT NULL;
CREATE INDEX tn_public ON tn_events(id DESC) WHERE price IS NOT NULL OR action='launch';
CREATE TABLE tn_stakes(owner text REFERENCES tn_accounts, id bigint REFERENCES tn_events, stake bigint NOT NULL, PRIMARY KEY(owner,id));
CREATE TABLE tn_tokens(
 symbol text PRIMARY KEY, name text NOT NULL, id bigint UNIQUE NOT NULL REFERENCES tn_events,
 contract uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(), eligible bigint NOT NULL,
 usd bigint NOT NULL DEFAULT 10000000000 CHECK(usd>0),
 units bigint NOT NULL DEFAULT 900000000000 CHECK(units>0),
 reserved bigint NOT NULL DEFAULT 100000000000 CHECK(reserved BETWEEN 0 AND 100000000000),
 signal jsonb, due timestamptz, retries int DEFAULT 0
);
CREATE INDEX tn_due ON tn_tokens(due) WHERE due IS NOT NULL;
CREATE TABLE tn_positions(
 owner text REFERENCES tn_accounts, symbol text REFERENCES tn_tokens,
 units bigint NOT NULL DEFAULT 0 CHECK(units>=0), cost bigint NOT NULL DEFAULT 0 CHECK(cost>=0),
 realized bigint NOT NULL DEFAULT 0, claimed bigint NOT NULL DEFAULT 0,
 auto boolean NOT NULL DEFAULT false, peak numeric DEFAULT 0, last_tick bigint,
 PRIMARY KEY(owner,symbol)
);
CREATE INDEX tn_auto ON tn_positions(symbol,last_tick) WHERE auto;
-- Exact per-token accumulator: the launch fixes numerator, denominator and checkpoint.
CREATE FUNCTION tn_reward(who text, t tn_tokens) RETURNS bigint LANGUAGE sql STABLE AS $$
 SELECT coalesce(div(100000000000::numeric*(SELECT stake FROM tn_stakes WHERE owner=who AND id<t.id ORDER BY id DESC LIMIT 1),nullif(t.eligible,0)),0)::bigint
$$;
CREATE FUNCTION tn_apply(who text, req uuid, op text, sym text, amount bigint, title text, bot boolean DEFAULT false)
RETURNS bigint LANGUAGE plpgsql SET search_path=aster AS $$
DECLARE a tn_accounts; t tn_tokens; p tn_positions; eid bigint; qty bigint:=0; money bigint:=0;
 charge bigint:=0; basis bigint; actor text; rate numeric;
BEGIN
 -- Commit order also defines eligibility and the SSE cursor.
 PERFORM pg_advisory_xact_lock(834023);
 SELECT id INTO eid FROM tn_events WHERE owner=who AND command=req;
 IF FOUND THEN RETURN eid; END IF;
 SELECT * INTO STRICT a FROM tn_accounts WHERE owner=who FOR UPDATE;
 IF amount IS NULL OR amount<1 OR amount>1000000000000 THEN RAISE check_violation; END IF;
 actor:=CASE WHEN bot THEN 'NEXUS' ELSE 'Participant' END;
 IF op='launch' THEN
   IF sym !~ '^[A-Z][A-Z0-9]{1,9}$' OR sym IN ('ASTERF','SOL','USDC','USDT','BTC','ETH') OR length(title) NOT BETWEEN 2 AND 32 THEN RAISE check_violation; END IF;
   actor:='GENESIS'; money:=-10000000000;
 ELSIF op IN ('stake','unstake') THEN
   actor:='HELIOS'; qty:=CASE WHEN op='stake' THEN amount ELSE -amount END;
   UPDATE tn_accounts SET available=available-qty,stake=stake+qty WHERE owner=who;
   UPDATE tn_total SET stake=stake+qty;
 ELSE
   SELECT * INTO STRICT t FROM tn_tokens WHERE symbol=sym FOR UPDATE;
   INSERT INTO tn_positions(owner,symbol) VALUES(who,sym) ON CONFLICT DO NOTHING;
   SELECT * INTO STRICT p FROM tn_positions WHERE owner=who AND symbol=sym FOR UPDATE;
   IF op='claim' THEN
     actor:='HELIOS'; qty:=tn_reward(who,t)-p.claimed;
     IF qty<=0 THEN RAISE check_violation; END IF;
     UPDATE tn_tokens SET reserved=reserved-qty WHERE symbol=sym;
     UPDATE tn_positions SET claimed=claimed+qty,units=units+qty WHERE owner=who AND symbol=sym;
   ELSIF op IN ('enable','disable') THEN
     IF op='enable' AND (SELECT count(*) FROM tn_positions WHERE owner=who AND auto)>=5 THEN RAISE check_violation; END IF;
     UPDATE tn_positions SET auto=(op='enable'),last_tick=null WHERE owner=who AND symbol=sym;
     UPDATE tn_tokens SET due=now() WHERE symbol=sym;
   ELSIF op IN ('buy','sell') THEN
     IF op='buy' THEN
       money:=-amount; charge:=(amount*3+999)/1000;
       qty:=div(t.units::numeric*(amount-charge),t.usd+amount-charge);
       IF qty<=0 OR amount>t.usd/20 THEN RAISE check_violation; END IF;
       UPDATE tn_positions SET cost=cost+amount,units=units+qty,peak=greatest(peak,t.usd::numeric/t.units) WHERE owner=who AND symbol=sym;
     ELSE
       qty:=-amount;
       IF amount>p.units THEN RAISE check_violation; END IF;
       money:=div(t.usd::numeric*amount,t.units+amount);
       charge:=(money*3+999)/1000; money:=money-charge;
       IF money<=0 THEN RAISE check_violation; END IF;
       basis:=div(p.cost::numeric*amount,p.units);
       UPDATE tn_positions SET cost=cost-basis,units=units-amount,realized=realized+money-basis,
         peak=CASE WHEN units=amount THEN 0 ELSE peak END WHERE owner=who AND symbol=sym;
     END IF;
     UPDATE tn_tokens SET usd=usd-money-charge,units=units-qty,due=now(),retries=0 WHERE symbol=sym RETURNING usd::numeric/units INTO rate;
   ELSE RAISE check_violation;
   END IF;
 END IF;
 UPDATE tn_accounts SET cash=cash+money WHERE owner=who;
 INSERT INTO tn_events(owner,command,action,symbol,quantity,usd,fee,price,agent)
 VALUES(who,req,op,sym,qty,money,charge,rate,actor) RETURNING id INTO eid;
 IF op='launch' THEN
   INSERT INTO tn_tokens(symbol,name,id,eligible,due) SELECT sym,title,eid,stake,now() FROM tn_total;
 ELSIF op IN ('stake','unstake') THEN
   INSERT INTO tn_stakes SELECT owner,eid,stake FROM tn_accounts WHERE owner=who;
 END IF;
 RETURN eid;
END $$;
GRANT SELECT,INSERT,UPDATE ON tn_accounts,tn_total,tn_tokens,tn_positions TO aster_web;
GRANT SELECT,INSERT ON tn_events,tn_stakes TO aster_web;
GRANT USAGE ON SEQUENCE tn_events_id_seq TO aster_web;
ALTER TABLE tn_total ADD COLUMN revision bigint NOT NULL DEFAULT 0;
CREATE FUNCTION tn_changed() RETURNS trigger LANGUAGE plpgsql SET search_path=aster AS $$
BEGIN UPDATE tn_total SET revision=revision+1; RETURN NULL; END $$;
CREATE TRIGGER tn_changed AFTER INSERT ON tn_events FOR EACH STATEMENT EXECUTE FUNCTION tn_changed();
CREATE TRIGGER tn_analysis AFTER UPDATE OF signal ON tn_tokens FOR EACH ROW WHEN(NEW.signal IS DISTINCT FROM OLD.signal) EXECUTE FUNCTION tn_changed();
CREATE TABLE tn_decisions(
 symbol text REFERENCES tn_tokens, revision bigint, recorded timestamptz NOT NULL DEFAULT clock_timestamp(),
 signal jsonb NOT NULL, PRIMARY KEY(symbol,revision)
);
GRANT SELECT,INSERT ON tn_decisions TO aster_web;
CREATE FUNCTION tn_record() RETURNS trigger LANGUAGE plpgsql SET search_path=aster AS $$
BEGIN
 INSERT INTO tn_decisions SELECT NEW.symbol,revision,clock_timestamp(),NEW.signal FROM tn_total;
 RETURN NULL;
END $$;
CREATE TRIGGER tn_record AFTER UPDATE OF signal ON tn_tokens FOR EACH ROW WHEN(NEW.signal IS DISTINCT FROM OLD.signal) EXECUTE FUNCTION tn_record();
