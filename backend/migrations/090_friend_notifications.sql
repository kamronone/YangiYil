BEGIN;
ALTER TABLE notification_preferences ADD COLUMN IF NOT EXISTS friends boolean NOT NULL DEFAULT false;
ALTER TABLE notification_outbox DROP CONSTRAINT IF EXISTS notification_outbox_kind_check;
ALTER TABLE notification_outbox ADD CONSTRAINT notification_outbox_kind_check CHECK(kind IN ('santa','gift','capsule','advent','friends'));
COMMIT;
