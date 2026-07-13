import type { Thread, ThreadPermissions } from "./types.js";

export interface ThreadRoleConfig {
  admins: Set<string>;
  moderators: Set<string>;
}

export function defaultPermissions(
  userId: string,
  thread: Thread,
  roleConfig?: ThreadRoleConfig,
): ThreadPermissions {
  const isAdmin = roleConfig?.admins.has(userId) ?? false;
  const isModerator = roleConfig?.moderators.has(userId) ?? false;
  const isMember = thread.memberIds.includes(userId);
  const isCreator = thread.createdBy === userId;
  const isArchived = thread.state === "archived" || thread.state === "expired";

  return {
    canCreate: !isArchived,
    canJoin: !isArchived && !isMember,
    canArchive: !isArchived && (isCreator || isModerator || isAdmin),
    canDelete: isAdmin || (isCreator && !isArchived),
    canManageMembers: isCreator || isModerator || isAdmin,
  };
}

export function canSendMessage(thread: Thread, userId: string): boolean {
  if (thread.state !== "active") return false;
  return thread.memberIds.includes(userId);
}

export function canViewThread(thread: Thread, userId: string, isChannelMember: boolean): boolean {
  if (thread.state === "active") return isChannelMember;
  return thread.memberIds.includes(userId);
}
