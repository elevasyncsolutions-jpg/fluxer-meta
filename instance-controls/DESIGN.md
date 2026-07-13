# Instance Controls / Safety — Design Document

## Overview
Instance Controls provides admin-level oversight and safety features for the entire Fluxer instance. It is the backbone for:
- Admin calendar showing all community events
- NSFW / CSAM scanning of image uploads (used by community-events)
- Event moderation (view, delete, flag across all communities)
- Full audit trail for all event mutations

## Architecture
Instance Controls exposes a shared audit log and scanning API that community-events calls into. The admin panel surfaces all events instance-wide, and provides configuration for scanner sensitivity, allowed image types, and moderation workflows.

## Data Model
- **audit_log**: Immutable log of all event-related actions
- **image_scans**: Records of scanned images with verdicts
- **scanner_config**: Instance-level scanner configuration
- **flagged_events**: Events flagged by the scanner or moderators

## Security
- Admin-only access for all instance-controls endpoints
- RLS ensures only users with `admin` role on the instance can access
- Audit log is append-only (no updates or deletes)

## Integration with Community Events
- `community-events/api.ts` imports `adminAuditLog` to log event mutations
- `community-events/api.ts` calls `scanEventImage` before accepting cover images
- The admin panel in instance-controls displays events fetched from community-events tables
- The database trigger `log_event_audit()` in community-events inserts directly into the `audit_log` table

## Permissions
| Action                         | Instance Admin |
|-------------------------------|:--------------:|
| View all events (all communities) | ✓            |
| Delete any event               | ✓              |
| View audit log                 | ✓              |
| Configure scanner              | ✓              |
| View scan results              | ✓              |
| Flag / unflag events           | ✓              |
