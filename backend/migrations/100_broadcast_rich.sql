BEGIN;
ALTER TABLE admin_broadcasts ADD COLUMN IF NOT EXISTS rich boolean NOT NULL DEFAULT false;
ALTER TABLE admin_broadcasts ADD COLUMN IF NOT EXISTS button_style text NOT NULL DEFAULT 'default' CHECK (button_style IN ('default','primary','success','danger'));
COMMIT;
