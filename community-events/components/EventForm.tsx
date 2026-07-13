import { useState, useCallback } from 'react'
import type {
  CommunityEvent,
  CreateEventPayload,
  EventCategory,
  EventVisibility,
} from '../types'
import { createEvent, updateEvent } from '../api'

interface EventFormProps {
  communityId: string
  event?: CommunityEvent | null
  onSaved: (event: CommunityEvent) => void
  onCancel: () => void
}

interface FormErrors {
  title?: string
  start_date?: string
  end_date?: string
  description?: string
  general?: string
}

export function EventForm({ communityId, event, onSaved, onCancel }: EventFormProps) {
  const isEditing = !!event
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})

  const [title, setTitle] = useState(event?.title ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [startDate, setStartDate] = useState(
    event ? toLocalDateTimeString(event.start_date) : ''
  )
  const [endDate, setEndDate] = useState(
    event ? toLocalDateTimeString(event.end_date) : ''
  )
  const [timezone, setTimezone] = useState(
    event?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  )
  const [location, setLocation] = useState(event?.location ?? '')
  const [coverImage, setCoverImage] = useState<File | null>(null)
  const [category, setCategory] = useState<EventCategory>(event?.category ?? 'meetup')
  const [visibility, setVisibility] = useState<EventVisibility>(
    event?.visibility ?? 'public'
  )
  const [maxAttendees, setMaxAttendees] = useState<string>(
    event?.max_attendees?.toString() ?? ''
  )

  const validate = useCallback((): FormErrors => {
    const errs: FormErrors = {}
    if (!title.trim()) errs.title = 'Title is required'
    if (title.length > 300) errs.title = 'Title is too long (max 300)'
    if (!startDate) errs.start_date = 'Start date is required'
    if (!endDate) errs.end_date = 'End date is required'
    if (startDate && endDate && new Date(startDate) >= new Date(endDate)) {
      errs.end_date = 'End date must be after start date'
    }
    if (description.length > 10000) errs.description = 'Description too long (max 10000)'
    return errs
  }, [title, startDate, endDate, description])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSubmitting(true)
    setErrors({})

    try {
      if (isEditing && event) {
        const updated = await updateEvent(communityId, {
          id: event.id,
          title: title.trim(),
          description,
          start_date: new Date(startDate).toISOString(),
          end_date: new Date(endDate).toISOString(),
          timezone,
          location: location.trim() || null,
          cover_image: coverImage,
          category,
          visibility,
          max_attendees: maxAttendees ? parseInt(maxAttendees, 10) : null,
        })
        onSaved(updated)
      } else {
        const payload: CreateEventPayload = {
          title: title.trim(),
          description,
          start_date: new Date(startDate).toISOString(),
          end_date: new Date(endDate).toISOString(),
          timezone,
          location: location.trim() || null,
          cover_image: coverImage,
          category,
          visibility,
          max_attendees: maxAttendees ? parseInt(maxAttendees, 10) : null,
        }
        const created = await createEvent(communityId, payload)
        onSaved(created)
      }
    } catch (err: any) {
      setErrors({ general: err.message ?? 'Failed to save event' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="event-form space-y-4" onSubmit={handleSubmit}>
      <h2 className="text-xl font-bold">
        {isEditing ? 'Edit Event' : 'Create Event'}
      </h2>

      {errors.general && (
        <div className="alert alert-error">{errors.general}</div>
      )}

      <div className="form-group">
        <label htmlFor="event-title" className="label">
          Title <span className="text-error">*</span>
        </label>
        <input
          id="event-title"
          className={`input ${errors.title ? 'input-error' : ''}`}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={300}
          required
        />
        {errors.title && <p className="text-error text-sm mt-1">{errors.title}</p>}
      </div>

      <div className="form-group">
        <label htmlFor="event-description" className="label">Description</label>
        <textarea
          id="event-description"
          className={`textarea ${errors.description ? 'textarea-error' : ''}`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          maxLength={10000}
        />
        {errors.description && (
          <p className="text-error text-sm mt-1">{errors.description}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="form-group">
          <label htmlFor="event-start" className="label">
            Start <span className="text-error">*</span>
          </label>
          <input
            id="event-start"
            className={`input ${errors.start_date ? 'input-error' : ''}`}
            type="datetime-local"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
          {errors.start_date && (
            <p className="text-error text-sm mt-1">{errors.start_date}</p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="event-end" className="label">
            End <span className="text-error">*</span>
          </label>
          <input
            id="event-end"
            className={`input ${errors.end_date ? 'input-error' : ''}`}
            type="datetime-local"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
          {errors.end_date && (
            <p className="text-error text-sm mt-1">{errors.end_date}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="form-group">
          <label htmlFor="event-tz" className="label">Timezone</label>
          <select
            id="event-tz"
            className="select"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          >
            {Intl.supportedValuesOf('timeZone').map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="event-category" className="label">Category</label>
          <select
            id="event-category"
            className="select"
            value={category}
            onChange={(e) => setCategory(e.target.value as EventCategory)}
          >
            <option value="meetup">Meetup</option>
            <option value="social">Social</option>
            <option value="workshop">Workshop</option>
            <option value="conference">Conference</option>
            <option value="game">Game</option>
            <option value="stream">Stream</option>
            <option value="fundraiser">Fundraiser</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="form-group">
          <label htmlFor="event-visibility" className="label">Visibility</label>
          <select
            id="event-visibility"
            className="select"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as EventVisibility)}
          >
            <option value="public">Public</option>
            <option value="members_only">Members only</option>
            <option value="invite_only">Invite only</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="event-max-attendees" className="label">
            Max attendees (optional)
          </label>
          <input
            id="event-max-attendees"
            className="input"
            type="number"
            min={1}
            value={maxAttendees}
            onChange={(e) => setMaxAttendees(e.target.value)}
            placeholder="No limit"
          />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="event-location" className="label">Location (optional)</label>
        <input
          id="event-location"
          className="input"
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Online / venue address"
          maxLength={500}
        />
      </div>

      <div className="form-group">
        <label htmlFor="event-cover" className="label">Cover image (optional)</label>
        <input
          id="event-cover"
          className="input"
          type="file"
          accept="image/*"
          onChange={(e) => setCoverImage(e.target.files?.[0] ?? null)}
        />
        {isEditing && !coverImage && event?.cover_image_url && (
          <p className="text-sm text-muted mt-1">
            Current image will be kept if none selected
          </p>
        )}
      </div>

      <div className="flex gap-2 justify-end pt-2">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={submitting}
        >
          {submitting ? 'Saving...' : isEditing ? 'Update Event' : 'Create Event'}
        </button>
      </div>
    </form>
  )
}

function toLocalDateTimeString(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
