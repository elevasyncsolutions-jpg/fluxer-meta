-- Instance Controls / Safety schema
-- Provides admin oversight, audit logging, image scanning, and event moderation

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- AUDIT LOG (append-only)
-- ============================================================
CREATE TABLE audit_log (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action      TEXT NOT NULL,
    actor_id    UUID NOT NULL,
    target_id   UUID NOT NULL,
    target_type TEXT NOT NULL,
    metadata    JSONB NOT NULL DEFAULT '{}',
    ip_address  INET,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_log_action ON audit_log (action);
CREATE INDEX idx_audit_log_target ON audit_log (target_id, target_type);
CREATE INDEX idx_audit_log_actor ON audit_log (actor_id);
CREATE INDEX idx_audit_log_created ON audit_log (created_at DESC);

-- Prevent updates and deletes on audit log
CREATE RULE audit_log_no_update AS ON UPDATE TO audit_log DO INSTEAD NOTHING;
CREATE RULE audit_log_no_delete AS ON DELETE TO audit_log DO INSTEAD NOTHING;

-- ============================================================
-- IMAGE SCANS
-- ============================================================
CREATE TABLE image_scans (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    image_hash    TEXT NOT NULL,
    safe          BOOLEAN NOT NULL DEFAULT false,
    verdict       TEXT NOT NULL DEFAULT 'pending'
                      CHECK (verdict IN ('safe', 'unsafe', 'pending', 'error')),
    nsfw_score    REAL CHECK (nsfw_score IS NULL OR (nsfw_score >= 0 AND nsfw_score <= 1)),
    csam_hit      BOOLEAN NOT NULL DEFAULT false,
    reason        TEXT,
    scanned_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_image_scans_hash ON image_scans (image_hash);
CREATE INDEX idx_image_scans_verdict ON image_scans (verdict);
CREATE INDEX idx_image_scans_scanned ON image_scans (scanned_at DESC);

-- ============================================================
-- SCANNER CONFIG
-- ============================================================
CREATE TABLE scanner_config (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nsfw_threshold         REAL NOT NULL DEFAULT 0.85
                               CHECK (nsfw_threshold >= 0 AND nsfw_threshold <= 1),
    csam_enabled           BOOLEAN NOT NULL DEFAULT true,
    allowed_mime_types     TEXT[] NOT NULL DEFAULT '{image/jpeg,image/png,image/webp}',
    max_image_size_bytes   BIGINT NOT NULL DEFAULT 10485760, -- 10MB
    notify_on_flag         BOOLEAN NOT NULL DEFAULT true,
    auto_remove_flagged    BOOLEAN NOT NULL DEFAULT false,
    updated_by             UUID NOT NULL,
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure only one config row
CREATE UNIQUE INDEX idx_scanner_config_singleton ON scanner_config ((true));

-- ============================================================
-- FLAGGED EVENTS
-- ============================================================
CREATE TABLE flagged_events (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id    UUID NOT NULL,
    flagged_by  UUID NOT NULL,
    reason      TEXT NOT NULL CHECK (reason IN (
                    'nsfw_content', 'csam', 'spam',
                    'harassment', 'misinformation', 'other'
                )),
    description TEXT,
    scan_id     UUID REFERENCES image_scans(id) ON DELETE SET NULL,
    resolved    BOOLEAN NOT NULL DEFAULT false,
    resolved_by UUID,
    resolved_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_flagged_events_event ON flagged_events (event_id);
CREATE INDEX idx_flagged_events_resolved ON flagged_events (resolved);
CREATE INDEX idx_flagged_events_reason ON flagged_events (reason);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE image_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE scanner_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE flagged_events ENABLE ROW LEVEL SECURITY;

-- Only instance admins can read/write these tables
CREATE POLICY admin_access_audit_log ON audit_log
    USING (current_setting('app.current_user_role') = 'admin');

CREATE POLICY admin_access_image_scans ON image_scans
    USING (current_setting('app.current_user_role') = 'admin');

CREATE POLICY admin_access_scanner_config ON scanner_config
    USING (current_setting('app.current_user_role') = 'admin');

CREATE POLICY admin_access_flagged_events ON flagged_events
    USING (current_setting('app.current_user_role') = 'admin');

-- ============================================================
-- INITIAL SCANNER CONFIG
-- ============================================================
INSERT INTO scanner_config (updated_by)
VALUES ('00000000-0000-0000-0000-000000000000')
ON CONFLICT DO NOTHING;
