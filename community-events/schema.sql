-- Community Events schema
-- Depends on: instance-controls schema (audit_log table)

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- EVENTS TABLE
-- ============================================================
CREATE TABLE community_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    community_id    UUID NOT NULL,
    title           TEXT NOT NULL CHECK (char_length(title) >= 1 AND char_length(title) <= 300),
    description     TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 10000),
    start_date      TIMESTAMPTZ NOT NULL,
    end_date        TIMESTAMPTZ NOT NULL CHECK (end_date > start_date),
    timezone        TEXT NOT NULL DEFAULT 'UTC',
    location        TEXT CHECK (location IS NULL OR char_length(location) <= 500),
    cover_image_url TEXT CHECK (cover_image_url IS NULL OR cover_image_url ~ '^https?://'),
    category        TEXT NOT NULL DEFAULT 'meetup'
                        CHECK (category IN (
                            'meetup', 'social', 'workshop', 'conference',
                            'game', 'stream', 'fundraiser', 'other'
                        )),
    visibility      TEXT NOT NULL DEFAULT 'public'
                        CHECK (visibility IN ('public', 'members_only', 'invite_only')),
    max_attendees   INTEGER CHECK (max_attendees IS NULL OR max_attendees >= 1),
    created_by      UUID NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_community_events_community ON community_events (community_id, start_date DESC);
CREATE INDEX idx_community_events_category ON community_events (community_id, category);
CREATE INDEX idx_community_events_visibility ON community_events (community_id, visibility);
CREATE INDEX idx_community_events_created_by ON community_events (created_by);

-- ============================================================
-- RSVPs TABLE
-- ============================================================
CREATE TABLE event_rsvps (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id      UUID NOT NULL REFERENCES community_events(id) ON DELETE CASCADE,
    identity_id   UUID NOT NULL,
    status        TEXT NOT NULL DEFAULT 'going'
                      CHECK (status IN ('going', 'maybe', 'declined', 'waitlisted')),
    responded_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (event_id, identity_id)
);

CREATE INDEX idx_event_rsvps_event ON event_rsvps (event_id, status);
CREATE INDEX idx_event_rsvps_identity ON event_rsvps (identity_id);

-- ============================================================
-- UPDATED AT TRIGGER
-- ============================================================
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_community_events_updated
    BEFORE UPDATE ON community_events
    FOR EACH ROW EXECUTE FUNCTION update_timestamp();

CREATE TRIGGER trg_event_rsvps_updated
    BEFORE UPDATE ON event_rsvps
    FOR EACH ROW EXECUTE FUNCTION update_timestamp();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE community_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_rsvps ENABLE ROW LEVEL SECURITY;

-- Community members can view events based on visibility
CREATE POLICY event_select_member ON community_events
    FOR SELECT
    USING (
        visibility = 'public'
        OR (visibility = 'members_only'
            AND EXISTS (
                SELECT 1 FROM community_memberships cm
                WHERE cm.community_id = community_events.community_id
                  AND cm.identity_id = current_setting('app.current_identity_id')::UUID
                  AND cm.state = 'active'
            ))
        OR (visibility = 'invite_only'
            AND EXISTS (
                SELECT 1 FROM event_invites ei
                WHERE ei.event_id = community_events.id
                  AND ei.identity_id = current_setting('app.current_identity_id')::UUID
            ))
    );

-- Community admins, moderators, and events_managers can create events
CREATE POLICY event_insert_privileged ON community_events
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM community_memberships cm
            WHERE cm.community_id = community_events.community_id
              AND cm.identity_id = current_setting('app.current_identity_id')::UUID
              AND cm.state = 'active'
              AND cm.role IN ('admin', 'moderator', 'events_manager')
        )
    );

