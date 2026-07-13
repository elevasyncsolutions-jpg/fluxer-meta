// ============================================================================
// Polls — API Layer
// ============================================================================

import type {
  CreatePollRequest,
  CreatePollResponse,
  VoteRequest,
  VoteResponse,
  PollResultsResponse,
  ClosePollResponse,
  AdminPollResponse,
  AuditEntry,
  PollResponse,
  ApiError,
} from './types';

const BASE_URL = '/api';

// ── Helpers ────────────────────────────────────────────────────────────────

class PollsApiError extends Error {
  public code: string;
  public status: number;

  constructor(err: ApiError) {
    super(err.message);
    this.name = 'PollsApiError';
    this.code = err.code;
    this.status = err.status;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new PollsApiError({
      code: body.code ?? 'UNKNOWN_ERROR',
      message: body.message ?? res.statusText,
      status: res.status,
    });
  }
  return res.json();
}

function buildUrl(path: string, params?: Record<string, string>): string {
  const url = new URL(`${BASE_URL}${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  }
  return url.toString();
}

// ── API Methods ────────────────────────────────────────────────────────────

export async function createPoll(data: CreatePollRequest): Promise<CreatePollResponse> {
  const formData = new FormData();

  formData.set('guildId', data.guildId);
  formData.set('channelId', data.channelId);
  formData.set('title', data.title);
  formData.set('type', data.type);
  formData.set('duration', String(data.duration));
  formData.set('allowCustomResponses', String(data.allowCustomResponses));
  formData.set('isAnonymous', String(data.isAnonymous));

  data.options.forEach((opt, idx) => {
    formData.set(`options[${idx}][text]`, opt.text);
    if (opt.image) {
      formData.set(`options[${idx}][image]`, opt.image);
    }
  });

  const res = await fetch(buildUrl('/polls'), {
    method: 'POST',
    body: formData,
  });

  return handleResponse<CreatePollResponse>(res);
}

export async function vote(pollId: string, data: VoteRequest): Promise<VoteResponse> {
  const res = await fetch(buildUrl(`/polls/${encodeURIComponent(pollId)}/vote`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  return handleResponse<VoteResponse>(res);
}

export async function fetchResults(pollId: string): Promise<PollResultsResponse> {
  const res = await fetch(buildUrl(`/polls/${encodeURIComponent(pollId)}/results`));

  return handleResponse<PollResultsResponse>(res);
}

export async function closePoll(pollId: string): Promise<ClosePollResponse> {
  const res = await fetch(buildUrl(`/polls/${encodeURIComponent(pollId)}/close`), {
    method: 'POST',
  });

  return handleResponse<ClosePollResponse>(res);
}

export async function getPoll(pollId: string): Promise<PollResponse> {
  const res = await fetch(buildUrl(`/polls/${encodeURIComponent(pollId)}`));

  return handleResponse<PollResponse>(res);
}

export async function deletePoll(pollId: string): Promise<void> {
  const res = await fetch(buildUrl(`/polls/${encodeURIComponent(pollId)}`), {
    method: 'DELETE',
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new PollsApiError({
      code: body.code ?? 'UNKNOWN_ERROR',
      message: body.message ?? res.statusText,
      status: res.status,
    });
  }
}

// ── Admin Endpoints ────────────────────────────────────────────────────────

export async function adminGetPoll(pollId: string): Promise<AdminPollResponse> {
  const res = await fetch(buildUrl(`/admin/polls/${encodeURIComponent(pollId)}`));

  return handleResponse<AdminPollResponse>(res);
}

export async function adminGetAuditLog(pollId: string): Promise<AuditEntry[]> {
  const res = await fetch(
    buildUrl(`/admin/polls/${encodeURIComponent(pollId)}/audit`),
  );

  return handleResponse<AuditEntry[]>(res);
}

export async function adminDeletePoll(pollId: string): Promise<void> {
  const res = await fetch(buildUrl(`/admin/polls/${encodeURIComponent(pollId)}`), {
    method: 'DELETE',
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new PollsApiError({
      code: body.code ?? 'UNKNOWN_ERROR',
      message: body.message ?? res.statusText,
      status: res.status,
    });
  }
}

export { PollsApiError };
