import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";

import { ActivityManager } from "./activity-manager.js";
import { stableActivityId } from "./matcher.js";
import type { ActivityAssets, ActivityCategory, DetectedActivity, RpcActivityPayload } from "./types.js";

export enum DiscordIpcOpcode {
  Handshake = 0,
  Frame = 1,
  Close = 2,
  Ping = 3,
  Pong = 4,
}

export interface DiscordIpcActivityServerOptions {
  socketPath?: string;
  pipeIndex?: number;
  activityManager?: ActivityManager;
  now?: () => number;
  serverName?: string;
}

interface ClientState {
  socket: net.Socket;
  buffer: Buffer;
  id: string;
  clientId?: string;
  handshakeComplete: boolean;
}

interface DiscordIpcFrame {
  cmd?: string;
  evt?: string | null;
  nonce?: string | null;
  args?: {
    pid?: number;
    activity?: RpcActivityPayload | null;
  };
}

let nextConnectionId = 0;

/**
 * Minimal Discord-compatible local IPC server for rich-presence clients.
 *
 * Supported protocol subset:
 * - opcode 0 handshake with `{ v, client_id }`;
 * - opcode 1 `SET_ACTIVITY` frames;
 * - `activity: null` and socket disconnects clear the client's activity;
 * - ping frames are answered with pong frames.
 */
export class DiscordIpcActivityServer extends EventEmitter {
  public readonly activityManager: ActivityManager;

  private readonly socketPath: string;
  private readonly now: () => number;
  private readonly serverName: string;
  private server?: net.Server;
  private readonly clients = new Map<net.Socket, ClientState>();

  public constructor(options: DiscordIpcActivityServerOptions = {}) {
    super();
    this.socketPath = options.socketPath ?? defaultDiscordIpcPath(options.pipeIndex ?? 0);
    this.activityManager = options.activityManager ?? new ActivityManager({ now: options.now });
    this.now = options.now ?? Date.now;
    this.serverName = options.serverName ?? "Fluxer";
  }

  public async start(): Promise<string> {
    if (this.server) return this.socketPath;

    await removeStaleUnixSocket(this.socketPath);

    this.server = net.createServer((socket) => this.handleConnection(socket));

    await new Promise<void>((resolve, reject) => {
      const onError = (error: Error): void => {
        this.server?.off("listening", onListening);
        reject(error);
      };
      const onListening = (): void => {
        this.server?.off("error", onError);
        resolve();
      };

      this.server?.once("error", onError);
      this.server?.once("listening", onListening);
      this.server?.listen(this.socketPath);
    });

    return this.socketPath;
  }

  public async stop(): Promise<void> {
    for (const client of this.clients.values()) {
      client.socket.destroy();
    }
    this.clients.clear();
    this.activityManager.clearSource("rpc");

    const server = this.server;
    this.server = undefined;
    if (!server) return;

    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });

    await removeStaleUnixSocket(this.socketPath);
  }

  private handleConnection(socket: net.Socket): void {
    const state: ClientState = {
      socket,
      buffer: Buffer.alloc(0),
      id: `rpc:${++nextConnectionId}`,
      handshakeComplete: false,
    };

    this.clients.set(socket, state);
    socket.on("data", (chunk) => this.handleData(state, chunk));
    socket.on("close", () => this.clearClient(state));
    socket.on("error", (error) => this.emit("clientError", error));
  }

  private handleData(state: ClientState, chunk: Buffer): void {
    state.buffer = Buffer.concat([state.buffer, chunk]);

    while (state.buffer.length >= 8) {
      const opcode = state.buffer.readUInt32LE(0) as DiscordIpcOpcode;
      const length = state.buffer.readUInt32LE(4);
      if (state.buffer.length < 8 + length) return;

      const payload = state.buffer.subarray(8, 8 + length);
      state.buffer = state.buffer.subarray(8 + length);
      this.handleMessage(state, opcode, payload);
    }
  }

  private handleMessage(state: ClientState, opcode: DiscordIpcOpcode, payload: Buffer): void {
    if (opcode === DiscordIpcOpcode.Ping) {
      writeFrame(state.socket, DiscordIpcOpcode.Pong, payload);
      return;
    }

    if (opcode === DiscordIpcOpcode.Close) {
      this.clearClient(state);
      state.socket.end();
      return;
    }

    const data = parseJsonPayload(payload);
    if (!data) {
      writeClose(state.socket, 4000, "Invalid JSON payload");
      return;
    }

    if (!state.handshakeComplete) {
      if (opcode !== DiscordIpcOpcode.Handshake) {
        writeClose(state.socket, 4001, "Handshake required");
        return;
      }
      this.handleHandshake(state, data);
      return;
    }

    if (opcode !== DiscordIpcOpcode.Frame) {
      writeClose(state.socket, 4002, "Unsupported opcode");
      return;
    }

    this.handleCommand(state, data as DiscordIpcFrame);
  }

  private handleHandshake(state: ClientState, payload: Record<string, unknown>): void {
    if (payload.v !== 1 || typeof payload.client_id !== "string") {
      writeClose(state.socket, 4003, "Invalid handshake");
      return;
    }

    state.handshakeComplete = true;
    state.clientId = payload.client_id;
    this.emit("handshake", { clientId: state.clientId });

    writeJsonFrame(state.socket, DiscordIpcOpcode.Frame, {
      cmd: "DISPATCH",
      evt: "READY",
      nonce: null,
      data: {
        v: 1,
        config: {},
        user: {
          id: "0",
          username: this.serverName,
          discriminator: "0000",
          avatar: null,
        },
      },
    });
  }

  private handleCommand(state: ClientState, frame: DiscordIpcFrame): void {
    if (frame.cmd !== "SET_ACTIVITY") {
      writeClose(state.socket, 4004, `Unsupported command: ${frame.cmd ?? "<missing>"}`);
      return;
    }

    const activityPayload = frame.args?.activity;
    if (activityPayload === null) {
      this.clearClient(state);
      writeJsonFrame(state.socket, DiscordIpcOpcode.Frame, {
        cmd: "SET_ACTIVITY",
        evt: null,
        nonce: frame.nonce ?? null,
        data: null,
      });
      return;
    }

    if (!activityPayload || typeof activityPayload !== "object") {
      writeClose(state.socket, 4005, "SET_ACTIVITY requires args.activity or null");
      return;
    }

    const activity = rpcPayloadToActivity(activityPayload, {
      clientId: state.clientId ?? state.id,
      pid: frame.args?.pid,
      now: this.now,
    });

    this.activityManager.setActivity("rpc", activity, state.id);
    this.emit("activity", activity);

    writeJsonFrame(state.socket, DiscordIpcOpcode.Frame, {
      cmd: "SET_ACTIVITY",
      evt: null,
      nonce: frame.nonce ?? null,
      data: activityPayload,
    });
  }

  private clearClient(state: ClientState): void {
    this.activityManager.clearActivity("rpc", state.id);
    this.clients.delete(state.socket);
    this.emit("activityCleared", { clientId: state.clientId, connectionId: state.id });
  }
}

