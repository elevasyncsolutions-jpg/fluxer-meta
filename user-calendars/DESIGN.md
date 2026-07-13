# User Calendars — Design Document

## Overview
Allow users to subscribe to bounty/event calendars and export events to external providers (iCal, Google Calendar, Outlook).

## Features
1. **Subscribing to Events** – Users can subscribe/unsubscribe to event categories or specific events.
2. **Exporting Calendars** – Export user calendars or specific events as iCal (.ics) or CSV.
3. **External Provider Sync** – One-click redirects for Google Calendar / Outlook web add.

## Data Model
- `user_calendar_subscriptions` – links a user to an event calendar or category.
- `user_calendar_exports` – tracks export history (optional).
- Events are stored elsewhere; this module references them by `event_id`.

## Architecture

```
user-calendars/
  DESIGN.md
  types.ts          — shared TS types
  api.ts            — API route handlers
  components/
    SubscribeButton.tsx   — subscribe/unsubscribe widget
    ExportMenu.tsx        — export dropdown
  state/
    subscriptionStore.ts  — MobX store
  schema.sql             — PostgreSQL DDL
```

## API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST   | /api/calendars/subscribe   | Subscribe to a calendar/event |
| POST   | /api/calendars/unsubscribe | Unsubscribe |
| GET    | /api/calendars/my         | List user subscriptions |
| GET    | /api/calendars/export/ical| Export as .ics |
| GET    | /api/calendars/export/csv | Export as .csv |
| GET    | /api/calendars/export/google | Redirect to Google Calendar |
| GET    | /api/calendars/export/outlook | Redirect to Outlook Calendar |

## Provider Links
- **Google Calendar**: `https://www.google.com/calendar/render?cid=<ICS_URL>`
- **Outlook**: `https://outlook.live.com/owa?path=/calendar/action/compose&rru=addevent&...`
