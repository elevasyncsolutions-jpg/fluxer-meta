export { ThreadManager } from "./thread-manager.js";
export { computeExpiresAt, expiryToMillis, isExpired, validateExpiryConfig } from "./expiry.js";
export { defaultPermissions, canSendMessage, canViewThread } from "./permissions.js";

export type {
  Thread,
  ThreadState,
  ThreadExpiryConfig,
  ThreadExpiryUnit,
  ThreadParent,
  ThreadMessage,
  ThreadPermissions,
  CreateThreadRequest,
  ThreadMember,
  ThreadStore,
  ThreadManagerOptions,
  ThreadPermissionsChecker,
  ThreadNotification,
} from "./types.js";
