# Polls — Design Document

## Overview

Polls are ephemeral voting widgets that live inside a guild channel. They support both **simple (single-choice)** and **ranked-choice** voting. Polls auto-close after a configurable duration; once closed (or once the user has voted), results are visible. Image uploads per option follow the same expiry/audit rules as standard message attachments.

---

## Poll Types

| Type | Description |
|---|---|
| `Simple` | Each voter picks exactly one option. Results show total votes per option, sorted descending. |
| `RankedChoice` | Each voter ranks options in order of preference. Results are tabulated using instant-runoff rounds; each round shows the eliminated option and vote redistribution. |

---

## Data Model

### Poll

| Field | Type | Notes |
|---|---|---|
| `id` | `string` (ULID) | Primary key |
| `guildId` | `string` | Discord guild / server ID |
| `channelId` | `string` | Channel where the poll was posted |
| `createdBy` | `string` | User ID of the creator |
| `title` | `string` | Max 300 chars |
| `type` | `PollType` | `simple` or `ranked_choice` |
| `state` | `PollState` | `active` or `closed` |
| `allowCustomResponses` | `boolean` | Allow write-in answers |
| `isAnonymous` | `boolean` | Hide voter identities in results |
| `duration` | `number` | Lifetime in minutes |
| `createdAt` | `Date` | |
| `expiresAt` | `Date` | Auto-computed |
| `maxOptionsPerVoter` | `number` | For ranked choice: max rankable options |

### PollOption

| Field | Type | Notes |
|---|---|---|
| `id` | `string` (ULID) | Primary key |
| `pollId` | `string` | FK → poll.id |
| `text` | `string` | Option label |
| `imageUrl` | `string?` | Uploaded image (follows attachment expiry) |
| `position` | `number` | Display order |

### PollVote

| Field | Type | Notes |
|---|---|---|
| `id` | `string` (ULID) | Primary key |
| `pollId` | `string` | FK → poll.id |
| `optionId` | `string` | FK → poll_option.id |
| `userId` | `string` | Voter's user ID |
| `rank` | `number?` | Ranked position (1-based); `null` for simple |
| `createdAt` | `Date` | |

### PollPermissions

| Action | Default Role | Notes |
|---|---|---|
| Create poll | Member (with `polls.create` permission) | Configurable per channel |
| Vote | Member | Anyone who can see the channel |
| View results | Member | After voting or after poll closes |
| Close poll early | Moderator, Creator | |
| View anonymous voters | Moderator (audit log) | Logged in audit trail |
| Delete poll | Instance admin | |
| View all voters (even anonymous) | Instance admin | |

---

## API Endpoints

### `POST /api/polls`
Create a new poll.

**Request Body:**
```json
{
  "guildId": "...",
  "channelId": "...",
  "title": "What's your favorite color?",
  "type": "simple",
  "options": [
    { "text": "Red", "image": File? },
    { "text": "Blue", "image": File? }
  ],
  "duration": 60,
  "allowCustomResponses": false,
  "isAnonymous": true
}
```

### `POST /api/polls/:id/vote`
Cast a vote (or ranked set of votes).

**Request Body (simple):**
```json
{ "optionId": "..." }
```

**Request Body (ranked):**
```json
{
  "votes": [
    { "optionId": "...", "rank": 1 },
    { "optionId": "...", "rank": 2 }
  ]
}
```

### `GET /api/polls/:id/results`
Get poll results. Returns vote tallies; hides voter IDs if anonymous.

### `POST /api/polls/:id/close`
Manually close a poll (creator or moderator). Sets `state = closed`.

### `GET /admin/polls/:id`
Admin view: returns full data including voter identities, regardless of anonymity.

### `GET /admin/polls/:id/audit`
Audit trail: every vote, close, and state change with moderator who performed it.

---

## Component Tree

```
PollCard                    ← Rendered in chat
├── PollHeader              ← Title + creator avatar + expiry countdown
├── PollOptionsList         ← List of options
│   ├── PollOptionItem      ← Single option (image + text + selection)
│   │   └── PollImage       ← Carousel-ready image (expandable)
│   └── CustomOptionInput   ← Write-in field (if enabled)
├── PollActions             ← Vote button / "Change vote"
└── PollResults             ← Shown after vote or close
    ├── ResultBar           ← Per-option bar + count + %
    └── VoterAvatars        ← (if not anonymous)

PollCreateModal             ← Modal overlay
├── PollFormTitle           ← Title input (max 300)
├── PollDurationSelector    ← Preset durations + custom
├── PollOptionsEditor       ← Dynamic list of option rows
│   └── OptionRow           ← Text input + image upload + remove
├── PollSettingsToggles     ← Ranked, anonymous, custom-responses
├── PollPreview             ← Live preview of the card
└── PollSubmitButton        ← Create

PollCarousel                ← Full-screen image viewer
├── ChevronNav              ← Prev / Next arrows (desktop)
├── SwipeZone               ← Touch swipe handler (mobile)
└── ImageView               ← Expanded image
```

---

## State Management (MobX)

**Store: `PollStore`**

| Observable | Type | Notes |
|---|---|---|
| `polls` | `Map<string, Poll>` | Keyed by poll ID |
| `results` | `Map<string, PollResults>` | Keyed by poll ID |
| `selectedOptions` | `Map<string, string | string[]>` | User's local selection per poll |
| `loadingStates` | `Map<string, LoadingState>` | Per-poll loading |
| `errors` | `Map<string, string>` | Per-poll errors |

| Action | Description |
|---|---|
| `createPoll(dto)` | POST /polls → add to `polls` map |
| `vote(pollId, selection)` | POST /polls/:id/vote → update local state |
| `fetchResults(pollId)` | GET /polls/:id/results → store in `results` |
| `closePoll(pollId)` | POST /polls/:id/close → update state |
| `adminView(pollId)` | GET /admin/polls/:id → full data (bypass anonymity) |

---

## Edge Cases & Constraints

- **Total answer limit:** sum of defined options + custom responses ≤ 25.
- **Min options:** 2. **Max options:** 25.
- **Title max length:** 300 characters.
- **Duration:** 1 minute to 7 days (10080 minutes).
- **Image uploads:** Subject to same expiry (24h) and API logging as standard attachments. Rejected if over 8 MB.
- **One vote per user per poll** (simple). For ranked, one ranking set per user; re-vote replaces previous.
- **Auto-close:** A scheduled job runs every 60 seconds, closes polls where `expiresAt < now()`.
- **Anonymous audit:** Moderators can view voter identities in a dedicated admin panel; each access is logged to the audit trail.
- **Permission check:** Polls require a dedicated `polls.create` permission independent of `sendMessages`.
