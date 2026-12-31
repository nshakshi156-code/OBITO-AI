-- Stage 2: Explicit Firebase UID <-> Legacy PostgreSQL User ID Mapping
-- Preserves existing user IDs and associated data without copying Argon2id hashes.
CREATE TABLE IF NOT EXISTS firebase_uid_mappings (
  firebase_uid VARCHAR(128) PRIMARY KEY,
  legacy_user_id UUID NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL,
  display_name VARCHAR(120) NOT NULL DEFAULT 'Shinobi Student',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_firebase_uid_mappings_email
  ON firebase_uid_mappings (LOWER(email));
