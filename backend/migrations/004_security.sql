BEGIN;
CREATE TABLE IF NOT EXISTS telegram_login_replays (
 signature_hash char(64) PRIMARY KEY,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS telegram_login_replays_expiry_idx ON telegram_login_replays(expires_at);
CREATE TABLE IF NOT EXISTS auth_rate_buckets (
 scope text NOT NULL,
 bucket timestamptz NOT NULL,
 hits integer NOT NULL CHECK(hits>0),
 PRIMARY KEY(scope,bucket)
);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS authenticated_at timestamptz;
ALTER TABLE sessions ALTER COLUMN authenticated_at SET DEFAULT now();
COMMIT;
