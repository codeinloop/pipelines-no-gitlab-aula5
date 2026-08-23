CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS user_oauth_accounts (
  provider TEXT NOT NULL,
  provider_account_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (provider, provider_account_id)
);

CREATE INDEX IF NOT EXISTS user_oauth_accounts_user_id_idx ON user_oauth_accounts (user_id);

CREATE TABLE IF NOT EXISTS monitored_domains (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  domain TEXT NOT NULL,
  registrar TEXT,
  expiration_date TIMESTAMPTZ,
  days_until_expiration INTEGER,
  statuses JSONB NOT NULL DEFAULT '[]'::jsonb,
  nameservers JSONB NOT NULL DEFAULT '[]'::jsonb,
  current_state TEXT NOT NULL CHECK (current_state IN ('ok', 'warning', 'error')),
  last_error TEXT,
  failure_started_at TIMESTAMPTZ,
  last_checked_at TIMESTAMPTZ,
  next_check_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  UNIQUE (user_id, domain)
);

CREATE INDEX IF NOT EXISTS monitored_domains_due_idx ON monitored_domains (next_check_at, created_at);

CREATE TABLE IF NOT EXISTS domain_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  monitored_domain_id TEXT NOT NULL REFERENCES monitored_domains(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  fingerprint TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS domain_notifications_user_id_idx ON domain_notifications (user_id);
CREATE INDEX IF NOT EXISTS domain_notifications_monitored_domain_id_idx ON domain_notifications (monitored_domain_id);

CREATE TABLE IF NOT EXISTS email_outbox (
  id TEXT PRIMARY KEY,
  notification_id TEXT REFERENCES domain_notifications(id) ON DELETE CASCADE,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  text_body TEXT NOT NULL,
  html_body TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'dead')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
  last_error TEXT,
  next_retry_at TIMESTAMPTZ NOT NULL,
  claimed_at TIMESTAMPTZ,
  claim_token TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS email_outbox_claim_idx ON email_outbox (status, next_retry_at, created_at);
CREATE INDEX IF NOT EXISTS email_outbox_notification_id_idx ON email_outbox (notification_id);
CREATE INDEX IF NOT EXISTS email_outbox_stale_processing_idx ON email_outbox (claimed_at) WHERE status = 'processing';
