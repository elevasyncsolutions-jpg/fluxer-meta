import { makeAutoObservable, runInAction } from 'mobx'
import type {
  CommunityEvent,
  EventWithRSVP,
  EventListViewMode,
  EventCategory,
  EventVisibility,
  EventPermissions,
} from '../types'
import { getEvents, getEventPermissions, loadListViewMode } from '../api'

interface EventFilters {
  category?: EventCategory
  visibility?: EventVisibility
  search?: string
}

class EventStore {
  events: EventWithRSVP[] = []
  selectedEvent: EventWithRSVP | null = null
  total = 0
  loading = false
  error: string | null = null
  viewMode: EventListViewMode = loadListViewMode()
  showForm = false
  editingEvent: CommunityEvent | null = null
  permissions: EventPermissions = {
    can_create: false,
    can_edit: false,
    can_edit_any: false,
    can_delete: false,
    can_manage_rsvps: false,
  }
  filters: EventFilters = {}

  constructor() {
    makeAutoObservable(this)
  }

  get canCreate(): boolean {
    return this.permissions.can_create
  }

  get canEdit(): boolean {
    return this.permissions.can_edit
  }

  get canEditAny(): boolean {
    return this.permissions.can_edit_any
  }

  get canDelete(): boolean {
    return this.permissions.can_delete
  }

  get canManageRSVPs(): boolean {
    return this.permissions.can_manage_rsvps
  }

  async loadEvents(communityId: string): Promise<void> {
    this.loading = true
    this.error = null

    try {
      const result = await getEvents({
        community_id: communityId,
        ...this.filters,
      })
      runInAction(() => {
        this.events = result.events
        this.total = result.total
        this.loading = false
      })
    } catch (err: any) {
      runInAction(() => {
        this.error = err.message
        this.loading = false
      })
    }
  }

  async loadPermissions(communityId: string): Promise<void> {
    try {
      const perms = await getEventPermissions(communityId)
      runInAction(() => {
        this.permissions = perms
      })
    } catch {
      // permissions default to false
    }
  }

  setViewMode(mode: EventListViewMode): void {
    this.viewMode = mode
  }

  setShowForm(show: boolean): void {
    this.showForm = show
    if (!show) this.editingEvent = null
  }

  setEditingEvent(event: CommunityEvent | null): void {
    this.editingEvent = event
    this.showForm = !!event
  }

  setFilter<K extends keyof EventFilters>(
    key: K,
    value: EventFilters[K]
  ): void {
    this.filters[key] = value
  }

  clearFilters(): void {
    this.filters = {}
  }

  selectEvent(event: EventWithRSVP | null): void {
    this.selectedEvent = event
  }

  handleSaved(event: CommunityEvent): void {
    this.showForm = false
    this.editingEvent = null
    const idx = this.events.findIndex((e) => e.id === event.id)
    if (idx >= 0) {
      runInAction(() => {
        this.events[idx] = { ...this.events[idx], ...event }
      })
    }
  }

  handleDeleted(eventId: string): void {
    runInAction(() => {
      this.events = this.events.filter((e) => e.id !== eventId)
      this.total = Math.max(0, this.total - 1)
      if (this.selectedEvent?.id === eventId) {
        this.selectedEvent = null
      }
    })
  }

  reset(): void {
    this.events = []
    this.selectedEvent = null
    this.total = 0
    this.loading = false
    this.error = null
    this.showForm = false
    this.editingEvent = null
    this.filters = {}
  }
}

export const eventStore = new EventStore()
