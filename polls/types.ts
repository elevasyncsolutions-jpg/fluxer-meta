// ============================================================================
// Polls — TypeScript Type Definitions
// ============================================================================

// ── Enums ──────────────────────────────────────────────────────────────────

export enum PollType {
  Simple = 'simple',
  RankedChoice = 'ranked_choice',
}

export enum PollState {
  Active = 'active',
  Closed = 'closed',
}

export enum LoadingState {
  Idle = 'idle',
  Loading = 'loading',
  Success = 'success',
  Error = 'error',
}

// ── Core Domain Models ─────────────────────────────────────────────────────

export interface Poll {
  id: string;
  guildId: string;
  channelId: string;
  createdBy: string;
  title: string;
  options: PollOption[];
  type: PollType;
  state: PollState;
  allowCustomResponses: boolean;
  isAnonymous: boolean;
  duration: number;          // minutes
  createdAt: string;         // ISO-8601
  expiresAt: string;         // ISO-8601
  maxOptionsPerVoter: number; // for ranked-choice: how many ranks a voter can assign
}

export interface PollOption {
  id: string;
  pollId: string;
  text: string;
  imageUrl: string | null;
  position: number;
}

export interface PollVote {
  id: string;
  pollId: string;
  optionId: string;
  userId: string;
  rank: number | null;       // 1-based; null for simple polls
  createdAt: string;         // ISO-8601
}

export interface PollPermissions {
  canCreate: boolean;
  canVote: boolean;
  canClose: boolean;
  canViewAnonymous: boolean;
  canDelete: boolean;
  canViewAudit: boolean;
}

// ── API Request DTOs ───────────────────────────────────────────────────────

export interface CreatePollRequest {
  guildId: string;
  channelId: string;
  title: string;
  type: PollType;
  options: CreatePollOptionRequest[];
  duration: number;              // minutes
  allowCustomResponses: boolean;
  isAnonymous: boolean;
}

export interface CreatePollOptionRequest {
  text: string;
  image?: File;                  // multipart upload
}

export interface VoteSimpleRequest {
  optionId: string;
}

export interface VoteRankedItem {
  optionId: string;
  rank: number;                  // 1-based
}

export interface VoteRankedRequest {
  votes: VoteRankedItem[];
}

export type VoteRequest = VoteSimpleRequest | VoteRankedRequest;

export interface ClosePollRequest {
  reason?: string;
}

export interface AdminPollQuery {
  includeVoters?: boolean;
  includeAudit?: boolean;
}

// ── API Response DTOs ──────────────────────────────────────────────────────

export interface PollResponse {
  poll: Poll;
}

export interface PollListResponse {
  polls: Poll[];
}

export interface PollOptionResult {
  option: PollOption;
  voteCount: number;
  percentage: number;
  voters: string[];              // empty if anonymous and caller is not admin
}

export interface RankedChoiceRound {
  round: number;
  eliminated: string;            // optionId eliminated this round
  redistribution: Record<string, number>; // optionId → votes received
  voteCounts: Record<string, number>;     // optionId → votes this round
}

export interface PollResultsResponse {
  pollId: string;
  type: PollType;
  state: PollState;
  totalVotes: number;
  results: PollOptionResult[];   // sorted descending by vote count
  rankedRounds?: RankedChoiceRound[]; // only for ranked_choice
  votedUsers?: string[];         // all voters (admin only when anonymous)
}

export interface CreatePollResponse {
  poll: Poll;
  messageUrl?: string;           // link to the message in channel
}

export interface VoteResponse {
  success: boolean;
  updatedVotes: PollVote[];
}

export interface ClosePollResponse {
  poll: Poll;
}

export interface AdminPollResponse {
  poll: Poll;
  voters: PollVote[];            // full voter identities, even if anonymous
  auditLog: AuditEntry[];
}

export interface AuditEntry {
  id: string;
  pollId: string;
  action: string;                // 'vote', 'close', 'admin_view', 'delete'
  performedBy: string;           // user ID of the moderator / system
  timestamp: string;             // ISO-8601
  details: Record<string, unknown>;
}

// ── Error Types ────────────────────────────────────────────────────────────

export interface ApiError {
  code: string;                  // e.g. 'POLL_NOT_FOUND', 'VOTE_CLOSED', 'PERMISSION_DENIED'
  message: string;
  status: number;
}

// ── UI State Types ─────────────────────────────────────────────────────────

export interface PollSelection {
  pollId: string;
  type: PollType;
  /** Simple: single optionId string. Ranked: ordered array of optionIds. */
  selected: string | string[];
}

export type PollErrors = Record<string, string | undefined>;
