import { useState, useEffect } from 'react'
import type { EventRSVP, RSVPStatus } from '../types'
import { getRSVPs } from '../api'

interface RSVPListProps {
  communityId: string
  eventId: string
}

export function RSVPList({ communityId, eventId }: RSVPListProps) {
  const [rsvps, setRsvps] = useState<EventRSVP[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<RSVPStatus>('going')

  useEffect(() => {
    setLoading(true)
    getRSVPs(communityId, eventId)
      .then(setRsvps)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [communityId, eventId])

  const counts = {
    going: rsvps.filter((r) => r.status === 'going').length,
    maybe: rsvps.filter((r) => r.status === 'maybe').length,
    declined: rsvps.filter((r) => r.status === 'declined').length,
    waitlisted: rsvps.filter((r) => r.status === 'waitlisted').length,
  }

  const filtered = rsvps.filter((r) => r.status === activeTab)

  return (
    <div className="rsvp-list border rounded-lg p-4 mt-2">
      <div className="flex gap-2 mb-3 border-b pb-2">
        {(Object.entries(counts) as [RSVPStatus, number][]).map(
          ([status, count]) => (
            <button
              key={status}
              className={`btn btn-sm ${
                activeTab === status ? 'btn-primary' : 'btn-ghost'
              }`}
              onClick={() => setActiveTab(status)}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)} ({count})
            </button>
          )
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-4">
          <span className="loading-spinner text-muted" />
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-muted text-sm py-4 text-center">
          No {activeTab} responses yet
        </p>
      ) : (
        <ul className="space-y-2">
          {filtered.map((rsvp) => (
            <li
              key={rsvp.id}
              className="flex items-center justify-between text-sm"
            >
              <span className="font-medium">{rsvp.identity_id}</span>
              <span className="text-muted text-xs">
                {new Date(rsvp.responded_at).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
