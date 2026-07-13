-- ============================================================================
-- Bot Commands — PostgreSQL Schema
-- BountyHub #9
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ENUMs
CREATE TYPE command_option_type AS ENUM (
  'string',
  'integer',
  'boolean',
  'user',
  'channel',
  'role',
  'mentionable',
  'attachment'
);

CREATE TYPE integration_type AS ENUM ('guild', 'user');

-- ---------------------------------------------------------------------------
-- Commands
-- ---------------------------------------------------------------------------
CREATE TABLE bot_commands (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id  UUID NOT NULL,
  guild_id        UUID,                          -- NULL = global command
  name            VARCHAR(32) NOT NULL,
  description     VARCHAR(100) NOT NULL,
  version         INTEGER NOT NULL DEFAULT 1,
  default_member_permissions BIGINT NOT NULL DEFAULT 0,
  integration_types integration_type[] NOT NULL DEFAULT '{guild}',

  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- A command name must be unique per application per scope
  CONSTRAINT uq_bot_commands_app_name
    UNIQUE NULLS NOT DISTINCT (application_id, guild_id, name),

  CONSTRAINT chk_bot_commands_name
    CHECK (name ~ '^[\w-]{1,32}$')
);

CREATE INDEX idx_bot_commands_guild ON bot_commands (guild_id);
CREATE INDEX idx_bot_commands_application ON bot_commands (application_id);

-- ---------------------------------------------------------------------------
-- Command Options
-- ---------------------------------------------------------------------------
CREATE TABLE bot_command_options (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  command_id      UUID NOT NULL REFERENCES bot_commands(id) ON DELETE CASCADE,
  type            command_option_type NOT NULL,
  name            VARCHAR(32) NOT NULL,
  description     VARCHAR(100) NOT NULL DEFAULT '',
  required        BOOLEAN NOT NULL DEFAULT false,

  -- String / integer constraints
  min_length      SMALLINT,
  max_length      SMALLINT,
  min_value       BIGINT,
  max_value       BIGINT,

  -- Channel type filter (array of channel type ints)
  channel_types   INTEGER[],

  -- Positional order (0-based)
  sort_order      SMALLINT NOT NULL DEFAULT 0,

  CONSTRAINT uq_bot_command_options_cmd_name
    UNIQUE (command_id, name)
);

CREATE INDEX idx_bot_command_options_command ON bot_command_options (command_id);

-- ---------------------------------------------------------------------------
-- Option Choices
-- ---------------------------------------------------------------------------
CREATE TABLE bot_command_option_choices (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  option_id       UUID NOT NULL REFERENCES bot_command_options(id) ON DELETE CASCADE,
  name            VARCHAR(100) NOT NULL,
  value           TEXT NOT NULL,

  CONSTRAINT uq_bot_command_option_choices_opt_val
    UNIQUE (option_id, value)
);

CREATE INDEX idx_bot_command_option_choices_option ON bot_command_option_choices (option_id);

-- ---------------------------------------------------------------------------
-- Permission Overrides
-- ---------------------------------------------------------------------------
CREATE TABLE bot_command_permission_overrides (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  command_id      UUID NOT NULL REFERENCES bot_commands(id) ON DELETE CASCADE,
  guild_id        UUID NOT NULL,
  allow           BIGINT NOT NULL DEFAULT 0,
  deny            BIGINT NOT NULL DEFAULT 0,

  -- Target type
  target_type     VARCHAR(16) NOT NULL CHECK (target_type IN ('role', 'user', 'channel')),
  target_id       UUID NOT NULL,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT uq_bot_command_permission_overrides
    UNIQUE (command_id, guild_id, target_type, target_id)
);

CREATE INDEX idx_bot_command_permission_overrides_cmd
  ON bot_command_permission_overrides (command_id);

-- ---------------------------------------------------------------------------
-- Execution Log (audit trail)
-- ---------------------------------------------------------------------------
CREATE TABLE bot_command_execution_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  command_id      UUID NOT NULL REFERENCES bot_commands(id) ON DELETE CASCADE,
  guild_id        UUID NOT NULL,
  channel_id      UUID NOT NULL,
  user_id         UUID NOT NULL,
  options         JSONB,
  response_type   SMALLINT,
  responded_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_bot_command_execution_log_cmd
  ON bot_command_execution_log (command_id);
CREATE INDEX idx_bot_command_execution_log_user
  ON bot_command_execution_log (user_id);
CREATE INDEX idx_bot_command_execution_log_created
  ON bot_command_execution_log (created_at DESC);

-- ---------------------------------------------------------------------------
-- Updated-at trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bot_commands_updated_at
  BEFORE UPDATE ON bot_commands
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
