BEGIN;
CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 telegram_id bigint NOT NULL UNIQUE,
 display_name varchar(100) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash char(64) PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS santa_groups (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES users(id),
 name varchar(80) NOT NULL CHECK (length(trim(name))>0),
 budget bigint NOT NULL CHECK (budget BETWEEN 0 AND 1000000000),
 invite_hash char(64) NOT NULL UNIQUE,
 drawn_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS santa_members (
 group_id uuid NOT NULL REFERENCES santa_groups(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES users(id),
 wishlist varchar(500) NOT NULL DEFAULT '',
 PRIMARY KEY (group_id,user_id)
);
CREATE TABLE IF NOT EXISTS santa_assignments (
 group_id uuid NOT NULL,
 giver_id uuid NOT NULL,
 recipient_id uuid NOT NULL,
 PRIMARY KEY (group_id,giver_id),
 UNIQUE (group_id,recipient_id),
 FOREIGN KEY (group_id,giver_id) REFERENCES santa_members(group_id,user_id),
 FOREIGN KEY (group_id,recipient_id) REFERENCES santa_members(group_id,user_id),
 CHECK (giver_id<>recipient_id)
);
CREATE TABLE IF NOT EXISTS wishes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 body varchar(200) NOT NULL CHECK (length(trim(body))>0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wishes_user_idx ON wishes(user_id,created_at);
CREATE TABLE IF NOT EXISTS capsules (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 open_on date NOT NULL,
 ciphertext bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS capsules_user_idx ON capsules(user_id,created_at);
CREATE TABLE IF NOT EXISTS advent_openings (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 day smallint NOT NULL CHECK (day BETWEEN 1 AND 31),
 PRIMARY KEY (user_id,day)
);
COMMIT;
