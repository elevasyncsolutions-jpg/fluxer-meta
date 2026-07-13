-- ============================================================================
-- Polls — PostgreSQL Schema
-- ============================================================================

-- ── Extensions ─────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "ulid";        -- optional, for ULID generation

-- ── Polls Table ────────────────────────────────────────────────────────────

CREATE TABLE polls (
  id              TEXT PRIMARY KEY DEFAULT gen_ulid(),  -- ULID for sortability
  guild_id        TEXT NOT NULL,
  channel_id      TEXT NOT NULL,
  created_by      TEXT NOT NULL,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  type            TEXT NOT NULL CHECK (type IN ('simple', 'ranked_choice')),
  state           TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'closed')),
  allow_custom_responses BOOLEAN NOT NULL DEFAULT false,
  is_anonymous    BOOLEAN NOT NULL DEFAULT false,
  duration        INT NOT NULL CHECK (duration BETWEEN 1 AND 10080),  -- minutes
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at      TIMESTAMPTZ NOT NULL,
  max_options_per_voter INT DEFAULT 1 CHECK (max_options_per_voter > 0),
  total_options   INT NOT NULL CHECK (total_options BETWEEN 2 AND 25)
);

CREATE INDEX idx_polls_guild_channel ON polls (guild_id, channel_id);
CREATE INDEX idx_polls_state_expires ON polls (state, expires_at) WHERE state = 'active';
CREATE INDEX idx_polls_created_by ON polls (created_by);
CREATE INDEX idx_polls_created_at ON polls (created_at DESC);

-- ── Poll Options Table ─────────────────────────────────────────────────────

CREATE TABLE poll_options (
  id        TEXT PRIMARY KEY DEFAULT gen_ulid(),
  poll_id   TEXT NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  text      TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 200),
  image_url TEXT,  -- nullable; follows attachment expiry rules
  position  INT NOT NULL CHECK (position >= 0),
  UNIQUE (poll_id, position)
);

CREATE INDEX idx_poll_options_poll_id ON poll_options (poll_id);

-- ── Poll Votes Table ───────────────────────────────────────────────────────

CREATE TABLE poll_votes (
  id         TEXT PRIMARY KEY DEFAULT gen_ulid(),
  poll_id    TEXT NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  option_id  TEXT NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL,
  rank       INT CHECK (rank IS NULL OR rank >= 1),  -- null for simple polls
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (poll_id, user_id, option_id)  -- one vote per user per option
);

CREATE INDEX idx_poll_votes_poll_id ON poll_votes (poll_id);
CREATE INDEX idx_poll_votes_user_id ON poll_votes (user_id);
CREATE INDEX idx_poll_votes_option_id ON poll_votes (option_id);
CREATE INDEX idx_poll_votes_poll_user ON poll_votes (poll_id, user_id);

-- ── Audit Log Table ────────────────────────────────────────────────────────

CREATE TABLE poll_audit_log (
  id           TEXT PRIMARY KEY DEFAULT gen_ulid(),
  poll_id      TEXT NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  action       TEXT NOT NULL CHECK (action IN ('vote', 'close', 'reopen', 'admin_view', 'delete', 'auto_close')),
  performed_by TEXT NOT NULL,
  timestamp    TIMESTAMPTZ NOT NULL DEFAULT now(),
  details      JSONB NOT NULL DEFAULT '{}'::jsonb  -- flexible metadata
);

CREATE INDEX idx_poll_audit_poll_id ON poll_audit_log (poll_id);
CREATE INDEX idx_poll_audit_timestamp ON poll_audit_log (timestamp DESC);

-- ── Row-Level Security Policies ────────────────────────────────────────────

ALTER TABLE polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE poll_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE poll_audit_log ENABLE ROW LEVEL SECURITY;

-- Everyone in the guild can see active polls in their channels
CREATE POLICY polls_select_active ON polls
  FOR SELECT
  USING (state = 'active');

-- Closed polls are also visible (results are public)
CREATE POLICY polls_select_closed ON polls
  FOR SELECT
  USING (state = 'closed');

-- Only users with polls.create permission can insert
CREATE POLICY polls_insert ON polls
  FOR INSERT
  WITH CHECK (true);  -- application-level permission check

-- Moderators and instance admins can update polls (close, delete)
CREATE POLICY polls_update ON polls
  FOR UPDATE
  USING (true)        -- application-level auth check
  WITH CHECK (true);

-- Instance admins can delete polls
CREATE POLICY polls_delete ON polls
  FOR DELETE
  USING (true);       -- application-level auth check

-- Poll options: readable by anyone who can see the poll
CREATE POLICY poll_options_select ON poll_options
  FOR SELECT
  USING (true);

CREATE POLICY poll_options_insert ON poll_options
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY poll_options_delete ON poll_options
  FOR DELETE
  USING (true);        -- cascaded from poll

-- Votes: inserted by the voter themselves
CREATE POLICY poll_votes_select ON poll_votes
  FOR SELECT
  USING (
    -- Voter can see their own votes
    user_id = current_user_id()
    -- Moderators / admins can see all via application logic
  );

CREATE POLICY poll_votes_insert ON poll_votes
  FOR INSERT
  WITH CHECK (user_id = current_user_id());

CREATE POLICY poll_votes_update ON poll_votes
  FOR UPDATE
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id());

-- Audit log: only moderators and admins can read
CREATE POLICY poll_audit_select ON poll_audit_log
  FOR SELECT
  USING (true);  -- application-level role check

CREATE POLICY poll_audit_insert ON poll_audit_log
  FOR INSERT
  WITH CHECK (true);

-- ── Helper Functions ───────────────────────────────────────────────────────

-- Placeholder: resolve the current user ID from the session
CREATE OR REPLACE FUNCTION current_user_id()
RETURNS TEXT
LANGUAGE SQL STABLE
AS $$ SELECT current_setting('app.current_user_id', true); $$;

-- Auto-close expired polls (called by scheduler)
CREATE OR REPLACE FUNCTION close_expired_polls()
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
  closed_count INT;
BEGIN
  UPDATE polls
  SET state = 'closed'
  WHERE state = 'active' AND expires_at < now()
  RETURNING 1 INTO closed_count;

  RETURN closed_count;
END;
$$;
