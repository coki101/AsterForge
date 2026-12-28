SET LOCAL search_path=aster;
CREATE TABLE alerts(id uuid PRIMARY KEY,owner uuid NOT NULL,active boolean NOT NULL DEFAULT true,due timestamptz NOT NULL DEFAULT now(),checked timestamptz,price text,error text,FOREIGN KEY(owner,id) REFERENCES records(owner,id));
CREATE INDEX alerts_due ON alerts(due) WHERE active;
CREATE INDEX alerts_owner ON alerts(owner,active);
