import type {
  AuditEvent,
  AuditLogEntry,
  AuditLogQuery,
  ScanResult,
  ScannerConfig,
  FlaggedEvent,
  EventFlagReason,
  InstanceEventView,
  CalendarAdminSummary,
} from './types'

const ADMIN_BASE = '/api/v1/admin'

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new AdminApiError(res.status, body.error ?? res.statusText)
  }
  return res.json()
}

export class AdminApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
    this.name = 'AdminApiError'
  }
}

// ─── Scanner ────────────────────────────────────────────────────

export async function scanImage(
  file: File
): Promise<ScanResult> {
  const form = new FormData()
  form.append('image', file)
  return request(`${ADMIN_BASE}/scanner/scan`, {
    method: 'POST',
    body: form,
  })
}

export async function getScannerConfig(): Promise<ScannerConfig> {
  return request(`${ADMIN_BASE}/scanner/config`)
}

export async function updateScannerConfig(
  config: Partial<ScannerConfig>
): Promise<ScannerConfig> {
  const updated = await request<ScannerConfig>(
    `${ADMIN_BASE}/scanner/config`,
    {
      method: 'PUT',
      body: JSON.stringify(config),
    }
  )

  await adminAuditLog({
    action: 'scanner.config_updated',
    actor_id: '',
    target_id: updated.id,
    target_type: 'scanner_config',
    metadata: { changes: config },
  })

  return updated
}

export async function getRecentScans(
  limit = 50
): Promise<ScanResult[]> {
  return request(`${ADMIN_BASE}/scanner/scans?limit=${limit}`)
}

// ─── Audit Log ──────────────────────────────────────────────────

export async function adminAuditLog(
  entry: AuditLogEntry
): Promise<AuditEvent> {
  return request(`${ADMIN_BASE}/audit-log`, {
    method: 'POST',
    body: JSON.stringify(entry),
  })
}

export async function getAuditLog(
  query: AuditLogQuery
): Promise<{ entries: AuditEvent[]; total: number }> {
  const params = new URLSearchParams(
    Object.entries(query).reduce<Record<string, string>>((acc, [k, v]) => {
      if (v !== undefined && v !== null) acc[k] = String(v)
      return acc
    }, {})
  )
  return request(`${ADMIN_BASE}/audit-log?${params}`)
}

// ─── Event Moderation ───────────────────────────────────────────

export async function getAllEvents(
  page = 1,
  perPage = 20
): Promise<{ events: InstanceEventView[]; total: number }> {
  return request(
    `${ADMIN_BASE}/events?page=${page}&per_page=${perPage}`
  )
}

export async function getFlaggedEvents(): Promise<FlaggedEvent[]> {
  return request(`${ADMIN_BASE}/events/flagged`)
}

export async function adminDeleteEvent(
  eventId: string,
  reason?: string
): Promise<void> {
  await request(`${ADMIN_BASE}/events/${eventId}`, {
    method: 'DELETE',
    body: JSON.stringify({ reason }),
  })

  await adminAuditLog({
    action: 'event.moderator_deleted',
    actor_id: '',
    target_id: eventId,
    target_type: 'community_event',
    metadata: { reason },
  })
}

export async function flagEvent(
  eventId: string,
  reason: EventFlagReason,
  description?: string
): Promise<FlaggedEvent> {
  const flag = await request<FlaggedEvent>(
    `${ADMIN_BASE}/events/${eventId}/flag`,
    {
      method: 'POST',
      body: JSON.stringify({ reason, description }),
    }
  )

  await adminAuditLog({
    action: 'event.flagged',
    actor_id: '',
    target_id: eventId,
    target_type: 'community_event',
    metadata: { reason, flag_id: flag.id },
  })

  return flag
}

export async function unflagEvent(
  flagId: string
): Promise<void> {
  await request(`${ADMIN_BASE}/events/flags/${flagId}`, {
    method: 'DELETE',
  })
}

export async function getCalendarSummary(): Promise<CalendarAdminSummary> {
  return request(`${ADMIN_BASE}/calendar/summary`)
}

export async function getEventsByDate(
  date: string
): Promise<InstanceEventView[]> {
  return request(`${ADMIN_BASE}/calendar?date=${date}`)
}
