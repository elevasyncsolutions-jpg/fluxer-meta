// ---- Snowflake ----
export type Snowflake = string;

// ---- Permissions ----
export const enum PermissionFlags {
  None = 0,
  ManageMessages = 1 << 0,
  KickMembers = 1 << 1,
  BanMembers = 1 << 2,
  Administrator = 1 << 3,
  ManageChannels = 1 << 4,
  ManageRoles = 1 << 5,
  ModerateMembers = 1 << 6,
}

// ---- Command Option Types ----
export type CommandOptionTypeName =
  | 'string'
  | 'integer'
  | 'boolean'
  | 'user'
  | 'channel'
  | 'role'
  | 'mentionable'
  | 'attachment';

export interface CommandOptionChoice {
  name: string;
  value: string | number;
}

export interface CommandOptionBase {
  type: CommandOptionTypeName;
  name: string;
  description: string;
  required?: boolean;
}

export interface StringOption extends CommandOptionBase {
  type: 'string';
  min_length?: number;
  max_length?: number;
  choices?: CommandOptionChoice[];
}

export interface IntegerOption extends CommandOptionBase {
  type: 'integer';
  min_value?: number;
  max_value?: number;
  choices?: CommandOptionChoice[];
}

export interface BooleanOption extends CommandOptionBase {
  type: 'boolean';
}

export interface UserOption extends CommandOptionBase {
  type: 'user';
}

export interface ChannelOption extends CommandOptionBase {
  type: 'channel';
  channel_types?: number[];
}

export interface RoleOption extends CommandOptionBase {
  type: 'role';
}

export interface MentionableOption extends CommandOptionBase {
  type: 'mentionable';
}

export interface AttachmentOption extends CommandOptionBase {
  type: 'attachment';
}

export type CommandOption =
  | StringOption
  | IntegerOption
  | BooleanOption
  | UserOption
  | ChannelOption
  | RoleOption
  | MentionableOption
  | AttachmentOption;

// ---- BotCommand ----
export interface BotCommand {
  id: Snowflake;
  applicationId: Snowflake;
  name: string;
  description: string;
  options: CommandOption[];
  guildId: Snowflake | null;
  permissions: PermissionFlags;
  defaultMemberPermissions: PermissionFlags;
  integrationTypes: Array<'guild' | 'user'>;
  version: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateBotCommandPayload = Pick<
  BotCommand,
  'name' | 'description' | 'options' | 'guildId' | 'defaultMemberPermissions' | 'integrationTypes'
>;

export type UpdateBotCommandPayload = Partial<
  Pick<BotCommand, 'name' | 'description' | 'options' | 'defaultMemberPermissions' | 'integrationTypes'>
>;

// ---- Command Interaction ----
export interface ResolvedData {
  users?: Record<Snowflake, { id: Snowflake; username: string; discriminator: string; avatar?: string }>;
  members?: Record<Snowflake, { id: Snowflake; nickname?: string; roles: Snowflake[] }>;
  channels?: Record<Snowflake, { id: Snowflake; name: string; type: number }>;
  roles?: Record<Snowflake, { id: Snowflake; name: string; color: number }>;
  attachments?: Record<Snowflake, { id: Snowflake; url: string; filename: string; size: number }>;
}

export interface CommandInteractionOption {
  name: string;
  type: CommandOptionTypeName;
  value?: string | number | boolean;
  options?: CommandInteractionOption[];
  focused?: boolean;
}

export interface CommandInteraction {
  id: Snowflake;
  type: 'APPLICATION_COMMAND';
  commandId: Snowflake;
  commandName: string;
  guildId: Snowflake;
  channelId: Snowflake;
  member: {
    id: Snowflake;
    userId: Snowflake;
    roles: Snowflake[];
    permissions: PermissionFlags;
  };
  user: {
    id: Snowflake;
    username: string;
    discriminator: string;
    avatar?: string;
  };
  data: {
    id: Snowflake;
    name: string;
    options: CommandInteractionOption[];
    resolved?: ResolvedData;
  };
  token: string;
  version: number;
  appPermissions: PermissionFlags;
  locale: string;
  guildLocale: string;
}

// ---- Command Responses ----
export enum ResponseType {
  /** Acknowledge the interaction; show a loading state. */
  Deferred = 1,
  /** Reply with a message. */
  Message = 2,
  /** Show a modal. */
  Modal = 3,
}

export interface CommandResponseMessage {
  type: ResponseType.Message;
  data: {
    content: string;
    embeds?: Embed[];
    flags?: 64; // 64 = ephemeral
    components?: ActionRow[];
  };
}

export interface CommandResponseDeferred {
  type: ResponseType.Deferred;
}

export interface CommandResponseModal {
  type: ResponseType.Modal;
  data: {
    customId: string;
    title: string;
    components: ActionRow[];
  };
}

export type CommandResponse = CommandResponseMessage | CommandResponseDeferred | CommandResponseModal;

// ---- Embeds ----
export interface Embed {
  title?: string;
  description?: string;
  url?: string;
  color?: number;
  timestamp?: string;
  footer?: { text: string; icon_url?: string };
  image?: { url: string };
  thumbnail?: { url: string };
  author?: { name: string; icon_url?: string; url?: string };
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
}

// ---- Message Components ----
export interface ActionRow {
  type: 1;
  components: MessageComponent[];
}

export type MessageComponent =
  | { type: 2; style: 1 | 2 | 3 | 4; customId?: string; label: string; emoji?: { name: string }; url?: string; disabled?: boolean }
  | { type: 3; customId: string; options: Array<{ label: string; value: string; description?: string; emoji?: { name: string }; default?: boolean }>; placeholder?: string; minValues?: number; maxValues?: number }
  | { type: 4; customId: string; style: 1 | 2; label: string; minLength?: number; maxLength?: number; required?: boolean; value?: string; placeholder?: string };

// ---- API Payloads ----
export interface ExecuteCommandPayload {
  interaction: CommandInteraction;
}

export interface ApiError {
  error: boolean;
  code: string;
  message: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}
