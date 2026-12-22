-- Meine Listen: separate, minimal reminder service (no task text or Dropbox credentials).
CREATE TABLE IF NOT EXISTS push_groups (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS push_devices (
  group_id TEXT NOT NULL REFERENCES push_groups(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  last_test INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (group_id, device_id)
);
CREATE TABLE IF NOT EXISTS push_reminders (
  group_id TEXT NOT NULL REFERENCES push_groups(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  due_at INTEGER NOT NULL,
  PRIMARY KEY (group_id, task_id)
);
CREATE INDEX IF NOT EXISTS push_due ON push_reminders(due_at);
CREATE TABLE IF NOT EXISTS push_deliveries (
  group_id TEXT NOT NULL REFERENCES push_groups(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  due_at INTEGER NOT NULL,
  device_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','sent','failed')),
  next_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (group_id, task_id, due_at, device_id)
);
CREATE INDEX IF NOT EXISTS push_delivery_age ON push_deliveries(due_at);
-- Additive migration: existing groups, subscriptions and schedules are untouched.
CREATE TABLE IF NOT EXISTS push_pair_codes (
 group_id TEXT PRIMARY KEY REFERENCES push_groups(id) ON DELETE CASCADE,
 code_hash TEXT NOT NULL UNIQUE,
 iv TEXT NOT NULL,
 ciphertext TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS push_pair_expiry ON push_pair_codes(expires_at);
CREATE TABLE IF NOT EXISTS push_enroll_limits (
 bucket TEXT PRIMARY KEY,
 day INTEGER NOT NULL,
 count INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS push_enroll_day ON push_enroll_limits(day);
