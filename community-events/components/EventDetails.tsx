import { observer } from 'mobx-react-lite'
import { useState, useEffect } from 'react'
import type { EventWithRSVP } from '../types'
import { getEvent } from '../api'
import { RSVPButton } from './RSVPButton'
import { RSVPList } from './RSVPList'
import { eventStore } from '../state/EventStore'

interface EventDetailsProps {
  communityId: string
  eventId: string
  onBack: () => void
  onEdit: (event: EventWithRSVP) => void
}

export const EventDetails = observer(function EventDetails({
  communityId,
  eventId,
  onBack,
  onEdit,
}: EventDetailsProps) {
  const [event, setEvent] = useState<EventWithRSVP | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showRSVPs, setShowRSVPs] = useState(false)

  useEffect(() => {
    setLoading(true)
    getEvent(communityId, eventId)
      .then(setEvent)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [communityId, eventId])

  const handleRSVPChange = (updated: EventWithRSVP) => {
    setEvent(updated)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="loading-spinner text-muted" />
      </div>
    )
  }

  if (error || !event) {
    return (
      <div className="py-8 text-center">
        <p className="text-error">{error ?? 'Event not found'}</p>
        <button className="btn btn-ghost mt-4" onClick={onBack}>
          Back to events
        </button>
      </div>
    )
  }

  return (
    <div className="event-details max-w-3xl mx-auto">
      <button className="btn btn-ghost mb-4" onClick={onBack}>
        ← Back to events
      </button>

      {event.cover_image_url && (
        <img
          className="w-full h-64 object-cover rounded-lg mb-6"
          src={event.cover_image_url}
          alt={event.title}
        />
      )}

      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="badge badge-outline">{event.category}</span>
            <span className="badge badge-outline">{event.visibility}</span>
            {event.is_full && <span className="badge badge-warning">Full</span>}
          </div>
          <h1 className="text-3xl font-bold">{event.title}</h1>
        </div>

        {(eventStore.canEdit || eventStore.canEditAny) && (
          <button
            className="btn btn-ghost"
            onClick={() => onEdit(event)}
          >
            Edit
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
        <div className="flex items-center gap-2">
          <span className="font-medium">When:</span>
          <span>
            {new Date(event.start_date).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-medium">Time:</span>
          <span>
            {new Date(event.start_date).toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            })}{' '}
            –{' '}
            {new Date(event.end_date).toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            })}{' '}
            {event.timezone}
          </span>
        </div>
        {event.location && (
          <div className="flex items-center gap-2">
            <span className="font-medium">Location:</span>
            <span>{event.location}</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <span className="font-medium">Attendees:</span>
          <span>
            {event.rsvp_count}
            {event.max_attendees ? ` / ${event.max_attendees}` : ''}
          </span>
        </div>
      </div>

      <div className="prose max-w-none mb-6">
        <p className="whitespace-pre-wrap">{event.description}</p>
      </div>

      <div className="border-t pt-4 space-y-4">
        <RSVPButton
          communityId={communityId}
          eventId={event.id}
          userStatus={event.user_rsvp_status}
          maxAttendees={event.max_attendees}
          currentCount={event.rsvp_count}
          onRSVPChange={handleRSVPChange}
        />

        {eventStore.canManageRSVPs && (
          <div>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setShowRSVPs(!showRSVPs)}
            >
              {showRSVPs ? 'Hide' : 'Show'} RSVPs ({event.rsvp_count})
            </button>
            {showRSVPs && (
              <RSVPList communityId={communityId} eventId={event.id} />
            )}
          </div>
        )}
      </div>
    </div>
  )
})
