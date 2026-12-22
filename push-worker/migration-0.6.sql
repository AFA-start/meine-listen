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
