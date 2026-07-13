import type { EventWithRSVP, EventListViewMode } from '../types'

interface EventCardProps {
  event: EventWithRSVP
  viewMode: EventListViewMode
  onClick: () => void
  onEdit?: () => void
  onDelete?: () => void
}

export function EventCard({
  event,
  viewMode,
  onClick,
  onEdit,
  onDelete,
}: EventCardProps) {
  const statusBadge = event.is_full ? (
    <span className="badge badge-warning">Full</span>
  ) : event.rsvp_count > 0 ? (
    <span className="badge badge-info">{event.rsvp_count} going</span>
  ) : null

  const visibilityIcon = {
    public: '🌍',
    members_only: '🔒',
    invite_only: '📨',
  }[event.visibility]

  if (viewMode === 'list') {
    return (
      <div
        className="event-card-list flex items-center gap-4 rounded-lg border p-3 hover:bg-surface-hover cursor-pointer transition-colors"
        onClick={onClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onClick()}
      >
        {event.cover_image_url && (
          <img
            className="h-16 w-24 rounded object-cover flex-shrink-0"
            src={event.cover_image_url}
            alt=""
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold truncate">{event.title}</h3>
            {statusBadge}
          </div>
          <div className="text-sm text-muted flex items-center gap-3 mt-1">
            <span>{formatDateRange(event.start_date, event.end_date)}</span>
            {event.location && <span>📍 {event.location}</span>}
            <span className="text-xs">{visibilityIcon} {event.visibility}</span>
          </div>
        </div>
        <div className="flex gap-1 flex-shrink-0">
          {onEdit && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={(e) => { e.stopPropagation(); onEdit() }}
              aria-label="Edit event"
            >
              Edit
            </button>
          )}
          {onDelete && (
            <button
              className="btn btn-ghost btn-sm text-error"
              onClick={(e) => { e.stopPropagation(); onDelete() }}
              aria-label="Delete event"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className="event-card-grid rounded-lg border overflow-hidden hover:shadow-md cursor-pointer transition-shadow"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      {event.cover_image_url ? (
        <img
          className="h-36 w-full object-cover"
          src={event.cover_image_url}
          alt=""
        />
      ) : (
        <div className="h-36 w-full bg-surface-secondary flex items-center justify-center text-muted">
          No cover
        </div>
      )}
      <div className="p-3">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium uppercase text-muted">
            {event.category}
          </span>
          <span className="text-xs">{visibilityIcon}</span>
          {statusBadge}
        </div>
        <h3 className="font-semibold line-clamp-2">{event.title}</h3>
        <div className="text-sm text-muted mt-1">
          <div>{formatDateRange(event.start_date, event.end_date)}</div>
          {event.location && <div>📍 {event.location}</div>}
        </div>
        {(onEdit || onDelete) && (
          <div className="flex gap-1 mt-2 pt-2 border-t">
            {onEdit && (
              <button
                className="btn btn-ghost btn-xs flex-1"
                onClick={(e) => { e.stopPropagation(); onEdit() }}
              >
                Edit
              </button>
            )}
            {onDelete && (
              <button
                className="btn btn-ghost btn-xs flex-1 text-error"
                onClick={(e) => { e.stopPropagation(); onDelete() }}
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function formatDateRange(start: string, end: string): string {
  const s = new Date(start)
  const e = new Date(end)
  const dateOpts: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: s.getFullYear() !== e.getFullYear() ? 'numeric' : undefined,
  }
  const timeOpts: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: '2-digit',
  }

  if (s.toDateString() === e.toDateString()) {
    return `${s.toLocaleDateString('en-US', dateOpts)} · ${s.toLocaleTimeString('en-US', timeOpts)} – ${e.toLocaleTimeString('en-US', timeOpts)}`
  }

  return `${s.toLocaleDateString('en-US', dateOpts)} – ${e.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`
}
