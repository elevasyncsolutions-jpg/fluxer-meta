// ─────────────────────────────────────────────
// EventCreateModal — Create / Edit Event Form
// ─────────────────────────────────────────────

import React, { useCallback, useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { useCalendarStore } from "../state/calendarStore";
import type {
  CreateEventRequest,
  RecurrenceFrequency,
  RecurrenceRule,
} from "../types";

// ── Props ────────────────────────────────────

interface EventCreateModalProps {
  eventId?: string;
  defaultStart?: string;
  defaultEnd?: string;
  onClose: () => void;
}

// ── Constants ────────────────────────────────

const FREQUENCIES: { value: RecurrenceFrequency | ""; label: string }[] = [
  { value: "", label: "Does not repeat" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

const DAY_OPTIONS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

// ── Helpers ──────────────────────────────────

function toDatetimeLocal(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ── Component ────────────────────────────────

const EventCreateModal: React.FC<EventCreateModalProps> = observer(
  ({ eventId, defaultStart, defaultEnd, onClose }) => {
    const store = useCalendarStore();
    const isEditing = !!eventId;

    const existingEvent = eventId
      ? store.events.find((e) => e.id === eventId)
      : null;

    // ── Form State ──────────────────────────────
    const [title, setTitle] = useState(existingEvent?.title ?? "");
    const [description, setDescription] = useState(
      existingEvent?.description ?? "",
    );
    const [startTime, setStartTime] = useState(
      toDatetimeLocal(defaultStart ?? existingEvent?.startTime ?? ""),
    );
    const [endTime, setEndTime] = useState(
      toDatetimeLocal(defaultEnd ?? existingEvent?.endTime ?? ""),
    );
    const [timezone] = useState(
      existingEvent?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
    const [location, setLocation] = useState(existingEvent?.location ?? "");

    // Recurrence
    const [recurFrequency, setRecurFrequency] = useState<
      RecurrenceFrequency | ""
    >(existingEvent?.recurrence?.frequency ?? "");
    const [recurInterval, setRecurInterval] = useState(
      existingEvent?.recurrence?.interval ?? 1,
    );
    const [recurByDay, setRecurByDay] = useState<string[]>(
      existingEvent?.recurrence?.byDay ?? [],
    );
    const [recurEndDate, setRecurEndDate] = useState(
      existingEvent?.recurrence?.endDate
        ? toDatetimeLocal(existingEvent.recurrence.endDate).slice(0, 10)
        : "",
    );

    // Image
    const [imageUrl, setImageUrl] = useState(existingEvent?.imageUrl ?? "");
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Validation
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitting, setSubmitting] = useState(false);

    // ── Validation ──────────────────────────────
    const validate = useCallback((): boolean => {
      const errs: Record<string, string> = {};
      if (!title.trim()) errs.title = "Title is required.";
      if (!startTime) errs.startTime = "Start time is required.";
      if (!endTime) errs.endTime = "End time is required.";
      if (startTime && endTime && new Date(startTime) >= new Date(endTime)) {
        errs.endTime = "End time must be after start time.";
      }
      if (recurInterval < 1) errs.recurInterval = "Interval must be at least 1.";
      setErrors(errs);
      return Object.keys(errs).length === 0;
    }, [title, startTime, endTime, recurInterval]);

    // ── Image upload mock ───────────────────────
    const handleImageUpload = useCallback(() => {
      const file = fileInputRef.current?.files?.[0];
      if (!file) return;
      // In production, upload to a blob store and set the returned URL.
      // For this reference, we create an object URL.
      const url = URL.createObjectURL(file);
      setImageUrl(url);
    }, []);

    // ── Submit ──────────────────────────────────
    const handleSubmit = useCallback(
      async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validate()) return;
        setSubmitting(true);

        let recurrence: RecurrenceRule | null = null;
        if (recurFrequency) {
          recurrence = {
            frequency: recurFrequency as RecurrenceFrequency,
            interval: recurInterval,
            byDay: recurByDay.length > 0 ? recurByDay : null,
            byMonthDay: null,
            endDate: recurEndDate ? new Date(recurEndDate).toISOString() : null,
            count: null,
          };
        }

        const payload: CreateEventRequest = {
          title: title.trim(),
          description: description.trim() || undefined,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          timezone,
          recurrence: recurrence ?? undefined,
          location: location.trim() || undefined,
          imageUrl: imageUrl || undefined,
        };

        try {
          if (isEditing && eventId) {
            await store.updateEvent(eventId, payload);
          } else {
            await store.createEvent(payload);
          }
          onClose();
        } catch {
          // Error is set in store
        } finally {
          setSubmitting(false);
        }
      },
      [
        validate,
        title,
        description,
        startTime,
        endTime,
        timezone,
        location,
        imageUrl,
        recurFrequency,
        recurInterval,
        recurByDay,
        recurEndDate,
        store,
        isEditing,
        eventId,
        onClose,
      ],
    );

    // ── Toggle day button ───────────────────────
    const toggleDay = useCallback(
      (day: string) => {
        setRecurByDay((prev) =>
          prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
        );
      },
      [],
    );

    // ── Render ──────────────────────────────────
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div
          className="event-create-modal"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-modal-title"
        >
          <header className="event-create-modal__header">
            <h2 id="event-modal-title">
              {isEditing ? "Edit Event" : "Create Event"}
            </h2>
            <button
              className="event-create-modal__close"
              onClick={onClose}
              aria-label="Close"
            >
              &times;
            </button>
          </header>

          <form className="event-create-modal__form" onSubmit={handleSubmit}>
            {/* Title */}
            <label className="event-create-modal__field">
              <span>Title *</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Event title"
                maxLength={120}
              />
              {errors.title && (
                <span className="event-create-modal__error">{errors.title}</span>
              )}
            </label>

            {/* Description */}
            <label className="event-create-modal__field">
              <span>Description</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a description…"
                rows={3}
              />
            </label>

            {/* Date / Time */}
            <div className="event-create-modal__row">
              <label className="event-create-modal__field">
                <span>Start *</span>
                <input
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
                {errors.startTime && (
                  <span className="event-create-modal__error">
                    {errors.startTime}
                  </span>
                )}
              </label>
              <label className="event-create-modal__field">
                <span>End *</span>
                <input
                  type="datetime-local"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
                {errors.endTime && (
                  <span className="event-create-modal__error">
                    {errors.endTime}
                  </span>
                )}
              </label>
            </div>

            <p className="event-create-modal__tz-hint">
              All times in <strong>{timezone}</strong>
            </p>

            {/* Recurrence */}
            <div className="event-create-modal__recurrence">
              <label className="event-create-modal__field">
                <span>Repeat</span>
                <select
                  value={recurFrequency}
                  onChange={(e) =>
                    setRecurFrequency(e.target.value as RecurrenceFrequency | "")
                  }
                >
                  {FREQUENCIES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              {recurFrequency && (
                <>
                  <label className="event-create-modal__field">
                    <span>Every</span>
                    <input
                      type="number"
                      min={1}
                      value={recurInterval}
                      onChange={(e) => setRecurInterval(Number(e.target.value))}
                    />
                    <span>{recurFrequency}(s)</span>
                  </label>

                  {recurFrequency === "weekly" && (
                    <fieldset className="event-create-modal__days">
                      <legend>Repeat on</legend>
                      {DAY_OPTIONS.map((day) => (
                        <button
                          key={day}
                          type="button"
                          className={`event-create-modal__day-btn ${recurByDay.includes(day) ? "event-create-modal__day-btn--active" : ""}`}
                          onClick={() => toggleDay(day)}
                        >
                          {day}
                        </button>
                      ))}
                    </fieldset>
                  )}

                  <label className="event-create-modal__field">
                    <span>End date (optional)</span>
                    <input
                      type="date"
                      value={recurEndDate}
                      onChange={(e) => setRecurEndDate(e.target.value)}
                    />
                  </label>
                </>
              )}
            </div>

            {/* Location */}
            <label className="event-create-modal__field">
              <span>Location</span>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Add a location…"
              />
            </label>

            {/* Image */}
            <label className="event-create-modal__field">
              <span>Image</span>
              <div className="event-create-modal__image-upload">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  style={{ display: "none" }}
                />
                <button
                  type="button"
                  className="event-create-modal__upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {imageUrl ? "Change image" : "Upload image"}
                </button>
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Event preview"
                    className="event-create-modal__preview"
                  />
                )}
              </div>
            </label>

            {/* Submit */}
            <div className="event-create-modal__actions">
              <button
                type="button"
                className="event-create-modal__cancel"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="event-create-modal__submit"
                disabled={submitting}
              >
                {submitting
                  ? "Saving…"
                  : isEditing
                    ? "Save Changes"
                    : "Create Event"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  },
);

export { EventCreateModal };
