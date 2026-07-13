export type ThreadState = "active" | "archived" | "expired";

export type ThreadExpiryUnit = "hours" | "days" | "weeks";

export interface ThreadExpiryConfig {
  value: number;
  unit: ThreadExpiryUnit;
}

export interface ThreadParent {
  channelId: string;
  channelName: string;
}

export interface ThreadMessage {
  id: string;
  authorId: string;
  content: string;
  createdAt: number;
  editedAt?: number;
}

export interface Thread {
  id: string;
  parentChannelId: string;
  parentMessageId?: string;
  parentMessagePreview?: string;
  name: string;
  createdBy: string;
  state: ThreadState;
  createdAt: number;
  updatedAt: number;
  expiryConfig: ThreadExpiryConfig;
  expiresAt: number;
  archivedAt?: number;
  memberIds: string[];
  messageCount: number;
  lastActivityAt: number;
}

export interface ThreadPermissions {
  canCreate: boolean;
  canJoin: boolean;
  canArchive: boolean;
  canDelete: boolean;
  canManageMembers: boolean;
}

export interface CreateThreadRequest {
  name: string;
  parentChannelId: string;
  parentMessageId?: string;
  parentMessagePreview?: string;
  expiryConfig: ThreadExpiryConfig;
}

export interface ThreadMember {
  userId: string;
  joinedAt: number;
  lastReadAt: number;
}

export interface ThreadStore {
  getThread(id: string): Thread | undefined;
  listThreads(channelId: string): Thread[];
  saveThread(thread: Thread): void;
  deleteThread(id: string): void;
}

export interface ThreadManagerOptions {
  now?: () => number;
  store?: ThreadStore;
  defaultExpiry?: ThreadExpiryConfig;
}

export interface ThreadPermissionsChecker {
  (userId: string, thread: Thread): ThreadPermissions;
}

export interface ThreadNotification {
  type: "created" | "joined" | "left" | "archived" | "expired" | "new_message";
  threadId: string;
  userId: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}
