export type AuditAction =
  | 'event.created'
  | 'event.updated'
  | 'event.deleted'
  | 'event.flagged'
  | 'event.unflagged'
  | 'event.moderator_deleted'
  | 'scan.completed'
  | 'scanner.config_updated'

export type AuditTargetType =
  | 'community_event'
  | 'event_rsvp'
  | 'image_scan'
  | 'scanner_config'

export interface AuditEvent {
  id: string
  action: AuditAction
  actor_id: string
  target_id: string
  target_type: AuditTargetType
  metadata: Record<string, unknown>
  ip_address: string | null
  created_at: string
}

export interface AuditLogEntry {
  action: AuditAction
  actor_id: string
  target_id: string
  target_type: AuditTargetType
  metadata?: Record<string, unknown>
  ip_address?: string
}

export type ScanVerdict = 'safe' | 'unsafe' | 'pending' | 'error'

export interface ScanResult {
  id: string
  image_hash: string
  safe: boolean
  verdict: ScanVerdict
  nsfw_score: number | null
  csam_hit: boolean
  reason: string | null
  scanned_at: string
}

export interface ScannerConfig {
  id: string
  nsfw_threshold: number
  csam_enabled: boolean
  allowed_mime_types: string[]
  max_image_size_bytes: number
  notify_on_flag: boolean
  auto_remove_flagged: boolean
  updated_by: string
  updated_at: string
}

export type EventFlagReason =
  | 'nsfw_content'
  | 'csam'
  | 'spam'
  | 'harassment'
  | 'misinformation'
  | 'other'

export interface FlaggedEvent {
  id: string
  event_id: string
  flagged_by: string
  reason: EventFlagReason
  description: string | null
  scan_id: string | null
  resolved: boolean
  resolved_by: string | null
  resolved_at: string | null
  created_at: string
}

export interface InstanceEventView extends Record<string, unknown> {
  id: string
  community_id: string
  community_name: string
  title: string
  start_date: string
  end_date: string
  category: string
  visibility: string
  created_by: string
  created_at: string
  rsvp_count: number
  flagged: boolean
  flag_reason: EventFlagReason | null
}

export interface CalendarAdminSummary {
  total_events: number
  events_today: number
  events_this_week: number
  flagged_events: number
  pending_scans: number
  recent_scans: ScanResult[]
}

export interface AuditLogQuery {
  action?: AuditAction
  target_type?: AuditTargetType
  actor_id?: string
  target_id?: string
  from_date?: string
  to_date?: string
  page?: number
  per_page?: number
}
