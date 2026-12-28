SET LOCAL search_path=aster;
ALTER TABLE files ADD COLUMN original_public boolean;
UPDATE files SET original_public=public;
ALTER TABLE files ALTER COLUMN original_public SET NOT NULL;
ALTER TABLE interactions ADD COLUMN id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid();
