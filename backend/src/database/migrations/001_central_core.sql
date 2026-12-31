-- Phase 21: Central Backend Integration Migration (idempotent, preserves all existing data)
CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(120) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stored_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL,
  category VARCHAR(40) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  safe_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  is_private BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stored_files_owner_cat ON stored_files (owner_key, category);

CREATE TABLE IF NOT EXISTS central_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL,
  category VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  source_module VARCHAR(60) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_central_notifications_owner_read
  ON central_notifications (owner_key, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS central_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_key VARCHAR(120) NOT NULL,
  action VARCHAR(80) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_central_audit_actor ON central_audit_logs (actor_key, created_at DESC);
