ALTER TABLE characters
  ADD COLUMN IF NOT EXISTS recovery_code_hash CHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS characters_recovery_code_hash_unique
  ON characters (recovery_code_hash)
  WHERE recovery_code_hash IS NOT NULL;
