SET LOCAL search_path=aster;
CREATE TABLE development_data(
 site uuid NOT NULL REFERENCES development_sites(id) ON DELETE CASCADE,
 visitor text NOT NULL,
 name text NOT NULL,
 value jsonb NOT NULL,
 updated timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(site,visitor,name),
 CHECK(octet_length(value::text)<=16384)
);
