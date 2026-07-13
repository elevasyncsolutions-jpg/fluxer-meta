// ─────────────────────────────────────────────
// calendarStore — MobX state for Events/Calendar
// ─────────────────────────────────────────────

import { makeAutoObservable, runInAction } from "mobx";
import { createContext, useContext } from "react";
import { api } from "../api";
import type {
  Calendar,
  CalendarEvent,
  CalendarViewMode,
  CreateCalendarRequest,
  CreateEventRequest,
  UpdateCalendarRequest,
  UpdateEventRequest,
} from "../types";

// ── Store ────────────────────────────────────

class CalendarStore {
  // ── State ─────────────────────────────────

  calendars: Calendar[] = [];
  events: CalendarEvent[] = [];

  selectedCalendarId: string | null = null;
  currentDate: Date = new Date();
  viewMode: CalendarViewMode = "month";

  loading: boolean = false;
  error: string | null = null;

  // ── Constructor ───────────────────────────

  constructor() {
    makeAutoObservable(this);
  }

  // ── Computed ──────────────────────────────

  get selectedCalendar(): Calendar | undefined {
    return this.calendars.find((c) => c.id === this.selectedCalendarId);
  }

  get userCalendars(): Calendar[] {
    return this.calendars.filter((c) => c.type === "user");
  }

  get communityCalendars(): Calendar[] {
    return this.calendars.filter((c) => c.type === "community");
  }

  // ── Calendar Actions ──────────────────────

  async fetchCalendars(): Promise<void> {
    this.loading = true;
    this.error = null;
    try {
      const calendars = await api.listCalendars();
      runInAction(() => {
        this.calendars = calendars;
        if (calendars.length > 0 && !this.selectedCalendarId) {
          this.selectedCalendarId = calendars[0].id;
        }
      });
    } catch (err: unknown) {
      runInAction(() => {
        this.error = err instanceof Error ? err.message : "Failed to load calendars";
      });
    } finally {
      runInAction(() => {
        this.loading = false;
      });
    }
  }

  async createCalendar(data: CreateCalendarRequest): Promise<Calendar> {
    const calendar = await api.createCalendar(data);
    runInAction(() => {
      this.calendars.push(calendar);
      this.selectedCalendarId = calendar.id;
    });
    return calendar;
  }

  async updateCalendar(
    id: string,
    data: UpdateCalendarRequest,
  ): Promise<Calendar> {
    const updated = await api.updateCalendar(id, data);
    runInAction(() => {
      const idx = this.calendars.findIndex((c) => c.id === id);
      if (idx !== -1) this.calendars[idx] = updated;
    });
    return updated;
  }

  async deleteCalendar(id: string): Promise<void> {
    await api.deleteCalendar(id);
    runInAction(() => {
      this.calendars = this.calendars.filter((c) => c.id !== id);
      if (this.selectedCalendarId === id) {
        this.selectedCalendarId = this.calendars[0]?.id ?? null;
      }
    });
  }

  // ── Event Actions ─────────────────────────

  async fetchEvents(
    calendarId?: string | null,
    start?: string,
    end?: string,
  ): Promise<void> {
    const id = calendarId ?? this.selectedCalendarId;
    if (!id) return;

    this.loading = true;
    this.error = null;
    try {
      const startIso =
        start ??
        new Date(
          this.currentDate.getFullYear(),
          this.currentDate.getMonth(),
          1,
        ).toISOString();
      const endIso =
        end ??
        new Date(
          this.currentDate.getFullYear(),
          this.currentDate.getMonth() + 1,
          0,
          23,
          59,
          59,
        ).toISOString();

      const result = await api.listEvents(id, { start: startIso, end: endIso });
      runInAction(() => {
        this.events = result.data;
      });
    } catch (err: unknown) {
      runInAction(() => {
        this.error = err instanceof Error ? err.message : "Failed to load events";
      });
    } finally {
      runInAction(() => {
        this.loading = false;
      });
    }
  }

  async createEvent(data: CreateEventRequest): Promise<CalendarEvent> {
    if (!this.selectedCalendarId) throw new Error("No calendar selected");
    const event = await api.createEvent(this.selectedCalendarId, data);
    runInAction(() => {
      this.events.push(event);
    });
    return event;
  }

  async updateEvent(
    eventId: string,
    data: UpdateEventRequest,
  ): Promise<CalendarEvent> {
    const updated = await api.updateEvent(eventId, data);
    runInAction(() => {
      const idx = this.events.findIndex((e) => e.id === eventId);
      if (idx !== -1) this.events[idx] = updated;
    });
    return updated;
  }

  async deleteEvent(eventId: string): Promise<void> {
    await api.deleteEvent(eventId);
    runInAction(() => {
      this.events = this.events.filter((e) => e.id !== eventId);
    });
  }

  async rsvpEvent(
    eventId: string,
    status: "going" | "maybe" | "declined",
  ): Promise<void> {
    await api.rsvpEvent(eventId, { status });
    // Refetch events to get updated RSVP counts
    await this.fetchEvents();
  }

  // ── Navigation ────────────────────────────

  goToToday(): void {
    this.currentDate = new Date();
  }

  navigate(delta: number): void {
    const d = new Date(this.currentDate);
    switch (this.viewMode) {
      case "month":
        d.setMonth(d.getMonth() + delta);
        break;
      case "week":
        d.setDate(d.getDate() + delta * 7);
        break;
      case "day":
        d.setDate(d.getDate() + delta);
        break;
    }
    this.currentDate = d;
  }

  selectCalendar(id: string): void {
    this.selectedCalendarId = id;
    this.fetchEvents(id);
  }
}

// ── Context + Hook ──────────────────────────

const CalendarStoreContext = createContext<CalendarStore | null>(null);

function createCalendarStore(): CalendarStore {
  return new CalendarStore();
}

function useCalendarStore(): CalendarStore {
  const store = useContext(CalendarStoreContext);
  if (!store) throw new Error("useCalendarStore must be used within a provider");
  return store;
}

export { CalendarStore, CalendarStoreContext, createCalendarStore, useCalendarStore };
