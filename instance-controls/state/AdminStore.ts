import { makeAutoObservable, runInAction } from 'mobx'
import type {
  InstanceEventView,
  FlaggedEvent,
  AuditEvent,
  ScannerConfig,
  ScanResult,
} from '../types'
import {
  getAllEvents,
  getFlaggedEvents,
  getAuditLog,
  getScannerConfig,
  getRecentScans,
  getCalendarSummary,
} from '../api'
import type { CalendarAdminSummary } from '../types'

class AdminStore {
  events: InstanceEventView[] = []
  flaggedEvents: FlaggedEvent[] = []
  auditEntries: AuditEvent[] = []
  scannerConfig: ScannerConfig | null = null
  recentScans: ScanResult[] = []
  calendarSummary: CalendarAdminSummary | null = null
  loading = false
  error: string | null = null
  selectedEvent: InstanceEventView | null = null
  activeSection: 'calendar' | 'events' | 'scanner' | 'audit' = 'calendar'

  constructor() {
    makeAutoObservable(this)
  }

  setActiveSection(section: AdminStore['activeSection']): void {
    this.activeSection = section
  }

  async loadEvents(page = 1): Promise<void> {
    this.loading = true
    try {
      const result = await getAllEvents(page)
      runInAction(() => {
        this.events = result.events
        this.loading = false
      })
    } catch (err: any) {
      runInAction(() => {
        this.error = err.message
        this.loading = false
      })
    }
  }

  async loadFlaggedEvents(): Promise<void> {
    try {
      const flagged = await getFlaggedEvents()
      runInAction(() => {
        this.flaggedEvents = flagged
      })
    } catch {
      // ignore
    }
  }

  async loadAuditLog(page = 1): Promise<void> {
    this.loading = true
    try {
      const result = await getAuditLog({ page, per_page: 25 })
      runInAction(() => {
        this.auditEntries = result.entries
        this.loading = false
      })
    } catch (err: any) {
      runInAction(() => {
        this.error = err.message
        this.loading = false
      })
    }
  }

  async loadScannerConfig(): Promise<void> {
    try {
      const cfg = await getScannerConfig()
      runInAction(() => {
        this.scannerConfig = cfg
      })
    } catch {
      // ignore
    }
  }

  async loadRecentScans(): Promise<void> {
    try {
      const scans = await getRecentScans()
      runInAction(() => {
        this.recentScans = scans
      })
    } catch {
      // ignore
    }
  }

  async loadCalendarSummary(): Promise<void> {
    try {
      const summary = await getCalendarSummary()
      runInAction(() => {
        this.calendarSummary = summary
      })
    } catch {
      // ignore
    }
  }

  selectEvent(event: InstanceEventView | null): void {
    this.selectedEvent = event
  }

  removeEvent(eventId: string): void {
    this.events = this.events.filter((e) => e.id !== eventId)
    this.flaggedEvents = this.flaggedEvents.filter(
      (fe) => fe.event_id !== eventId
    )
    if (this.selectedEvent?.id === eventId) {
      this.selectedEvent = null
    }
  }

  reset(): void {
    this.events = []
    this.flaggedEvents = []
    this.auditEntries = []
    this.scannerConfig = null
    this.recentScans = []
    this.calendarSummary = null
    this.loading = false
    this.error = null
    this.selectedEvent = null
  }
}

export const adminStore = new AdminStore()
