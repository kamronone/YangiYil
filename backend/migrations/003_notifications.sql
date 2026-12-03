BEGIN;
CREATE TABLE IF NOT EXISTS notification_preferences (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT false,
 santa boolean NOT NULL DEFAULT true,
 capsule boolean NOT NULL DEFAULT true,
 advent boolean NOT NULL DEFAULT false,
 lang text NOT NULL DEFAULT 'uz' CHECK(lang IN ('uz','ru','en')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notification_outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('santa','gift','capsule','advent')),
 event_key text NOT NULL,
 due_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','sent','failed','uncertain','skipped')),
 created_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 UNIQUE(user_id,kind,event_key)
);
CREATE INDEX IF NOT EXISTS notification_pending_idx ON notification_outbox(due_at) WHERE status='pending';
COMMIT;
