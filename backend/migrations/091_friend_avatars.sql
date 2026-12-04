BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_photo_url text;
ALTER TABLE friend_results ADD COLUMN IF NOT EXISTS share_avatar boolean NOT NULL DEFAULT false;
COMMIT;
