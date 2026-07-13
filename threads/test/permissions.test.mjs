import assert from "node:assert/strict";
import { test } from "node:test";

import { defaultPermissions, canSendMessage, canViewThread } from "../dist/index.js";

const activeThread = {
  id: "thr_test",
  parentChannelId: "ch_abc",
  name: "Test Thread",
  createdBy: "creator1",
  state: "active",
  memberIds: ["creator1", "member2"],
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
  expiryConfig: { value: 7, unit: "days" },
  expiresAt: 1_700_604_800_000,
  messageCount: 0,
  lastActivityAt: 1_700_000_000_000,
};

const archivedThread = {
  ...activeThread,
  id: "thr_archived",
  state: "archived",
  archivedAt: 1_700_000_000_000,
};

test("creator can archive their own thread", () => {
  const perms = defaultPermissions("creator1", activeThread);
  assert.ok(perms.canArchive);
});

test("member cannot archive thread", () => {
  const perms = defaultPermissions("member2", activeThread);
  assert.equal(perms.canArchive, false);
});

test("admin can archive any thread", () => {
  const perms = defaultPermissions("admin1", activeThread, {
    admins: new Set(["admin1"]),
    moderators: new Set(),
  });
  assert.ok(perms.canArchive);
});

test("moderator can archive any thread", () => {
  const perms = defaultPermissions("mod1", activeThread, {
    admins: new Set(),
    moderators: new Set(["mod1"]),
  });
  assert.ok(perms.canArchive);
});

test("non-member can join thread", () => {
  const perms = defaultPermissions("stranger", activeThread);
  assert.ok(perms.canJoin);
});

test("existing member cannot re-join", () => {
  const perms = defaultPermissions("member2", activeThread);
  assert.equal(perms.canJoin, false);
});

test("canSendMessage returns true for active thread members", () => {
  assert.ok(canSendMessage(activeThread, "member2"));
});

test("canSendMessage returns false for non-members", () => {
  assert.equal(canSendMessage(activeThread, "stranger"), false);
});

test("canSendMessage returns false for archived threads", () => {
  assert.equal(canSendMessage(archivedThread, "creator1"), false);
});

test("canViewThread returns true for any channel member on active threads", () => {
  assert.ok(canViewThread(activeThread, "stranger", true));
});

test("canViewThread returns false for channel non-members on active threads", () => {
  assert.equal(canViewThread(activeThread, "stranger", false), false);
});

test("canViewThread returns true for thread members on archived threads", () => {
  assert.ok(canViewThread(archivedThread, "creator1", false));
});

test("canViewThread returns false for non-members on archived threads", () => {
  assert.equal(canViewThread(archivedThread, "stranger", true), false);
});
