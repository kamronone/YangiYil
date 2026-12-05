BEGIN;
ALTER TABLE admin_broadcasts ADD COLUMN IF NOT EXISTS custom_photo bytea CHECK (custom_photo IS NULL OR (photo IS NULL AND octet_length(custom_photo) BETWEEN 1 AND 180000));
COMMIT;
