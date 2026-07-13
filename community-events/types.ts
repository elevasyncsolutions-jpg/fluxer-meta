export type EventVisibility = 'public' | 'members_only' | 'invite_only'

export type EventCategory =
  | 'meetup'
  | 'social'
  | 'workshop'
  | 'conference'
  | 'game'
  | 'stream'
  | 'fundraiser'
  | 'other'

export type RSVPStatus = 'going' | 'maybe' | 'declined' | 'waitlisted'

export type EventListViewMode = 'list' | 'grid'

export interface CommunityEvent {
  id: string
  community_id: string
  title: string
  description: string
  start_date: string // ISO 8601
  end_date: string // ISO 8601
  timezone: string
  location: string | null
  cover_image_url: string | null
  category: EventCategory
  visibility: EventVisibility
  max_attendees: number | null
  created_by: string // identity id
  created_at: string
  updated_at: string
}

export interface EventRSVP {
  id: string
  event_id: string
  identity_id: string
  status: RSVPStatus
  responded_at: string
  updated_at: string
}

export interface EventWithRSVP extends CommunityEvent {
  rsvp_count: number
  user_rsvp_status: RSVPStatus | null
  is_full: boolean
}

export interface CreateEventPayload {
  title: string
  description: string
  start_date: string
  end_date: string
  timezone?: string
  location?: string | null
  cover_image?: File | null
  category?: EventCategory
  visibility?: EventVisibility
  max_attendees?: number | null
}

export interface UpdateEventPayload extends Partial<CreateEventPayload> {
  id: string
}

export interface EventListParams {
  community_id: string
  visibility?: EventVisibility
  category?: EventCategory
  upcoming?: boolean
  past?: boolean
  search?: string
  page?: number
  per_page?: number
}

export interface RSVPPayload {
  event_id: string
  status: RSVPStatus
}

export interface EventPermissions {
  can_create: boolean
  can_edit: boolean
  can_edit_any: boolean
  can_delete: boolean
  can_manage_rsvps: boolean
}
