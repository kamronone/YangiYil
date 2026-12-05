BEGIN;
ALTER TABLE admin_broadcasts ADD COLUMN IF NOT EXISTS photo text CHECK (photo IN ('newyear','gifts'));
ALTER TABLE admin_broadcasts ADD COLUMN IF NOT EXISTS button varchar(40);
COMMIT;
