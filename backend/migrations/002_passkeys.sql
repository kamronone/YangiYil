BEGIN;
CREATE TABLE IF NOT EXISTS passkeys (
 credential_id bytea PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 public_key bytea NOT NULL,
 sign_count bigint NOT NULL CHECK(sign_count>=0),
 created_at timestamptz NOT NULL DEFAULT now(),
 last_used_at timestamptz
);
CREATE INDEX IF NOT EXISTS passkeys_user_idx ON passkeys(user_id);
CREATE TABLE IF NOT EXISTS passkey_challenges (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 challenge bytea NOT NULL,
 purpose text NOT NULL CHECK(purpose IN ('register','login')),
 user_id uuid REFERENCES users(id) ON DELETE CASCADE,
 session_hash char(64),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '3 minutes',
 CHECK ((purpose='register' AND user_id IS NOT NULL AND session_hash IS NOT NULL) OR (purpose='login' AND user_id IS NULL AND session_hash IS NULL))
);
CREATE INDEX IF NOT EXISTS passkey_challenges_expiry_idx ON passkey_challenges(expires_at);
COMMIT;
