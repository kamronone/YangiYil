BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS broadcast_opted_out_at timestamptz;
COMMIT;
