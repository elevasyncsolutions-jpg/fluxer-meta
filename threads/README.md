# Threads reference implementation

Issue: #5 — Dev Bounty: $750

TypeScript reference implementation for Fluxer Threads feature,
covering the full spec from the `threads-design-handoff.md`.

## Scope

- **Thread model** — id, name, parent channel, expiry config, member list,
  activity tracking, message count
- **Thread Manager** — create, join, leave, archive, list, auto-expire
- **Expiry system** — configurable expiry (hours/days/weeks), auto-transition
  to expired state on access
- **Permissions** — creator, member, moderator, admin roles with granular
  per-action checks (create, join, archive, delete, manage members, send,
  view)
- **Event notifications** — typed events for created, joined, left, archived,
  expired, new_message
- **Tests** — 29 passing tests covering manager operations, permissions,
  expiry validation, notifications, and edge cases

## API

```ts
const manager = new ThreadManager({ now: () => Date.now() });

// Create
const { thread } = manager.createThread("user1", {
  name: "Feature discussion",
  parentChannelId: "ch_abc123",
  expiryConfig: { value: 7, unit: "days" },
});

// Join / Leave
manager.joinThread(thread.id, "user2");
manager.leaveThread(thread.id, "user2");

// Archive
manager.archiveThread(thread.id, "user1");

// List
const threads = manager.listThreads("ch_abc123");

// Permissions
const perms = manager.getPermissions("user1", thread);

// Events
manager.on("created", (n) => console.log("Thread created:", n.threadId));
```

## Build and test

```sh
cd threads
npm install
npm test
```
