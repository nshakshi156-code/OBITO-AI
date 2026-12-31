-- SHINOBI AUTONOMOUS COMMAND — Phase 17 Additive PostgreSQL Schema
-- Safe, idempotent (CREATE TABLE IF NOT EXISTS). Never modifies existing student tables.

CREATE TABLE IF NOT EXISTS autonomous_tasks (
  id VARCHAR(64) PRIMARY KEY,
  fingerprint VARCHAR(32) NOT NULL,
  source VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  severity VARCHAR(16) NOT NULL,
  priority INTEGER NOT NULL,
  assigned_agent VARCHAR(40) NOT NULL,
  status VARCHAR(40) NOT NULL,
  requires_owner_approval BOOLEAN NOT NULL DEFAULT FALSE,
  has_file_conflict BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auto_tasks_fp ON autonomous_tasks(fingerprint);
CREATE INDEX IF NOT EXISTS idx_auto_tasks_status ON autonomous_tasks(status);

CREATE TABLE IF NOT EXISTS autonomous_incidents (
  incident_id VARCHAR(64) PRIMARY KEY,
  fingerprint VARCHAR(32) NOT NULL,
  source VARCHAR(40) NOT NULL,
  category VARCHAR(48) NOT NULL,
  risk_level VARCHAR(32) NOT NULL,
  severity VARCHAR(16) NOT NULL,
  state VARCHAR(40) NOT NULL,
  affected_module VARCHAR(120) NOT NULL,
  affected_service VARCHAR(120) NOT NULL,
  summary TEXT NOT NULL,
  occurrence_count INTEGER NOT NULL DEFAULT 1,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  first_detected_at TIMESTAMPTZ NOT NULL,
  last_detected_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auto_incidents_fp ON autonomous_incidents(fingerprint);
CREATE INDEX IF NOT EXISTS idx_auto_incidents_state ON autonomous_incidents(state);

CREATE TABLE IF NOT EXISTS autonomous_approvals (
  approval_id VARCHAR(64) PRIMARY KEY,
  incident_id VARCHAR(64) NOT NULL,
  risk_level VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  decision_by VARCHAR(128),
  decision_note TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL,
  decided_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS autonomous_releases (
  release_id VARCHAR(64) PRIMARY KEY,
  version VARCHAR(40) NOT NULL,
  android_version_code INTEGER NOT NULL,
  git_commit VARCHAR(64) NOT NULL,
  channel VARCHAR(40) NOT NULL,
  state VARCHAR(40) NOT NULL,
  deployment_mode VARCHAR(40) NOT NULL,
  approved_by VARCHAR(128),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  UNIQUE (version, android_version_code)
);

CREATE TABLE IF NOT EXISTS autonomous_audit_logs (
  event_id VARCHAR(64) PRIMARY KEY,
  action VARCHAR(64) NOT NULL,
  route VARCHAR(240) NOT NULL,
  method VARCHAR(16) NOT NULL,
  reason TEXT,
  timestamp_iso TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS autonomous_backups (
  backup_id VARCHAR(64) PRIMARY KEY,
  sha256 VARCHAR(64) NOT NULL,
  store_count INTEGER NOT NULL,
  total_records INTEGER NOT NULL,
  size_bytes BIGINT NOT NULL,
  verified_restore_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL
);
