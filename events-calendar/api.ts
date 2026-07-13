// ─────────────────────────────────────────────
// Events/Calendar — API Client
// ─────────────────────────────────────────────

import type {
  Calendar,
  CreateCalendarRequest,
  UpdateCalendarRequest,
  CalendarEvent,
  CreateEventRequest,
  UpdateEventRequest,
  RSVP,
  RsvpRequest,
  CalendarPermission,
  UpdatePermissionsRequest,
  PaginatedResponse,
  ApiError,
} from "./types";

// ── HTTP Client ──────────────────────────────

const BASE = "/api/v1";

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = BASE) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    params?: Record<string, string | number | boolean | undefined>,
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`, window.location.origin);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) url.searchParams.set(key, String(value));
      }
    }

    const res = await fetch(url.toString(), {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const err: ApiError = await res.json().catch(() => ({
        code: "UNKNOWN",
        message: res.statusText,
      }));
      throw err;
    }

    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  }

  // ── Calendars ────────────────────────────────

  listCalendars(): Promise<Calendar[]> {
    return this.request("GET", "/calendars");
  }

  createCalendar(data: CreateCalendarRequest): Promise<Calendar> {
    return this.request("POST", "/calendars", data);
  }

  getCalendar(calendarId: string): Promise<Calendar> {
    return this.request("GET", `/calendars/${calendarId}`);
  }

  updateCalendar(
    calendarId: string,
    data: UpdateCalendarRequest,
  ): Promise<Calendar> {
    return this.request("PUT", `/calendars/${calendarId}`, data);
  }

  deleteCalendar(calendarId: string): Promise<void> {
    return this.request("DELETE", `/calendars/${calendarId}`);
  }

  // ── Events ───────────────────────────────────

  listEvents(
    calendarId: string,
    params?: {
      start?: string;
      end?: string;
      cursor?: string;
      limit?: number;
    },
  ): Promise<PaginatedResponse<CalendarEvent>> {
    return this.request("GET", `/calendars/${calendarId}/events`, undefined, {
      start: params?.start,
      end: params?.end,
      cursor: params?.cursor,
      limit: params?.limit,
    });
  }

  createEvent(
    calendarId: string,
    data: CreateEventRequest,
  ): Promise<CalendarEvent> {
    return this.request("POST", `/calendars/${calendarId}/events`, data);
  }

  getEvent(eventId: string): Promise<CalendarEvent> {
    return this.request("GET", `/events/${eventId}`);
  }

  updateEvent(eventId: string, data: UpdateEventRequest): Promise<CalendarEvent> {
    return this.request("PUT", `/events/${eventId}`, data);
  }

  deleteEvent(eventId: string): Promise<void> {
    return this.request("DELETE", `/events/${eventId}`);
  }

  // ── RSVP ─────────────────────────────────────

  rsvpEvent(eventId: string, data: RsvpRequest): Promise<RSVP> {
    return this.request("POST", `/events/${eventId}/rsvp`, data);
  }

  listRsvps(eventId: string): Promise<RSVP[]> {
    return this.request("GET", `/events/${eventId}/rsvps`);
  }

  // ── Permissions ──────────────────────────────

  listPermissions(calendarId: string): Promise<CalendarPermission[]> {
    return this.request("GET", `/calendars/${calendarId}/permissions`);
  }

  updatePermissions(
    calendarId: string,
    data: UpdatePermissionsRequest[],
  ): Promise<CalendarPermission[]> {
    return this.request("PUT", `/calendars/${calendarId}/permissions`, data);
  }
}

export const api = new ApiClient();
export { ApiClient };
