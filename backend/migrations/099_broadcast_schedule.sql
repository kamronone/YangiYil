BEGIN;
ALTER TABLE admin_broadcasts ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;
ALTER TABLE admin_broadcasts ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
CREATE INDEX IF NOT EXISTS admin_broadcasts_due_idx ON admin_broadcasts(scheduled_at,id) WHERE scheduled_at IS NOT NULL AND cancelled_at IS NULL;
COMMIT;
