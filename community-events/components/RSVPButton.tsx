import { useState, useCallback } from 'react'
import type { RSVPStatus, EventWithRSVP } from '../types'
import { setRSVP, removeRSVP, getEvent } from '../api'

interface RSVPButtonProps {
  communityId: string
  eventId: string
  userStatus: RSVPStatus | null
  maxAttendees: number | null
  currentCount: number
  onRSVPChange: (event: EventWithRSVP) => void
}

const STATUS_LABELS: Record<RSVPStatus, string> = {
  going: "I'm going",
  maybe: 'Maybe',
  declined: 'Not going',
  waitlisted: 'Waitlisted',
}

const STATUS_ORDER: RSVPStatus[] = ['going', 'maybe', 'declined']

export function RSVPButton({
  communityId,
  eventId,
  userStatus,
  maxAttendees,
  currentCount,
  onRSVPChange,
}: RSVPButtonProps) {
  const [loading, setLoading] = useState(false)
  const [showSelector, setShowSelector] = useState(false)

  const isFull = maxAttendees !== null && currentCount >= maxAttendees && userStatus !== 'going'

  const handleRSVP = useCallback(
    async (status: RSVPStatus) => {
      setLoading(true)
      try {
        await setRSVP(communityId, { event_id: eventId, status })
        const updated = await getEvent(communityId, eventId)
        onRSVPChange(updated)
        setShowSelector(false)
      } catch {
        // error handled by caller
      } finally {
        setLoading(false)
      }
    },
    [communityId, eventId, onRSVPChange]
  )

  const handleCancelRSVP = useCallback(async () => {
    setLoading(true)
    try {
      await removeRSVP(communityId, eventId)
      const updated = await getEvent(communityId, eventId)
      onRSVPChange(updated)
    } catch {
      // error handled by caller
    } finally {
      setLoading(false)
    }
  }, [communityId, eventId, onRSVPChange])

  if (userStatus) {
    return (
      <div className="rsvp-active flex items-center gap-2">
        <button
          className="btn btn-primary"
          onClick={() => setShowSelector(!showSelector)}
          disabled={loading}
        >
          {STATUS_LABELS[userStatus]} {loading ? '...' : '▼'}
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={handleCancelRSVP}
          disabled={loading}
        >
          Cancel
        </button>

        {showSelector && (
          <div className="rsvp-dropdown absolute mt-1 bg-surface border rounded-lg shadow-lg z-10">
            {STATUS_ORDER.filter((s) => s !== userStatus).map((status) => (
              <button
                key={status}
                className="block w-full px-4 py-2 text-left hover:bg-surface-hover"
                onClick={() => handleRSVP(status)}
                disabled={loading}
              >
                {STATUS_LABELS[status]}
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (isFull) {
    return (
      <div className="rsvp-full flex items-center gap-2">
        <button
          className="btn btn-warning"
          onClick={() => handleRSVP('waitlisted')}
          disabled={loading}
        >
          {loading ? '...' : 'Join waitlist'}
        </button>
      </div>
    )
  }

  return (
    <div className="rsvp-prompt flex items-center gap-2">
      <span className="text-sm text-muted">Are you going?</span>
      {STATUS_ORDER.map((status) => (
        <button
          key={status}
          className={`btn btn-sm ${
            status === 'going' ? 'btn-primary' : 'btn-ghost'
          }`}
          onClick={() => handleRSVP(status)}
          disabled={loading}
        >
          {loading ? '...' : STATUS_LABELS[status]}
        </button>
      ))}
    </div>
  )
}