export function defaultDiscordIpcPath(index = 0): string {
  if (process.platform === "win32") {
    return `\\\\.\\pipe\\discord-ipc-${index}`;
  }

  return `${process.env.XDG_RUNTIME_DIR || os.tmpdir()}/discord-ipc-${index}`;
}

export function rpcPayloadToActivity(
  payload: RpcActivityPayload,
  options: { clientId: string; pid?: number; now?: () => number },
): DetectedActivity {
  const now = options.now?.() ?? Date.now();
  const name = payload.name || payload.details || `RPC ${options.clientId}`;
  const startedAt = normalizeTimestamp(payload.timestamps?.start) ?? now;
  const assets = normalizeAssets(payload);

  return {
    id: stableActivityId(name) || stableActivityId(options.clientId),
    applicationId: options.clientId,
    name,
    category: categoryFromDiscordType(payload.type),
    source: "rpc",
    details: payload.details,
    state: payload.state,
    startedAt,
    updatedAt: now,
    confidence: 1,
    assets,
    metadata: {
      pid: options.pid,
      buttons: payload.buttons,
      party: payload.party,
      secrets: payload.secrets,
    },
  };
}

function normalizeAssets(payload: RpcActivityPayload): ActivityAssets {
  const assets = payload.assets ?? {};
  return {
    largeImage: assets.large_image ?? payload.name ?? "rpc",
    largeText: assets.large_text ?? payload.name,
    smallImage: assets.small_image,
    smallText: assets.small_text,
  };
}

function categoryFromDiscordType(type: number | undefined): ActivityCategory {
  switch (type) {
    case 0:
      return "game";
    case 2:
      return "music";
    default:
      return "software";
  }
}

function normalizeTimestamp(value: number | undefined): number | undefined {
  if (value === undefined) return undefined;
  return value < 1_000_000_000_000 ? value * 1000 : value;
}

function parseJsonPayload(payload: Buffer): Record<string, unknown> | undefined {
  try {
    const parsed = JSON.parse(payload.toString("utf8")) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

function writeClose(socket: net.Socket, code: number, message: string): void {
  writeJsonFrame(socket, DiscordIpcOpcode.Close, { code, message });
  socket.end();
}

function writeJsonFrame(socket: net.Socket, opcode: DiscordIpcOpcode, payload: unknown): void {
  writeFrame(socket, opcode, Buffer.from(JSON.stringify(payload), "utf8"));
}

function writeFrame(socket: net.Socket, opcode: DiscordIpcOpcode, payload: Buffer): void {
  const header = Buffer.alloc(8);
  header.writeUInt32LE(opcode, 0);
  header.writeUInt32LE(payload.length, 4);
  socket.write(Buffer.concat([header, payload]));
}

async function removeStaleUnixSocket(socketPath: string): Promise<void> {
  if (process.platform === "win32" || socketPath.startsWith("\\\\.\\pipe\\")) return;

  try {
    await fs.unlink(socketPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }
}
