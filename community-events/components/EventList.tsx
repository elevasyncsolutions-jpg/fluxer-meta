import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import type { EventWithRSVP, EventListViewMode, EventCategory, EventVisibility } from '../types'
import { EventCard } from './EventCard'
import { EventListViewToggle } from './EventListViewToggle'
import { eventStore } from '../state/EventStore'

interface EventListProps {
  communityId: string
  events: EventWithRSVP[]
  loading?: boolean
  onEventClick: (event: EventWithRSVP) => void
  onEdit: (event: EventWithRSVP) => void
  onDelete: (eventId: string) => void
}

export const EventList = observer(function EventList({
  communityId,
  events,
  loading = false,
  onEventClick,
  onEdit,
  onDelete,
}: EventListProps) {
  const viewMode = eventStore.viewMode

  const visibleEvents = useMemo(() => {
    const filters = eventStore.filters
    return events.filter((e) => {
      if (filters.category && e.category !== filters.category) return false
      if (filters.visibility && e.visibility !== filters.visibility) return false
      if (filters.search) {
        const q = filters.search.toLowerCase()
        if (
          !e.title.toLowerCase().includes(q) &&
          !e.description.toLowerCase().includes(q)
        )
          return false
      }
      return true
    })
  }, [events, eventStore.filters])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="loading-spinner text-muted" aria-label="Loading events" />
      </div>
    )
  }

  if (visibleEvents.length === 0) {
    return (
      <div className="empty-state py-16 text-center">
        <p className="text-muted text-lg">No events found</p>
        {eventStore.canCreate && (
          <button
            className="btn btn-primary mt-4"
            onClick={() => eventStore.setShowForm(true)}
          >
            Create the first event
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="event-list-container">
      <div className="event-list-toolbar flex items-center justify-between mb-4">
        <div className="event-filters flex gap-2">
          <CategoryFilter
            value={eventStore.filters.category}
            onChange={(cat) => eventStore.setFilter('category', cat)}
          />
          <VisibilityFilter
            value={eventStore.filters.visibility}
            onChange={(vis) => eventStore.setFilter('visibility', vis)}
          />
          <SearchInput
            value={eventStore.filters.search ?? ''}
            onChange={(q) => eventStore.setFilter('search', q || undefined)}
          />
        </div>
        <EventListViewToggle
          mode={viewMode}
          onChange={(m) => eventStore.setViewMode(m)}
        />
      </div>

      <div
        className={
          viewMode === 'grid'
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
            : 'flex flex-col gap-3'
        }
      >
        {visibleEvents.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            viewMode={viewMode}
            onClick={() => onEventClick(event)}
            onEdit={
              eventStore.canEdit || eventStore.canEditAny
                ? () => onEdit(event)
                : undefined
            }
            onDelete={eventStore.canDelete ? () => onDelete(event.id) : undefined}
          />
        ))}
      </div>
    </div>
  )
})

function CategoryFilter({
  value,
  onChange,
}: {
  value: EventCategory | undefined
  onChange: (v: EventCategory | undefined) => void
}) {
  return (
    <select
      className="select select-sm"
      value={value ?? ''}
      onChange={(e) => onChange((e.target.value || undefined) as EventCategory | undefined)}
      aria-label="Filter by category"
    >
      <option value="">All categories</option>
      <option value="meetup">Meetup</option>
      <option value="social">Social</option>
      <option value="workshop">Workshop</option>
      <option value="conference">Conference</option>
      <option value="game">Game</option>
      <option value="stream">Stream</option>
      <option value="fundraiser">Fundraiser</option>
      <option value="other">Other</option>
    </select>
  )
}

function VisibilityFilter({
  value,
  onChange,
}: {
  value: EventVisibility | undefined
  onChange: (v: EventVisibility | undefined) => void
}) {
  return (
    <select
      className="select select-sm"
      value={value ?? ''}
      onChange={(e) => onChange((e.target.value || undefined) as EventVisibility | undefined)}
      aria-label="Filter by visibility"
    >
      <option value="">All visibility</option>
      <option value="public">Public</option>
      <option value="members_only">Members only</option>
      <option value="invite_only">Invite only</option>
    </select>
  )
}

function SearchInput({
  value,
  onChange,
}: {
  value: string
  onChange: (v: string) => void
}) {
  return (
    <input
      className="input input-sm"
      type="search"
      placeholder="Search events..."
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Search events"
    />
  )
}
