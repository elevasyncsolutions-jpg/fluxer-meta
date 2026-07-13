import { observer } from 'mobx-react-lite'
import { useState, useCallback } from 'react'
import type { InstanceEventView, FlaggedEvent, EventFlagReason } from '../types'
import { getAllEvents, getFlaggedEvents, adminDeleteEvent, flagEvent, unflagEvent } from '../api'
import { adminStore } from '../state/AdminStore'

const FLAG_REASONS: { value: EventFlagReason; label: string }[] = [
  { value: 'nsfw_content', label: 'NSFW Content' },
  { value: 'csam', label: 'CSAM' },
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'other', label: 'Other' },
]

export const EventModeration = observer(function EventModeration() {
  const [events, setEvents] = useState<InstanceEventView[]>([])
  const [flaggedEvents, setFlaggedEvents] = useState<FlaggedEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'all' | 'flagged'>('all')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [flagModal, setFlagModal] = useState<{
    eventId: string
    reason: EventFlagReason
    description: string
  } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const loadEvents = useCallback(async (p: number) => {
    setLoading(true)
    try {
      const result = await getAllEvents(p)
      setEvents(result.events)
      setTotal(result.total)
    } catch {
      // handled by store
    } finally {
      setLoading(false)
    }
  }, [])

  const loadFlagged = useCallback(async () => {
    setLoading(true)
    try {
      const flagged = await getFlaggedEvents()
      setFlaggedEvents(flagged)
    } catch {
      // handled by store
    } finally {
      setLoading(false)
    }
  }, [])

  const handleTabChange = (tab: 'all' | 'flagged') => {
    setActiveTab(tab)
    setPage(1)
    if (tab === 'all') loadEvents(1)
    else loadFlagged()
  }

  const handleDelete = async (eventId: string) => {
    try {
      await adminDeleteEvent(eventId, 'Admin moderation')
      adminStore.removeEvent(eventId)
      setEvents((prev) => prev.filter((e) => e.id !== eventId))
      setTotal((prev) => prev - 1)
    } catch {
      // handled by store
    }
    setConfirmDelete(null)
  }

  const handleFlag = async () => {
    if (!flagModal) return
    try {
      await flagEvent(flagModal.eventId, flagModal.reason, flagModal.description)
      setEvents((prev) =>
        prev.map((e) =>
          e.id === flagModal.eventId
            ? { ...e, flagged: true, flag_reason: flagModal.reason }
            : e
        )
      )
    } catch {
      // handled by store
    }
    setFlagModal(null)
  }

  const handleUnflag = async (flagId: string, eventId: string) => {
    try {
      await unflagEvent(flagId)
      setEvents((prev) =>
        prev.map((e) =>
          e.id === eventId ? { ...e, flagged: false, flag_reason: null } : e
        )
      )
    } catch {
      // handled by store
    }
  }

  return (
    <div className="event-moderation p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold">Event Moderation</h2>
        <div className="tabs flex gap-1 bg-surface-secondary rounded-lg p-1">
          <button
            className={`tab-btn px-3 py-1.5 rounded-md text-sm ${
              activeTab === 'all' ? 'bg-surface font-medium shadow-sm' : ''
            }`}
            onClick={() => handleTabChange('all')}
          >
            All Events
          </button>
          <button
            className={`tab-btn px-3 py-1.5 rounded-md text-sm ${
              activeTab === 'flagged' ? 'bg-surface font-medium shadow-sm' : ''
            }`}
            onClick={() => handleTabChange('flagged')}
          >
            Flagged ({flaggedEvents.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-8">
          <span className="loading-spinner text-muted" />
        </div>
      ) : activeTab === 'all' ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="py-2 px-3">Title</th>
                  <th className="py-2 px-3">Community</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">RSVPs</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id} className="border-b hover:bg-surface-hover">
                    <td className="py-2 px-3 font-medium truncate max-w-xs">
                      {ev.title}
                    </td>
                    <td className="py-2 px-3 text-muted">{ev.community_name}</td>
                    <td className="py-2 px-3 text-muted">
                      {new Date(ev.start_date).toLocaleDateString()}
                    </td>
                    <td className="py-2 px-3">{ev.rsvp_count}</td>
                    <td className="py-2 px-3">
                      {ev.flagged ? (
                        <span className="badge badge-warning text-xs">
                          Flagged: {ev.flag_reason}
                        </span>
                      ) : (
                        <span className="badge badge-success text-xs">OK</span>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex gap-1">
                        <button
                          className="btn btn-ghost btn-xs text-warning"
                          onClick={() =>
                            setFlagModal({
                              eventId: ev.id,
                              reason: 'spam',
                              description: '',
                            })
                          }
                        >
                          Flag
                        </button>
                        <button
                          className="btn btn-ghost btn-xs text-error"
                          onClick={() => setConfirmDelete(ev.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-muted">
              Page {page} of {Math.ceil(total / 20)}
            </span>
            <div className="flex gap-2">
              <button
                className="btn btn-ghost btn-sm"
                disabled={page <= 1}
                onClick={() => {
                  setPage((p) => p - 1)
                  loadEvents(page - 1)
                }}
              >
                Previous
              </button>
              <button
                className="btn btn-ghost btn-sm"
                disabled={page >= Math.ceil(total / 20)}
                onClick={() => {
                  setPage((p) => p + 1)
                  loadEvents(page + 1)
                }}
              >
                Next
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {flaggedEvents.length === 0 ? (
            <p className="text-muted text-center py-8">No flagged events</p>
          ) : (
            flaggedEvents.map((fe) => (
              <div
                key={fe.id}
                className="border rounded-lg p-4 flex items-start justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="badge badge-warning">{fe.reason}</span>
                    {fe.resolved && (
                      <span className="badge badge-success text-xs">Resolved</span>
                    )}
                  </div>
                  <p className="font-medium mt-1">Event: {fe.event_id}</p>
                  {fe.description && (
                    <p className="text-sm text-muted mt-1">{fe.description}</p>
                  )}
                  <p className="text-xs text-muted mt-1">
                    Flagged {new Date(fe.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-1">
                  {!fe.resolved && (
                    <button
                      className="btn btn-ghost btn-xs btn-success"
                      onClick={() => handleUnflag(fe.id, fe.event_id)}
                    >
                      Resolve
                    </button>
                  )}
                  <button
                    className="btn btn-ghost btn-xs text-error"
                    onClick={() => setConfirmDelete(fe.event_id)}
                  >
                    Delete event
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Flag Modal */}
      {flagModal && (
        <div className="modal-overlay fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="modal bg-surface rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">Flag Event</h3>
            <div className="space-y-3">
              <div className="form-group">
                <label className="label">Reason</label>
                <select
                  className="select w-full"
                  value={flagModal.reason}
                  onChange={(e) =>
                    setFlagModal({
                      ...flagModal,
                      reason: e.target.value as EventFlagReason,
                    })
                  }
                >
                  {FLAG_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="label">Description (optional)</label>
                <textarea
                  className="textarea w-full"
                  rows={3}
                  value={flagModal.description}
                  onChange={(e) =>
                    setFlagModal({ ...flagModal, description: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button
                className="btn btn-ghost"
                onClick={() => setFlagModal(null)}
              >
                Cancel
              </button>
              <button className="btn btn-warning" onClick={handleFlag}>
                Flag Event
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="modal-overlay fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="modal bg-surface rounded-lg p-6 w-full max-w-sm">
            <h3 className="text-lg font-bold mb-2">Confirm Delete</h3>
            <p className="text-muted text-sm mb-4">
              Are you sure you want to delete this event? This action cannot be
              undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                className="btn btn-ghost"
                onClick={() => setConfirmDelete(null)}
              >
                Cancel
              </button>
              <button
                className="btn btn-error"
                onClick={() => handleDelete(confirmDelete)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
})
