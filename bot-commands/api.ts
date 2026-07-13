import type {
  BotCommand,
  CreateBotCommandPayload,
  UpdateBotCommandPayload,
  CommandResponse,
  ExecuteCommandPayload,
  PaginatedResponse,
  ApiError,
  Snowflake,
} from './types';

// ---- Configuration ----
const API_BASE = '/api/v1';

interface RequestOptions {
  method: string;
  path: string;
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

// ---- HTTP helpers ----
class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(opts: RequestOptions): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (opts.token) {
      headers['Authorization'] = `Bot ${opts.token}`;
    }

    const response = await fetch(`${this.baseUrl}${opts.path}`, {
      method: opts.method,
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });

    if (!response.ok) {
      const errorBody: ApiError = await response.json().catch(() => ({
        error: true,
        code: 'UNKNOWN_ERROR',
        message: `HTTP ${response.status}`,
      }));
      throw new ApiRequestError(response.status, errorBody);
    }

    return response.json() as Promise<T>;
  }

  // ---- Commands ----

  registerCommand(
    payload: CreateBotCommandPayload,
    token?: string,
    signal?: AbortSignal,
  ): Promise<BotCommand> {
    return this.request<BotCommand>({
      method: 'POST',
      path: `${API_BASE}/commands`,
      body: payload,
      token,
      signal,
    });
  }

  updateCommand(
    commandId: Snowflake,
    payload: UpdateBotCommandPayload,
    token?: string,
    signal?: AbortSignal,
  ): Promise<BotCommand> {
    return this.request<BotCommand>({
      method: 'PUT',
      path: `${API_BASE}/commands/${commandId}`,
      body: payload,
      token,
      signal,
    });
  }

  deleteCommand(
    commandId: Snowflake,
    token?: string,
    signal?: AbortSignal,
  ): Promise<void> {
    return this.request<void>({
      method: 'DELETE',
      path: `${API_BASE}/commands/${commandId}`,
      token,
      signal,
    });
  }

  executeCommand(
    commandId: Snowflake,
    interaction: ExecuteCommandPayload,
    token?: string,
    signal?: AbortSignal,
  ): Promise<CommandResponse> {
    return this.request<CommandResponse>({
      method: 'POST',
      path: `${API_BASE}/commands/${commandId}/execute`,
      body: interaction,
      token,
      signal,
    });
  }

  listGuildCommands(
    guildId: Snowflake,
    params?: { page?: number; pageSize?: number },
    token?: string,
    signal?: AbortSignal,
  ): Promise<PaginatedResponse<BotCommand>> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));
    const qs = query.toString();

    return this.request<PaginatedResponse<BotCommand>>({
      method: 'GET',
      path: `${API_BASE}/guilds/${guildId}/commands${qs ? `?${qs}` : ''}`,
      token,
      signal,
    });
  }
}

// ---- Error class ----
export class ApiRequestError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly body: ApiError,
  ) {
    super(body.message);
    this.name = 'ApiRequestError';
  }
}

// ---- Singleton export ----
export const apiClient = new ApiClient(API_BASE);
export default apiClient;

// ---- Server-side handler signatures (for reference / DI) ----
export interface CommandHandler {
  (interaction: ExecuteCommandPayload): Promise<CommandResponse>;
}

export interface CommandRegistry {
  register(payload: CreateBotCommandPayload): Promise<BotCommand>;
  update(id: Snowflake, payload: UpdateBotCommandPayload): Promise<BotCommand>;
  remove(id: Snowflake): Promise<void>;
  execute(id: Snowflake, interaction: ExecuteCommandPayload): Promise<CommandResponse>;
  listByGuild(guildId: Snowflake, page?: number, pageSize?: number): Promise<PaginatedResponse<BotCommand>>;
}
