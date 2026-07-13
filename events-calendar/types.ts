// ─────────────────────────────────────────────
// Events/Calendar — TypeScript Type Definitions
// ─────────────────────────────────────────────

// ── Calendar ─────────────────────────────────

export type CalendarType = "user" | "community";

export interface Calendar {
  id: string;
  type: CalendarType;
  name: string;
  ownerId: string;
  color: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCalendarRequest {
  type: CalendarType;
  name: string;
  color?: string;
  description?: string;
}

export interface UpdateCalendarRequest {
  name?: string;
  color?: string;
  description?: string;
}

// ── Recurrence ───────────────────────────────

export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  interval: number;
  byDay: string[] | null;
  byMonthDay: number[] | null;
  endDate: string | null;
  count: number | null;
}

// ── Event ────────────────────────────────────

export interface EventRsvpCount {
  going: number;
  maybe: number;
  declined: number;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  timezone: string;
  recurrence: RecurrenceRule | null;
  location: string | null;
  imageUrl: string | null;
  createdBy: string;
  rsvpCount: EventRsvpCount;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEventRequest {
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  timezone?: string;
  recurrence?: RecurrenceRule;
  location?: string;
  imageUrl?: string;
}

export interface UpdateEventRequest {
  title?: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  timezone?: string;
  recurrence?: RecurrenceRule | null;
  location?: string;
  imageUrl?: string;
}

// ── RSVP ─────────────────────────────────────

export type RsvpStatus = "going" | "maybe" | "declined";

export interface RSVP {
  id: string;
  eventId: string;
  userId: string;
  status: RsvpStatus;
  respondedAt: string;
}

export interface RsvpRequest {
  status: RsvpStatus;
}

// ── Permissions ──────────────────────────────

export type EventPermission = "view" | "create" | "edit" | "delete" | "manage";

export interface CalendarPermission {
  id: string;
  calendarId: string;
  roleId: string;
  permissions: EventPermission[];
  createdAt: string;
  updatedAt: string;
}

export interface UpdatePermissionsRequest {
  roleId: string;
  permissions: EventPermission[];
}

// ── View ─────────────────────────────────────

export type CalendarViewMode = "month" | "week" | "day";

// ── API Responses ────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  cursor: string | null;
  hasMore: boolean;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}
