import type {
  CreateThreadRequest,
  Thread,
  ThreadManagerOptions,
  ThreadMember,
  ThreadNotification,
  ThreadPermissions,
  ThreadPermissionsChecker,
  ThreadStore,
} from "./types.js";
import { computeExpiresAt, isExpired, validateExpiryConfig } from "./expiry.js";
import { defaultPermissions } from "./permissions.js";

const DEFAULT_EXPIRY = { value: 7, unit: "days" as const };

function generateId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `thr_${ts}${rand}`;
}

class InMemoryThreadStore implements ThreadStore {
  private threads = new Map<string, Thread>();

  getThread(id: string): Thread | undefined {
    return this.threads.get(id);
  }

  listThreads(channelId: string): Thread[] {
    return [...this.threads.values()]
      .filter((t) => t.parentChannelId === channelId)
      .sort((a, b) => b.lastActivityAt - a.lastActivityAt);
  }

  saveThread(thread: Thread): void {
    this.threads.set(thread.id, { ...thread });
  }

  deleteThread(id: string): void {
    this.threads.delete(id);
  }
}

export function cloneThread(thread: Thread): Thread {
  return { ...thread, memberIds: [...thread.memberIds] };
}

export class ThreadManager {
  private readonly now: () => number;
  private readonly store: ThreadStore;
  private readonly defaultExpiry: ThreadManagerOptions["defaultExpiry"];
  private readonly permissionChecker: ThreadPermissionsChecker;
  private listeners = new Map<string, Set<(n: ThreadNotification) => void>>();

  public constructor(options: ThreadManagerOptions = {}) {
    this.now = options.now ?? Date.now;
    this.store = options.store ?? new InMemoryThreadStore();
    this.defaultExpiry = options.defaultExpiry ?? DEFAULT_EXPIRY;
    this.permissionChecker = defaultPermissions;
  }

  public createThread(
    userId: string,
    request: CreateThreadRequest,
  ): { thread: Thread; error?: string } {
    const expiryConfig = request.expiryConfig ?? this.defaultExpiry!;
    const validationError = validateExpiryConfig(expiryConfig);
    if (validationError) return { thread: null as unknown as Thread, error: validationError };

    const now = this.now();
    const thread: Thread = {
      id: generateId(),
      parentChannelId: request.parentChannelId,
      parentMessageId: request.parentMessageId,
      parentMessagePreview: request.parentMessagePreview,
      name: request.name.trim(),
      createdBy: userId,
      state: "active",
      createdAt: now,
      updatedAt: now,
      expiryConfig,
      expiresAt: computeExpiresAt(expiryConfig, now),
      memberIds: [userId],
      messageCount: 0,
      lastActivityAt: now,
    };

    this.store.saveThread(thread);
    this.emit({
      type: "created",
      threadId: thread.id,
      userId,
      timestamp: now,
      metadata: { name: thread.name },
    });

    return { thread };
  }

  public getThread(id: string): Thread | undefined {
    const thread = this.store.getThread(id);
    if (!thread) return undefined;
    const now = this.now();
    if (isExpired(thread, now)) {
      const updated = { ...thread, state: "expired" as const, archivedAt: now, updatedAt: now };
      this.store.saveThread(updated);
      this.emit({ type: "expired", threadId: id, userId: "", timestamp: now });
      return updated;
    }
    return thread;
  }

  public joinThread(threadId: string, userId: string): { thread?: Thread; error?: string } {
    const thread = this.store.getThread(threadId);
    if (!thread) return { error: "Thread not found" };
    if (thread.state !== "active") return { error: "Thread is not active" };
    if (thread.memberIds.includes(userId)) return { error: "Already a member" };

    const now = this.now();
    const updated = cloneThread(thread);
    updated.memberIds.push(userId);
    updated.lastActivityAt = now;
    updated.updatedAt = now;
    this.store.saveThread(updated);

    this.emit({ type: "joined", threadId, userId, timestamp: now });
    return { thread: updated };
  }

  public leaveThread(threadId: string, userId: string): { error?: string } {
    const thread = this.store.getThread(threadId);
    if (!thread) return { error: "Thread not found" };
    if (!thread.memberIds.includes(userId)) return { error: "Not a member" };

    const now = this.now();
    const updated = cloneThread(thread);
    updated.memberIds = updated.memberIds.filter((id) => id !== userId);
    updated.lastActivityAt = now;
    updated.updatedAt = now;
    this.store.saveThread(updated);

    this.emit({ type: "left", threadId, userId, timestamp: now });
    return {};
  }

  public archiveThread(threadId: string, userId: string): { thread?: Thread; error?: string } {
    const thread = this.store.getThread(threadId);
    if (!thread) return { error: "Thread not found" };
    if (thread.state !== "active") return { error: "Thread is not active" };

    const perms = this.permissionChecker(userId, thread);
    if (!perms.canArchive) return { error: "Insufficient permissions" };

    const now = this.now();
    const updated = cloneThread(thread);
    updated.state = "archived";
    updated.archivedAt = now;
    updated.updatedAt = now;
    this.store.saveThread(updated);

    this.emit({ type: "archived", threadId, userId, timestamp: now });
    return { thread: updated };
  }

  public listThreads(channelId: string): Thread[] {
    const now = this.now();
    const threads = this.store.listThreads(channelId);

    // Auto-expire stale threads on list
    const expired: Thread[] = [];
    const active: Thread[] = [];
    for (const t of threads) {
      if (isExpired(t, now)) {
        const updated = { ...t, state: "expired" as const, archivedAt: now, updatedAt: now };
        this.store.saveThread(updated);
        expired.push(updated);
        this.emit({ type: "expired", threadId: t.id, userId: "", timestamp: now });
      } else {
        active.push(t);
      }
    }

    return active;
  }

  public addMessage(threadId: string, userId: string): { error?: string } {
    const thread = this.store.getThread(threadId);
    if (!thread) return { error: "Thread not found" };
    if (thread.state !== "active") return { error: "Thread is not active" };
    if (!thread.memberIds.includes(userId)) return { error: "Not a member" };

    const now = this.now();
    const updated = cloneThread(thread);
    updated.messageCount += 1;
    updated.lastActivityAt = now;
    updated.updatedAt = now;
    this.store.saveThread(updated);

    this.emit({ type: "new_message", threadId, userId, timestamp: now });
    return {};
  }

  public getPermissions(userId: string, thread: Thread): ThreadPermissions {
    return this.permissionChecker(userId, thread);
  }

  public on(event: string, listener: (n: ThreadNotification) => void): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
    return () => this.listeners.get(event)?.delete(listener);
  }

  private emit(notification: ThreadNotification): void {
    const eventListeners = this.listeners.get(notification.type);
    if (eventListeners) {
      for (const listener of eventListeners) {
        listener(notification);
      }
    }
  }
}
