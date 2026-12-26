ALTER TABLE runs ADD COLUMN mode TEXT NOT NULL DEFAULT 'sequential' CHECK(mode IN ('sequential','parallel','coordinated'));
PRAGMA user_version=5;
