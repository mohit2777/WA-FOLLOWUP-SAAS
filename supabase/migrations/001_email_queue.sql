-- Email Queue table for Supabase Edge Function processing
-- This table tracks all emails sent through the queue for monitoring, retry, and audit.
--
-- Run this migration in your Supabase SQL editor or via supabase db push.

CREATE TABLE IF NOT EXISTS email_queue (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  to_email TEXT NOT NULL,
  from_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  html_body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'retry')),
  attempts INT DEFAULT 0,
  max_attempts INT DEFAULT 3,
  resend_id TEXT,
  error_message TEXT,
  last_attempted_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for queue processing
CREATE INDEX IF NOT EXISTS idx_email_queue_status ON email_queue (status);
CREATE INDEX IF NOT EXISTS idx_email_queue_created_at ON email_queue (created_at);
CREATE INDEX IF NOT EXISTS idx_email_queue_to_email ON email_queue (to_email);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_email_queue_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER email_queue_updated_at
  BEFORE UPDATE ON email_queue
  FOR EACH ROW
  EXECUTE FUNCTION update_email_queue_updated_at();

-- Retry cron function (optional — use with pg_cron or Supabase scheduled functions)
-- This picks up failed emails that haven't exceeded max_attempts and requeues them.
CREATE OR REPLACE FUNCTION retry_failed_emails()
RETURNS void AS $$
BEGIN
  UPDATE email_queue
  SET status = 'retry', updated_at = NOW()
  WHERE status = 'failed'
    AND attempts < max_attempts
    AND last_attempted_at < NOW() - INTERVAL '5 minutes';
END;
$$ LANGUAGE plpgsql;
