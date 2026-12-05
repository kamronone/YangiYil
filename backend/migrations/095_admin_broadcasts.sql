BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_username varchar(32);
ALTER TABLE users ADD COLUMN IF NOT EXISTS broadcast_opted_in_at timestamptz;
CREATE TABLE IF NOT EXISTS admin_broadcasts (
 id uuid PRIMARY KEY,
 created_by uuid NOT NULL REFERENCES users(id),
 body varchar(1000) NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 1000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS admin_broadcast_recipients (
 broadcast_id uuid NOT NULL REFERENCES admin_broadcasts(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed','uncertain','skipped')),
 claimed_at timestamptz,
 PRIMARY KEY (broadcast_id,user_id)
);
CREATE INDEX IF NOT EXISTS admin_broadcast_pending_idx ON admin_broadcast_recipients(broadcast_id,user_id) WHERE status='pending';
COMMIT;
