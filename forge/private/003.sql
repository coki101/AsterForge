-- Optional private text explicitly saved by the owner. Never included in summary().
ALTER TABLE studio.jobs ADD COLUMN IF NOT EXISTS analysis text;
