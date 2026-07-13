// ─────────────────────────────────────────────
// CalendarView — Month / Week / Day view
// ─────────────────────────────────────────────

import React, { useCallback, useMemo, useState } from "react";
import { observer } from "mobx-react-lite";
import { useCalendarStore } from "../state/calendarStore";
import type { CalendarEvent, CalendarViewMode } from "../types";
import { EventCreateModal } from "./EventCreateModal";

// ── Helpers ──────────────────────────────────

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
}
function startOfWeek(d: Date): Date {
  const copy = new Date(d);
  const day = copy.getDay();
  copy.setDate(copy.getDate() - day);
  copy.setHours(0, 0, 0, 0);
  return copy;
}
function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}
function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}
function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ── Props ────────────────────────────────────

interface CalendarViewProps {
  onSelectEvent?: (event: CalendarEvent) => void;
  onEditEvent?: (event: CalendarEvent) => void;
}

// ── Component ────────────────────────────────

const CalendarView: React.FC<CalendarViewProps> = observer(
  ({ onSelectEvent, onEditEvent }) => {
    const store = useCalendarStore();
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState<{
      start: string;
      end: string;
    } | null>(null);

    // Navigation
    const goPrev = useCallback(() => store.navigate(-1), [store]);
    const goNext = useCallback(() => store.navigate(1), [store]);
    const goToday = useCallback(() => store.goToToday(), [store]);

    // View mode
    const setView = useCallback(
      (mode: CalendarViewMode) => (store.viewMode = mode),
      [store],
    );

    // ── Month Grid ──────────────────────────────

    const monthGrid = useMemo(() => {
      if (store.viewMode !== "month") return [];
      const start = startOfMonth(store.currentDate);
      const end = endOfMonth(store.currentDate);
      const startGrid = startOfWeek(start);
      const weeks: Date[][] = [];
      let cursor = new Date(startGrid);
      while (cursor <= end || weeks.length < 6) {
        const week: Date[] = [];
        for (let i = 0; i < 7; i++) {
          week.push(new Date(cursor));
          cursor = addDays(cursor, 1);
        }
        weeks.push(week);
        if (weeks.length >= 6) break;
      }
      return weeks;
    }, [store.currentDate, store.viewMode]);

    // ── Events for a day ────────────────────────

    const eventsForDay = useCallback(
      (day: Date): CalendarEvent[] => {
        return store.events.filter((e) => isSameDay(new Date(e.startTime), day));
      },
      [store.events],
    );

    // ── Double-click / click slot handler ───────

    const handleSlotClick = useCallback(
      (day: Date) => {
        const start = new Date(day);
        start.setHours(9, 0, 0, 0);
        const end = new Date(day);
        end.setHours(10, 0, 0, 0);
        setSelectedSlot({
          start: start.toISOString(),
          end: end.toISOString(),
        });
        setShowCreateModal(true);
      },
      [],
    );

    // ── Event click ─────────────────────────────

    const handleEventClick = useCallback(
      (event: CalendarEvent, e: React.MouseEvent) => {
        e.stopPropagation();
        onSelectEvent?.(event);
      },
      [onSelectEvent],
    );

    // ── Title ───────────────────────────────────

    const title = useMemo(() => {
      const d = store.currentDate;
      switch (store.viewMode) {
        case "month":
          return d.toLocaleDateString([], { month: "long", year: "numeric" });
        case "week":
          return `Week of ${startOfWeek(d).toLocaleDateString([], { month: "short", day: "numeric" })}`;
        case "day":
          return d.toLocaleDateString([], {
            weekday: "long",
            month: "long",
            day: "numeric",
          });
      }
    }, [store.currentDate, store.viewMode]);

    // ── Loading / Error / Empty ─────────────────

    if (store.loading) {
      return (
        <div className="calendar-view calendar-view--loading" role="status">
          <div className="calendar-view__spinner" aria-label="Loading events…" />
          <p>Loading calendar…</p>
        </div>
      );
    }

    if (store.error) {
      return (
        <div className="calendar-view calendar-view--error" role="alert">
          <p>Failed to load calendar.</p>
          <p className="calendar-view__error-detail">{store.error}</p>
          <button onClick={() => store.fetchEvents(store.selectedCalendarId)}>
            Retry
          </button>
        </div>
      );
    }

    return (
      <div className="calendar-view">
        {/* ── Header ───────────────────────────── */}
        <header className="calendar-view__header">
          <div className="calendar-view__nav">
            <button onClick={goPrev} aria-label="Previous">
              &larr;
            </button>
            <h2 className="calendar-view__title">{title}</h2>
            <button onClick={goNext} aria-label="Next">
              &rarr;
            </button>
            <button onClick={goToday} className="calendar-view__today-btn">
              Today
            </button>
          </div>

          <div className="calendar-view__view-toggles">
            {(["month", "week", "day"] as const).map((mode) => (
              <button
                key={mode}
                className={`calendar-view__toggle ${store.viewMode === mode ? "calendar-view__toggle--active" : ""}`}
                onClick={() => setView(mode)}
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>
        </header>

        {/* ── Empty State ──────────────────────── */}
        {store.events.length === 0 && !store.loading && (
          <div className="calendar-view__empty">
            <p>No events yet.</p>
            <button onClick={() => handleSlotClick(new Date())}>
              Create your first event
            </button>
          </div>
        )}

        {/* ── Month View ───────────────────────── */}
        {store.viewMode === "month" && (
          <div className="calendar-view__month-grid" role="grid">
            <div className="calendar-view__day-headers" role="row">
              {DAY_NAMES.map((name) => (
                <div key={name} className="calendar-view__day-header" role="columnheader">
                  {name}
                </div>
              ))}
            </div>

            {monthGrid.map((week, wi) => (
              <div key={wi} className="calendar-view__week" role="row">
                {week.map((day, di) => {
                  const events = eventsForDay(day);
                  const isToday = isSameDay(day, new Date());
                  const isCurrentMonth =
                    day.getMonth() === store.currentDate.getMonth();

                  return (
                    <div
                      key={di}
                      className={`calendar-view__day ${isToday ? "calendar-view__day--today" : ""} ${!isCurrentMonth ? "calendar-view__day--other" : ""}`}
                      role="gridcell"
                      onClick={() => handleSlotClick(day)}
                    >
                      <span className="calendar-view__day-num">{day.getDate()}</span>
                      <div className="calendar-view__day-events">
                        {events.slice(0, 3).map((event) => (
                          <button
                            key={event.id}
                            className="calendar-view__event-pill"
                            onClick={(e) => handleEventClick(event, e)}
                            title={event.title}
                          >
                            {event.title}
                          </button>
                        ))}
                        {events.length > 3 && (
                          <span className="calendar-view__more">
                            +{events.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {/* ── Week / Day View ──────────────────── */}
        {(store.viewMode === "week" || store.viewMode === "day") && (
          <div className="calendar-view__timeline">
            <div className="calendar-view__time-labels">
              {Array.from({ length: 24 }, (_, i) => (
                <div key={i} className="calendar-view__time-label">
                  {i === 0
                    ? "12 AM"
                    : i < 12
                      ? `${i} AM`
                      : i === 12
                        ? "12 PM"
                        : `${i - 12} PM`}
                </div>
              ))}
            </div>

            <div className="calendar-view__timeline-body">
              {store.events.length === 0 && (
                <div className="calendar-view__empty-timeline">
                  <p>No events in this view.</p>
                </div>
              )}
              {store.events.map((event) => (
                <div
                  key={event.id}
                  className="calendar-view__event-card"
                  onClick={() => onEditEvent?.(event)}
                  role="button"
                  tabIndex={0}
                >
                  <strong>{event.title}</strong>
                  <span className="calendar-view__event-time">
                    {formatTime(event.startTime)} – {formatTime(event.endTime)}
                  </span>
                  {event.location && (
                    <span className="calendar-view__event-location">
                      {event.location}
                    </span>
                  )}
                  <span className="calendar-view__event-rsvp">
                    {event.rsvpCount.going} going
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Create Modal ──────────────────────── */}
        {showCreateModal && (
          <EventCreateModal
            defaultStart={selectedSlot?.start}
            defaultEnd={selectedSlot?.end}
            onClose={() => {
              setShowCreateModal(false);
              setSelectedSlot(null);
            }}
          />
        )}
      </div>
    );
  },
);

export { CalendarView };
