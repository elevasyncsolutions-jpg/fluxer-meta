-- ─────────────────────────────────────────────
-- Events/Calendar — PostgreSQL Schema
-- ─────────────────────────────────────────────

-- ── Extensions ────────────────────────────────

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Enums ─────────────────────────────────────

CREATE TYPE calendar_type AS ENUM ('user', 'community');
CREATE TYPE recurrence_frequency AS ENUM ('daily', 'weekly', 'monthly', 'yearly');
CREATE TYPE rsvp_status AS ENUM ('going', 'maybe', 'declined');
CREATE TYPE event_permission AS ENUM ('view', 'create', 'edit', 'delete', 'manage');

-- ── Calendars ─────────────────────────────────

CREATE TABLE calendars (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type         calendar_type NOT NULL,
    name         VARCHAR(120) NOT NULL,
    owner_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    color        VARCHAR(7) NOT NULL DEFAULT '#3B82F6',
    description  TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_calendars_owner ON calendars(owner_id);
CREATE INDEX idx_calendars_type  ON calendars(type);

-- ── Calendar Permissions ──────────────────────

CREATE TABLE calendar_permissions (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    calendar_id UUID NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
    role_id     UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permissions event_permission[] NOT NULL DEFAULT '{view}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (calendar_id, role_id)
);

CREATE INDEX idx_cal_permissions_calendar ON calendar_permissions(calendar_id);

-- ── Events ────────────────────────────────────

CREATE TABLE calendar_events (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    calendar_id  UUID NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
    title        VARCHAR(120) NOT NULL,
    description  TEXT,
    start_time   TIMESTAMPTZ NOT NULL,
    end_time     TIMESTAMPTZ NOT NULL,
    timezone     VARCHAR(64) NOT NULL DEFAULT 'UTC',
    recurrence   JSONB,
    location     VARCHAR(255),
    image_url    TEXT,
    created_by   UUID NOT NULL REFERENCES users(id),
    rsvp_going   INT NOT NULL DEFAULT 0,
    rsvp_maybe   INT NOT NULL DEFAULT 0,
    rsvp_declined INT NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_event_times CHECK (end_time > start_time)
);

CREATE INDEX idx_events_calendar   ON calendar_events(calendar_id);
CREATE INDEX idx_events_start      ON calendar_events(start_time);
CREATE INDEX idx_events_end        ON calendar_events(end_time);
CREATE INDEX idx_events_calendar_start_end
    ON calendar_events(calendar_id, start_time, end_time);

-- ── RSVPs ─────────────────────────────────────

CREATE TABLE rsvps (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id     UUID NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status       rsvp_status NOT NULL,
    responded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (event_id, user_id)
);

CREATE INDEX idx_rsvps_event ON rsvps(event_id);
CREATE INDEX idx_rsvps_user  ON rsvps(user_id);

-- ── Recurrence Overrides (for editing single occurrences) ──

CREATE TABLE event_recurrence_overrides (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id       UUID NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
    original_date  DATE NOT NULL,   -- the occurrence date being overridden
    title          VARCHAR(120),
    description    TEXT,
    start_time     TIMESTAMPTZ,
    end_time       TIMESTAMPTZ,
    location       VARCHAR(255),
    cancelled      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (event_id, original_date)
);

CREATE INDEX idx_recur_overrides_event ON event_recurrence_overrides(event_id);

-- ── Trigger: auto-update updated_at ───────────

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_calendars_updated_at
    BEFORE UPDATE ON calendars
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_calendar_events_updated_at
    BEFORE UPDATE ON calendar_events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_calendar_permissions_updated_at
    BEFORE UPDATE ON calendar_permissions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ── Trigger: maintain RSVP counter on calendar_events ──

CREATE OR REPLACE FUNCTION refresh_event_rsvp_counts()
RETURNS TRIGGER AS $$
DECLARE
    target_id UUID;
BEGIN
    target_id := COALESCE(NEW.event_id, OLD.event_id);

    UPDATE calendar_events
    SET
        rsvp_going    = (SELECT count(*) FROM rsvps WHERE event_id = target_id AND status = 'going'),
        rsvp_maybe    = (SELECT count(*) FROM rsvps WHERE event_id = target_id AND status = 'maybe'),
        rsvp_declined = (SELECT count(*) FROM rsvps WHERE event_id = target_id AND status = 'declined')
    WHERE id = target_id;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_rsvps_after_insert
    AFTER INSERT ON rsvps
    FOR EACH ROW EXECUTE FUNCTION refresh_event_rsvp_counts();

CREATE TRIGGER trg_rsvps_after_update
    AFTER UPDATE ON rsvps
    FOR EACH ROW EXECUTE FUNCTION refresh_event_rsvp_counts();

CREATE TRIGGER trg_rsvps_after_delete
    AFTER DELETE ON rsvps
    FOR EACH ROW EXECUTE FUNCTION refresh_event_rsvp_counts();
