# Community Events — Design Document

## Overview
Community Events is a feature that allows Fluxer communities to create, manage, and participate in events. It provides a visual events page with CRUD operations, an RSVP system, and multiple view modes.

## Architecture
Events are scoped to a `community_id` and stored in PostgreSQL with Row-Level Security (RLS). The feature depends on Instance Controls for:
- Admin-level moderation and deletion of events across all communities
- NSFW/CSAM scanning of event image uploads
- Full audit trail for all event mutations
- Calendar visibility in the Admin panel

## Data Model
- **community_events**: Core event entity (title, description, start/end time, location, cover image, category, visibility, max attendees)
- **event_rsvps**: RSVP records tied to an event and an identity

## Security
- RLS policies enforce community membership for reads
- Write access requires appropriate community role (admin, moderator, or events_manager)
- Image attachments are routed through instance-controls scanners before being accepted
- All mutations are logged to instance-controls' audit trail

## Views
- **List view**: Compact card layout, useful for many events
- **Grid view**: Visually rich cards with cover image and metadata

## Dependencies
- `@fluxer/instance-controls` — admin oversight, scanning, audit logging
- `@fluxer/core` — identity, community membership, roles

## Permissions Matrix
| Action                  | Member | Moderator | Events Manager | Admin |
|------------------------|--------|-----------|----------------|-------|
| View public events     | ✓      | ✓         | ✓              | ✓     |
| RSVP                   | ✓      | ✓         | ✓              | ✓     |
| Create event           | —      | ✓         | ✓              | ✓     |
| Edit own event         | —      | ✓         | ✓              | ✓     |
| Edit any event         | —      | —         | ✓              | ✓     |
| Delete event           | —      | —         | ✓              | ✓     |
| View RSVPs             | —      | ✓         | ✓              | ✓     |
