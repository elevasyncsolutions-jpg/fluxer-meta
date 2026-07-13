import type {
  CommunityEvent,
  EventRSVP,
  EventWithRSVP,
  CreateEventPayload,
  UpdateEventPayload,
  EventListParams,
  RSVPPayload,
  EventPermissions,
  EventListViewMode,
} from './types'
import { adminAuditLog } from '../instance-controls/api'
import type { ScanResult } from '../instance-controls/types'

const BASE = '/api/v1/communities'

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new ApiError(res.status, body.error ?? res.statusText)
  }
  return res.json()
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export async function scanEventImage(
  file: File
): Promise<ScanResult> {
  const form = new FormData()
  form.append('image', file)
  const res = await fetch('/api/v1/admin/scanner/scan', {
    method: 'POST',
    body: form,
  })
  if (!res.ok) throw new ApiError(res.status, 'Image scan failed')
  return res.json()
}

export async function getEvents(
  params: EventListParams
): Promise<{ events: EventWithRSVP[]; total: number }> {
  const query = new URLSearchParams(
    Object.entries(params).reduce<Record<string, string>>((acc, [k, v]) => {
      if (v !== undefined && v !== null) acc[k] = String(v)
      return acc
    }, {})
  )
  return request(
    `${BASE}/${params.community_id}/events?${query}`
  )
}

export async function getEvent(
  communityId: string,
  eventId: string
): Promise<EventWithRSVP> {
  return request(`${BASE}/${communityId}/events/${eventId}`)
}

export async function createEvent(
  communityId: string,
  payload: CreateEventPayload
): Promise<CommunityEvent> {
  let cover_image_url: string | null = null

  if (payload.cover_image) {
    const scan = await scanEventImage(payload.cover_image)
    if (!scan.safe) {
      throw new ApiError(422, `Image rejected: ${scan.reason ?? 'unsafe content'}`)
    }
    const uploadRes = await uploadImage(payload.cover_image)
    cover_image_url = uploadRes.url
  }

  const body = { ...payload, cover_image: undefined, cover_image_url }
  const event = await request<CommunityEvent>(
    `${BASE}/${communityId}/events`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  )

  await adminAuditLog({
    action: 'event.created',
    actor_id: '', // filled server-side from session
    target_id: event.id,
    target_type: 'community_event',
    metadata: { community_id: communityId, title: event.title },
  })

  return event
}

export async function updateEvent(
  communityId: string,
  payload: UpdateEventPayload
): Promise<CommunityEvent> {
  let cover_image_url: string | undefined

  if (payload.cover_image instanceof File) {
    const scan = await scanEventImage(payload.cover_image)
    if (!scan.safe) {
      throw new ApiError(422, `Image rejected: ${scan.reason ?? 'unsafe content'}`)
    }
    const uploadRes = await uploadImage(payload.cover_image)
    cover_image_url = uploadRes.url
  }

  const body = {
    ...payload,
    cover_image: undefined,
    cover_image_url: cover_image_url ?? payload.cover_image_url,
  }
  const event = await request<CommunityEvent>(
    `${BASE}/${communityId}/events/${payload.id}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    }
  )

  await adminAuditLog({
    action: 'event.updated',
    actor_id: '',
    target_id: event.id,
    target_type: 'community_event',
    metadata: { community_id: communityId },
  })

  return event
}

export async function deleteEvent(
  communityId: string,
  eventId: string
): Promise<void> {
  await request(`${BASE}/${communityId}/events/${eventId}`, {
    method: 'DELETE',
  })

  await adminAuditLog({
    action: 'event.deleted',
    actor_id: '',
    target_id: eventId,
    target_type: 'community_event',
    metadata: { community_id: communityId },
  })
}

export async function getRSVPs(
  communityId: string,
  eventId: string
): Promise<EventRSVP[]> {
  return request(
    `${BASE}/${communityId}/events/${eventId}/rsvps`
  )
}

export async function setRSVP(
  communityId: string,
  payload: RSVPPayload
): Promise<EventRSVP> {
  return request(
    `${BASE}/${communityId}/events/${payload.event_id}/rsvps`,
    {
      method: 'PUT',
      body: JSON.stringify({ status: payload.status }),
    }
  )
}

export async function removeRSVP(
  communityId: string,
  eventId: string
): Promise<void> {
  await request(`${BASE}/${communityId}/events/${eventId}/rsvps`, {
    method: 'DELETE',
  })
}

export async function getEventPermissions(
  communityId: string
): Promise<EventPermissions> {
  return request(`${BASE}/${communityId}/events/permissions`)
}

export async function saveListViewMode(
  mode: EventListViewMode
): Promise<void> {
  localStorage.setItem('events_view_mode', mode)
}

export function loadListViewMode(): EventListViewMode {
  return (localStorage.getItem('events_view_mode') as EventListViewMode) ?? 'grid'
}

async function uploadImage(
  file: File
): Promise<{ url: string }> {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch('/api/v1/media/upload', {
    method: 'POST',
    body: form,
  })
  if (!res.ok) throw new ApiError(res.status, 'Image upload failed')
  return res.json()
}
