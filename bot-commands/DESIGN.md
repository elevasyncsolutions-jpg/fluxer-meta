# Bot Commands — Design Document

> BountyHub #9 — Discord-style slash commands for fluxer.

---

## 1. Command Registration Model

Every command has the following shape:

| Field        | Type                        | Required | Description                                      |
|-------------|-----------------------------|----------|--------------------------------------------------|
| `id`        | `Snowflake`                 | Y        | Unique command ID (auto-generated)               |
| `name`      | `string` (1–32 chars)       | Y        | Lowercase, alphanumeric + hyphens                |
| `description` | `string` (1–100 chars)    | Y        | Shown in the command picker UI                   |
| `options`   | `CommandOption[]`           | N        | Up to 25 options per command                     |
| `guildId`   | `Snowflake` \| `null`       | N        | `null` = global command; scoped to a guild otherwise |
| `permissions` | `PermissionFlags`         | N        | Bitfield of required permissions                 |
| `integrationTypes` | `('guild' \| 'user')[]` | N        | Where the command can be invoked                 |
| `version`   | `string`                    | Y        | Monotonically increasing semver                  |

Options are positional (Discord-style) and support these types:

- `string`, `integer`, `boolean`
- `user`, `channel`, `role`, `mentionable`
- `attachment`

Each option can be `required`, have `choices` (for string/integer), and support `min_value`/`max_value`/`min_length`/`max_length` constraints.

---

## 2. Command Execution Lifecycle

```
User types "/" → Picker renders → User selects command →
  → Client sends POST /commands/:id/execute
  → Server validates permissions & options
  → Server dispatches command to registered handler
  → Handler returns CommandResponse
  → Server sends response to client (ephemeral or persistent)
```

### Interaction flow

1. **Invocation** — User triggers via `/` picker or programmatic API.
2. **Validation** — Server checks required permissions, option types, and constraints.
3. **Dispatch** — The matching `BotCommandHandler` is called with a `CommandInteraction` payload.
4. **Response** — Handler returns a `CommandResponse` (message, embed, modal, etc.).
5. **Ack** — Server responds to the client; ephemeral messages are shown only to the invoking user.

### Deferred responses

Handlers can return `{ type: ResponseType.Deferred }` when the operation takes > 3 s. The client shows a loading state. A follow-up `PATCH /interactions/:token` provides the real response.

---

## 3. Permission System

Commands use a hierarchical permission model:

| Level        | Scope                    | Default |
|-------------|--------------------------|---------|
| Bot owner   | All guilds               | Implicit |
| Guild admin | Manage Guild permission  | Configurable |
| Role-based  | Specific Discord roles   | Configurable |
| User-based  | Specific user IDs        | Configurable |
| Channel     | Channel-level override   | Configurable |

Permissions are AND-combined: the caller must satisfy _every_ required permission flag.

```typescript
enum PermissionFlags {
  None              = 0,
  ManageMessages    = 1 << 0,
  KickMembers       = 1 << 1,
  BanMembers        = 1 << 2,
  Administrator     = 1 << 3,
  ManageChannels    = 1 << 4,
  ManageRoles       = 1 << 5,
  ModerateMembers   = 1 << 6,
}
```

Commands specify a `defaultMemberPermissions` bitfield; server admins can override per-command in the guild settings UI.

---

## 4. Desktop + Mobile UX

### Desktop

- Typing `/` opens an inline popover above the message input.
- Popover lists commands (icon + name + description).
- Fuzzy search filters as the user types.
- Selecting a command transitions to parameter-input mode.
- Parameters are rendered as inline form fields (dropdowns for choices, text inputs for strings, toggles for booleans, mention pickers for users/roles).
- Pressing Enter or clicking the send button executes the command.

### Mobile

- Same `/` trigger with a bottom-sheet picker (full-screen on small devices).
- Parameter input uses native form controls.
- Keyboard stays open when entering string parameters.

### States

| State     | UX                                       |
|-----------|------------------------------------------|
| Loading   | Skeleton rows in picker; spinner on execute |
| Empty     | "No commands found" empty state          |
| Error     | Inline error banner with retry button    |
| Success   | Response shown as ephemeral message      |
| Rate-limit| Cooldown indicator on the command entry  |

---

## 5. API Endpoints

| Method   | Path                         | Description                        |
|----------|------------------------------|------------------------------------|
| `POST`   | `/commands`                  | Register a new command             |
| `PUT`    | `/commands/:id`              | Update an existing command         |
| `DELETE` | `/commands/:id`              | Delete a command                   |
| `POST`   | `/commands/:id/execute`      | Execute a command                  |
| `GET`    | `/guilds/:id/commands`       | List all commands for a guild      |

### Authentication

All endpoints require a valid bot token in the `Authorization: Bot <token>` header. User-scoped endpoints use `Authorization: Bearer <user_token>`.

### Rate limiting

- Command creation/deletion: 5 req/min per bot.
- Command execution: 30 req/min per user.

### Error response shape

```json
{
  "error":   true,
  "code":    "COMMAND_NOT_FOUND",
  "message": "No command with ID 'abc123' exists."
}
```

## 6. Interaction Tokens

When a command is executed, the server returns an `interactionToken` — a one-time-use token that the client can use to edit/delete the response message without needing full message permissions. Tokens expire after 15 minutes.

---

## Appendix: Future Considerations

- **Subcommands** — Nested command groups (Discord `Subcommand` type) can be added by introducing a `subcommands` field on `CommandOption`.
- **Autocomplete** — Dynamic choice options via `POST /commands/:id/autocomplete`.
- **Context menu commands** — User- and message-context commands separate from slash commands.
- **Message components** — Buttons and select menus attached to command responses.
