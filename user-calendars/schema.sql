-- User Calendar Subscriptions
CREATE TABLE IF NOT EXISTS user_calendar_subscriptions (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type   VARCHAR(16) NOT NULL CHECK (target_type IN ('calendar', 'event')),
    target_id     UUID NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, target_type, target_id)
);

CREATE INDEX idx_subscriptions_user_id ON user_calendar_subscriptions(user_id);
CREATE INDEX idx_subscriptions_target   ON user_calendar_subscriptions(target_type, target_id);

-- User Calendar Exports Log (optional audit trail)
CREATE TABLE IF NOT EXISTS user_calendar_exports (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider      VARCHAR(32) NOT NULL CHECK (provider IN ('ical', 'google_calendar', 'outlook')),
    event_ids     UUID[],
    exported_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_exports_user_id ON user_calendar_exports(user_id);