-- Users can update their own events; privileged roles can update any
CREATE POLICY event_update_own_or_privileged ON community_events
    FOR UPDATE
    USING (
        created_by = current_setting('app.current_identity_id')::UUID
        OR EXISTS (
            SELECT 1 FROM community_memberships cm
            WHERE cm.community_id = community_events.community_id
              AND cm.identity_id = current_setting('app.current_identity_id')::UUID
              AND cm.state = 'active'
              AND cm.role IN ('admin', 'moderator', 'events_manager')
        )
    );

-- Privileged roles can delete events
CREATE POLICY event_delete_privileged ON community_events
    FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM community_memberships cm
            WHERE cm.community_id = community_events.community_id
              AND cm.identity_id = current_setting('app.current_identity_id')::UUID
              AND cm.state = 'active'
              AND cm.role IN ('admin', 'moderator', 'events_manager')
        )
    );

-- RSVPs: anyone who can see the event can RSVP
CREATE POLICY rsvp_select_own ON event_rsvps
    FOR SELECT
    USING (identity_id = current_setting('app.current_identity_id')::UUID);

-- Privileged roles can view all RSVPs for their events
CREATE POLICY rsvp_select_privileged ON event_rsvps
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM community_events ce
            JOIN community_memberships cm
              ON cm.community_id = ce.community_id
            WHERE ce.id = event_rsvps.event_id
              AND cm.identity_id = current_setting('app.current_identity_id')::UUID
              AND cm.state = 'active'
              AND cm.role IN ('admin', 'moderator', 'events_manager')
        )
    );

CREATE POLICY rsvp_insert_own ON event_rsvps
    FOR INSERT
    WITH CHECK (identity_id = current_setting('app.current_identity_id')::UUID);

CREATE POLICY rsvp_update_own ON event_rsvps
    FOR UPDATE
    USING (identity_id = current_setting('app.current_identity_id')::UUID);

CREATE POLICY rsvp_delete_own ON event_rsvps
    FOR DELETE
    USING (identity_id = current_setting('app.current_identity_id')::UUID);

-- ============================================================
-- AUDIT TRIGGER: logs all event mutations to instance-controls
-- ============================================================
CREATE OR REPLACE FUNCTION log_event_audit()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_log (action, actor_id, target_id, target_type, metadata)
    VALUES (
        CASE
            WHEN TG_OP = 'INSERT' THEN 'event.created'
            WHEN TG_OP = 'UPDATE' THEN 'event.updated'
            WHEN TG_OP = 'DELETE' THEN 'event.deleted'
        END,
        current_setting('app.current_identity_id')::UUID,
        COALESCE(NEW.id, OLD.id),
        'community_event',
        jsonb_build_object(
            'community_id', COALESCE(NEW.community_id, OLD.community_id),
            'title', COALESCE(NEW.title, OLD.title),
            'changes', CASE WHEN TG_OP = 'UPDATE' THEN
                jsonb_strip_nulls(jsonb_build_object(
                    'title', CASE WHEN OLD.title IS DISTINCT FROM NEW.title
                                 THEN jsonb_build_object('from', OLD.title, 'to', NEW.title) END,
                    'start_date', CASE WHEN OLD.start_date IS DISTINCT FROM NEW.start_date
                                      THEN jsonb_build_object('from', OLD.start_date, 'to', NEW.start_date) END,
                    'end_date', CASE WHEN OLD.end_date IS DISTINCT FROM NEW.end_date
                                    THEN jsonb_build_object('from', OLD.end_date, 'to', NEW.end_date) END,
                    'visibility', CASE WHEN OLD.visibility IS DISTINCT FROM NEW.visibility
                                      THEN jsonb_build_object('from', OLD.visibility, 'to', NEW.visibility) END,
                    'category', CASE WHEN OLD.category IS DISTINCT FROM NEW.category
                                    THEN jsonb_build_object('from', OLD.category, 'to', NEW.category) END
                ))
            ELSE NULL END
        )
    );
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_community_events_audit
    AFTER INSERT OR UPDATE OR DELETE ON community_events
    FOR EACH ROW EXECUTE FUNCTION log_event_audit();
