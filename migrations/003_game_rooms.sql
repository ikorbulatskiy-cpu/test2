CREATE TABLE IF NOT EXISTS game_rooms (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS game_room_members (
  room_id VARCHAR(32) NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  character_id BIGINT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  account_id BIGINT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  x INTEGER NOT NULL DEFAULT 500 CHECK (x BETWEEN 0 AND 1000),
  y INTEGER NOT NULL DEFAULT 300 CHECK (y BETWEEN 0 AND 600),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, character_id)
);

CREATE INDEX IF NOT EXISTS game_room_members_presence_idx
  ON game_room_members(room_id, last_seen_at);

CREATE TABLE IF NOT EXISTS game_room_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id VARCHAR(32) NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  character_id BIGINT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  body VARCHAR(500) NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS game_room_messages_room_id_idx
  ON game_room_messages(room_id, id);

INSERT INTO game_rooms (id, name)
VALUES ('main', 'Главная комната')
ON CONFLICT (id) DO NOTHING;
