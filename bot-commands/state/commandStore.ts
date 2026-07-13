import { makeAutoObservable, runInAction } from 'mobx';
import type {
  BotCommand,
  CreateBotCommandPayload,
  UpdateBotCommandPayload,
  CommandResponse,
  CommandInteractionOption,
  Snowflake,
} from '../types';
import { ResponseType } from '../types';
import { apiClient, ApiRequestError } from '../api';

export type StorePhase =
  | 'idle'
  | 'loading'
  | 'loaded'
  | 'error'
  | 'executing'
  | 'success';

export interface CommandStoreState {
  commands: BotCommand[];
  phase: StorePhase;
  error: string | null;
  selectedCommandId: Snowflake | null;
  lastResponse: CommandResponse | null;
}

export class CommandStore {
  // ---- Observables ----
  commands: BotCommand[] = [];
  phase: StorePhase = 'idle';
  error: string | null = null;
  selectedCommandId: Snowflake | null = null;
  lastResponse: CommandResponse | null = null;

  private guildId: Snowflake;
  private botToken?: string;

  constructor(guildId: Snowflake, botToken?: string) {
    makeAutoObservable(this, {
      guildId: false,
      botToken: false,
    });
    this.guildId = guildId;
    this.botToken = botToken;
  }

  // ---- Actions ----
  get selectedCommand(): BotCommand | undefined {
    return this.commands.find((c) => c.id === this.selectedCommandId);
  }

  get filteredCommands(query: string): BotCommand[] {
    const q = query.toLowerCase().trim();
    if (!q) return this.commands;

    return this.commands
      .map((cmd) => ({ cmd, score: this.fuzzyScore(q, cmd.name) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.cmd);
  }

  setSelectedCommandId(id: Snowflake | null) {
    this.selectedCommandId = id;
    this.lastResponse = null;
  }

  async fetchCommands(): Promise<void> {
    this.phase = 'loading';
    this.error = null;

    try {
      const result = await apiClient.listGuildCommands(
        this.guildId,
        { pageSize: 100 },
        this.botToken,
      );
      runInAction(() => {
        this.commands = result.data;
        this.phase = 'loaded';
      });
    } catch (err) {
      runInAction(() => {
        this.phase = 'error';
        this.error = err instanceof ApiRequestError
          ? err.body.message
          : 'Failed to load commands';
      });
    }
  }

  async createCommand(payload: CreateBotCommandPayload): Promise<BotCommand | null> {
    this.phase = 'loading';
    this.error = null;

    try {
      const cmd = await apiClient.registerCommand(payload, this.botToken);
      runInAction(() => {
        this.commands.push(cmd);
        this.phase = 'loaded';
      });
      return cmd;
    } catch (err) {
      runInAction(() => {
        this.phase = 'error';
        this.error = err instanceof ApiRequestError
          ? err.body.message
          : 'Failed to create command';
      });
      return null;
    }
  }

  async updateCommand(
    commandId: Snowflake,
    payload: UpdateBotCommandPayload,
  ): Promise<BotCommand | null> {
    this.error = null;

    try {
      const cmd = await apiClient.updateCommand(commandId, payload, this.botToken);
      runInAction(() => {
        const idx = this.commands.findIndex((c) => c.id === commandId);
        if (idx !== -1) this.commands[idx] = cmd;
      });
      return cmd;
    } catch (err) {
      runInAction(() => {
        this.error = err instanceof ApiRequestError
          ? err.body.message
          : 'Failed to update command';
      });
      return null;
    }
  }

  async deleteCommand(commandId: Snowflake): Promise<boolean> {
    this.error = null;

    try {
      await apiClient.deleteCommand(commandId, this.botToken);
      runInAction(() => {
        this.commands = this.commands.filter((c) => c.id !== commandId);
        if (this.selectedCommandId === commandId) {
          this.selectedCommandId = null;
        }
      });
      return true;
    } catch (err) {
      runInAction(() => {
        this.error = err instanceof ApiRequestError
          ? err.body.message
          : 'Failed to delete command';
      });
      return false;
    }
  }

  async executeCommand(
    commandId: Snowflake,
    options: CommandInteractionOption[],
    channelId: Snowflake,
    memberId: Snowflake,
  ): Promise<CommandResponse | null> {
    this.phase = 'executing';
    this.error = null;
    this.lastResponse = null;

    const cmd = this.commands.find((c) => c.id === commandId);
    if (!cmd) {
      runInAction(() => {
        this.phase = 'error';
        this.error = 'Command not found';
      });
      return null;
    }

    try {
      const response = await apiClient.executeCommand(
        commandId,
        {
          interaction: {
            id: crypto.randomUUID(),
            type: 'APPLICATION_COMMAND',
            commandId: cmd.id,
            commandName: cmd.name,
            guildId: this.guildId,
            channelId,
            member: {
              id: memberId,
              userId: memberId,
              roles: [],
              permissions: 0,
            },
            user: {
              id: memberId,
              username: '',
              discriminator: '0000',
            },
            data: {
              id: cmd.id,
              name: cmd.name,
              options,
            },
            token: '',
            version: 1,
            appPermissions: 0,
            locale: 'en-US',
            guildLocale: 'en-US',
          },
        },
        this.botToken,
      );

      runInAction(() => {
        this.lastResponse = response;

        if (response.type === ResponseType.Message) {
          this.phase = 'success';
        } else {
          this.phase = 'loaded';
        }
      });

      return response;
    } catch (err) {
      runInAction(() => {
        this.phase = 'error';
        this.error = err instanceof ApiRequestError
          ? err.body.message
          : 'Command execution failed';
      });
      return null;
    }
  }

  clearError(): void {
    this.error = null;
  }

  reset(): void {
    this.commands = [];
    this.phase = 'idle';
    this.error = null;
    this.selectedCommandId = null;
    this.lastResponse = null;
  }

  // ---- Helpers ----
  private fuzzyScore(input: string, target: string): number {
    const lowered = input.toLowerCase();
    const targetLower = target.toLowerCase();
    let score = 0;
    let inputIdx = 0;

    for (let i = 0; i < targetLower.length && inputIdx < lowered.length; i++) {
      if (targetLower[i] === lowered[inputIdx]) {
        score += 10 - inputIdx;
        inputIdx++;
      }
    }

    if (inputIdx === lowered.length) {
      return score + (lowered.length === targetLower.length ? 100 : 0);
    }
    return -1;
  }
}

export default CommandStore;
