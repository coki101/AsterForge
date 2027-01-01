-- Ejecutar solo en una base efímera con las cuentas a, b y c.
DO $$
DECLARE k uuid:=gen_random_uuid(); u bigint;
BEGIN
 PERFORM tn_apply('a',k,'stake',null,100,'');
 PERFORM tn_apply('a',k,'stake',null,100,'');
 PERFORM tn_apply('b',gen_random_uuid(),'stake',null,300,'');
 PERFORM tn_apply('a',gen_random_uuid(),'launch','TST',1,'Test');
 PERFORM tn_apply('b',gen_random_uuid(),'buy','TST',100000000,'');
 SELECT units INTO u FROM tn_positions WHERE owner='b';
 ASSERT u>0 AND (SELECT cash=40000000000 FROM tn_accounts WHERE owner='a');
 PERFORM tn_apply('b',gen_random_uuid(),'sell','TST',u,'');
 BEGIN
 PERFORM tn_apply('b',gen_random_uuid(),'sell','TST',u,'');
 RAISE EXCEPTION 'double spend';
 EXCEPTION WHEN check_violation THEN NULL; END;
 PERFORM tn_apply('a',gen_random_uuid(),'unstake',null,100,'');
 PERFORM tn_apply('c',gen_random_uuid(),'stake',null,500,'');
 PERFORM tn_apply('a',gen_random_uuid(),'claim','TST',1,'');
 PERFORM tn_apply('b',gen_random_uuid(),'claim','TST',1,'');
 ASSERT (SELECT units=25000000000 FROM tn_positions WHERE owner='a');
 ASSERT (SELECT units=75000000000 FROM tn_positions WHERE owner='b');
 ASSERT (SELECT reserved=0 AND tn_reward('c',t)=0 FROM tn_tokens t);
 BEGIN
 PERFORM tn_apply('a',gen_random_uuid(),'claim','TST',1,'');
 RAISE EXCEPTION 'double claim';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
