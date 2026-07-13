# Events / Calendar — Design Document

## Overview

The Events/Calendar feature provides time-based scheduling within fluxer. Users can create personal calendars, contribute to community calendars, and manage events with full recurrence, RSVP, and permission controls.

---

## Calendar Model

Two calendar types:

| Type | Scope | Visibility |
|------|-------|------------|
| `user` | Personal | Private by default, shareable |
| `community` | Server-level | All members can view; create/edit governed by roles |

Each calendar has:
- `id` — UUID
- `type` — `user` | `community`
- `name` — Display name
- `ownerId` — User ID (creator)
- `color` — Hex color for UI display
- `description` — Optional
- `createdAt` / `updatedAt`

Users can have multiple personal calendars (e.g., "Work", "Gaming", "Fitness"). Communities have exactly one calendar per community unless configured otherwise.

---

## Event Model

```
CalendarEvent {
  id: string
  calendarId: string
  title: string
  description: string | null
  startTime: ISO 8601
  endTime: ISO 8601
  timezone: string (IANA tz, e.g. "America/New_York")
  recurrence: RecurrenceRule | null
  location: string | null
  imageUrl: string | null
  createdBy: string (user ID)
  rsvpCount: { going: number, maybe: number, declined: number }
  createdAt: string
  updatedAt: string
}
```

### RecurrenceRule

```
RecurrenceRule {
  frequency: "daily" | "weekly" | "monthly" | "yearly"
  interval: number (default 1)
  byDay: string[] | null    // ["MO","WE","FR"]
  byMonthDay: number[] | null // [1, 15]
  endDate: string (ISO) | null
  count: number | null
}
```

Recurrence follows RFC 5545 (iCalendar) semantics. Expanding recurring events is done client-side with a cut-off window (e.g., 1 year from now).

---

## Permission Model

Permissions apply at the **calendar level** (not per-event, unless overridden).

| Permission | Description |
|-----------|-------------|
| `view` | See calendar and events |
| `create` | Create new events |
| `edit` | Edit any event on the calendar |
| `delete` | Delete any event |
| `manage` | Change calendar settings, manage permissions |

Default roles for community calendars:

| Role | Permissions |
|------|------------|
| Everyone | `view` |
| Member | `view`, `create` |
| Moderator | `view`, `create`, `edit`, `delete` |
| Admin/Owner | all |

For user (personal) calendars: the owner has all permissions; guests are granted explicit subsets via sharing.

---

## UX Design

### Desktop

- **Calendar Header**: Month/Week/Day toggle, "Today" button, prev/next navigation
- **Main Area**: Grid-based month view or time-based week/day view
- **Sidebar**: Mini-calendar, calendar list with color dots, filter toggles
- **Event Card**: Small pill in month view; expanded block in week/day with time shown
- **Click event**: Opens detail popover; "Edit" button navigates to modal
- **Double-click empty slot**: Opens EventCreateModal pre-filled with time slot

### Mobile

- **Full-width swipeable views** (horizontal swipe changes day/week; vertical scrolls timeline)
- **Floating action button** (FAB) to create event
- **Bottom sheet** for event detail / creation form
- Calendar list accessible via hamburger or pull-down

---

## API Design

Base: `/api/v1`

```
GET    /calendars                          → Calendar[]
POST   /calendars                          → Calendar
GET    /calendars/:calendarId/events       → CalendarEvent[]
POST   /calendars/:calendarId/events       → CalendarEvent
PUT    /events/:eventId                    → CalendarEvent
DELETE /events/:eventId                    → 204
POST   /events/:eventId/rsvp              → RSVP
GET    /events/:eventId/rsvps             → RSVP[]
GET    /calendars/:calendarId/permissions → Permission[]
PUT    /calendars/:calendarId/permissions → Permission[]
```

### Query Parameters

`GET /calendars/:id/events`
- `start` — ISO date lower bound (default: start of current month)
- `end` — ISO date upper bound (default: end of current month)
- `recurring` — boolean (include recurrence expansions; default: true)

### Pagination

List endpoints use cursor-based pagination via `?cursor=<id>&limit=50`.

---

## Data Flow

1. User opens Calendar tab → store dispatches `fetchCalendars`
2. User selects calendar / date range → store dispatches `fetchEvents`
3. Server returns events with occurrences expanded up to `end` date
4. Client renders events on the grid; recurring events are rendered from the `start` date of the rule
5. Creating/editing/deleting events dispatches optimistic updates with rollback on error
6. RSVPs are submitted optimistically; server validates capacity (if set)

---

## Edge Cases

- **Recurring event editing**: "Edit this occurrence" vs "Edit all occurrences" → stored as override exceptions
- **Time zone changes**: All times stored in UTC; timezone field is display hint
- **Concurrent edits**: Last-writer-wins on events; permission checks at mutation time
- **Deleted calendars**: Soft-delete (archive) to preserve events for audit
- **Large events**: Virtual scrolling in week/day views; paginated month event lists
