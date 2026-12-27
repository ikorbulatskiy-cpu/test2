CREATE TABLE IF NOT EXISTS world_accounts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nickname VARCHAR(24) NOT NULL UNIQUE,
  recovery_hash TEXT NOT NULL,
  recovery_lookup TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS world_sessions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id BIGINT NOT NULL REFERENCES world_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS world_sessions_account_idx ON world_sessions(account_id);
CREATE INDEX IF NOT EXISTS world_sessions_expiry_idx ON world_sessions(expires_at);

CREATE TABLE IF NOT EXISTS world_characters (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id BIGINT NOT NULL UNIQUE REFERENCES world_accounts(id) ON DELETE CASCADE,
  display_name VARCHAR(24) NOT NULL,
  appearance JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS world_rooms (
  id VARCHAR(48) PRIMARY KEY,
  title VARCHAR(80) NOT NULL,
  width INTEGER NOT NULL DEFAULT 1600 CHECK (width BETWEEN 320 AND 10000),
  height INTEGER NOT NULL DEFAULT 900 CHECK (height BETWEEN 240 AND 10000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO world_rooms (id, title)
VALUES ('central-square', 'Central Square')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS world_inventory (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id BIGINT NOT NULL REFERENCES world_accounts(id) ON DELETE CASCADE,
  item_key VARCHAR(80) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (account_id, item_key)
);

CREATE TABLE IF NOT EXISTS world_chat_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id VARCHAR(48) NOT NULL REFERENCES world_rooms(id) ON DELETE CASCADE,
  account_id BIGINT NOT NULL REFERENCES world_accounts(id) ON DELETE CASCADE,
  nickname VARCHAR(24) NOT NULL,
  body VARCHAR(500) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS world_chat_room_time_idx
  ON world_chat_messages(room_id, created_at DESC);
