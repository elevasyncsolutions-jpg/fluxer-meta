# Polls — Reference Implementation

A comprehensive polling feature for [fluxer](https://github.com/fluxer/fluxer), supporting simple single-choice and ranked-choice polls with image uploads, anonymous voting, and full moderator/admin tooling.

## Directory Structure

```
polls/
├── DESIGN.md                  # Full design document
├── types.ts                   # TypeScript type definitions
├── api.ts                     # API client layer
├── schema.sql                 # PostgreSQL schema + RLS
├── README.md                  # This file
├── components/
│   ├── PollCard.tsx           # Poll display component
│   └── PollCreateModal.tsx    # Poll creation modal
└── state/
    └── pollStore.ts           # MobX state store
```

## Key Features

- **Simple polls** — one vote per user, single selection
- **Ranked-choice polls** — instant-runoff tabulation
- **Image uploads** — per-option, same expiry/audit as standard attachments
- **Anonymous voting** — voter identities hidden from results but visible to moderators
- **Custom responses** — optional write-in answers
- **Auto-close** — scheduled job closes expired polls
- **Admin & audit** — moderator view bypasses anonymity; audit trail for all actions
- **Permissions** — dedicated `polls.create` permission

## Usage

```tsx
// Create a poll
import { pollStore } from './polls/state/pollStore';
import { PollType } from './polls/types';

await pollStore.createPoll({
  guildId: '...',
  channelId: '...',
  title: 'Best framework?',
  type: PollType.Simple,
  options: [
    { text: 'React' },
    { text: 'Vue' },
    { text: 'Svelte' },
  ],
  duration: 60,
  allowCustomResponses: false,
  isAnonymous: false,
});

// Render poll card
import PollCard from './polls/components/PollCard';
<PollCard pollId="..." />;
```
