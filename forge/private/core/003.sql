CREATE TABLE IF NOT EXISTS wallets(address TEXT PRIMARY KEY,owner TEXT UNIQUE NOT NULL REFERENCES accounts(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS wallet_challenges(id TEXT PRIMARY KEY,address TEXT NOT NULL,owner TEXT REFERENCES accounts(id) ON DELETE CASCADE,purpose TEXT NOT NULL,host TEXT NOT NULL,message TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS wallet_challenges_expiry ON wallet_challenges(expires);
PRAGMA user_version=3;
