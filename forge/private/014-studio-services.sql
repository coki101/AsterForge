SET LOCAL search_path=aster;
ALTER TABLE development_sites ADD COLUMN handler text CHECK (octet_length(handler)<=16000);
CREATE TABLE studio_github_app (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 app_id bigint NOT NULL, slug text NOT NULL, client_id text NOT NULL,
 encrypted_secret text NOT NULL, created timestamptz NOT NULL DEFAULT now()
);
