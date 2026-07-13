import assert from "node:assert/strict";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import {
  DiscordIpcActivityServer,
  DiscordIpcOpcode,
  rpcPayloadToActivity,
} from "../dist/index.js";

test("maps Discord RPC activity payloads to Fluxer activities", () => {
  const activity = rpcPayloadToActivity(
    {
      name: "Spotify",
      type: 2,
      details: "Song",
      state: "Artist",
      timestamps: { start: 1_700_000_000 },
      assets: {
        large_image: "spotify-album",
        large_text: "Album",
      },
    },
    { clientId: "spotify-client", pid: 123, now: () => 1_700_000_500_000 },
  );

  assert.equal(activity.id, "spotify");
  assert.equal(activity.category, "music");
  assert.equal(activity.source, "rpc");
  assert.equal(activity.startedAt, 1_700_000_000_000);
  assert.equal(activity.assets.largeImage, "spotify-album");
  assert.equal(activity.metadata?.pid, 123);
});

test("Discord IPC server accepts handshake, SET_ACTIVITY, null clear, and disconnect cleanup", async (t) => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "fluxer-rpc-test-"));
  const socketPath = path.join(tmp, "discord-ipc-0");
  const server = new DiscordIpcActivityServer({ socketPath, now: () => 1_700_000_500_000 });
  await server.start();
  t.after(async () => {
    await server.stop();
    await fs.rm(tmp, { recursive: true, force: true });
  });

  const client = net.createConnection(socketPath);
  const reader = new FrameReader(client);
  t.after(() => client.destroy());
  await once(client, "connect");

  writeJsonFrame(client, DiscordIpcOpcode.Handshake, { v: 1, client_id: "game-client" });
  const ready = await reader.read();
  assert.equal(ready.opcode, DiscordIpcOpcode.Frame);
  assert.equal(ready.payload.evt, "READY");

  writeJsonFrame(client, DiscordIpcOpcode.Frame, {
    cmd: "SET_ACTIVITY",
    nonce: "nonce-1",
    args: {
      pid: 42,
      activity: {
        name: "Minecraft",
        type: 0,
        details: "In Hypixel",
        state: "SkyBlock",
        assets: { large_image: "minecraft-large", large_text: "Minecraft" },
      },
    },
  });

  const ack = await reader.read();
  assert.equal(ack.payload.cmd, "SET_ACTIVITY");
  assert.equal(ack.payload.nonce, "nonce-1");

  let activities = server.activityManager.getActivities();
  assert.equal(activities.length, 1);
  assert.equal(activities[0].name, "Minecraft");
  assert.equal(activities[0].source, "rpc");
  assert.equal(activities[0].metadata.pid, 42);

  writeJsonFrame(client, DiscordIpcOpcode.Frame, {
    cmd: "SET_ACTIVITY",
    nonce: "nonce-2",
    args: { activity: null },
  });

  const clearAck = await reader.read();
  assert.equal(clearAck.payload.nonce, "nonce-2");
  assert.equal(server.activityManager.getActivities().length, 0);

  writeJsonFrame(client, DiscordIpcOpcode.Frame, {
    cmd: "SET_ACTIVITY",
    nonce: "nonce-3",
    args: { activity: { name: "Visual Studio Code", type: 0 } },
  });
  await reader.read();
  assert.equal(server.activityManager.getActivities().length, 1);

  client.end();
  await once(client, "close");
  activities = server.activityManager.getActivities();
  assert.equal(activities.length, 0);
});

class FrameReader {
  #buffer = Buffer.alloc(0);
  #waiters = [];

  constructor(socket) {
    socket.on("data", (chunk) => {
      this.#buffer = Buffer.concat([this.#buffer, chunk]);
      this.#flush();
    });
  }

  read() {
    const frame = this.#tryRead();
    if (frame) return Promise.resolve(frame);

    return new Promise((resolve) => {
      this.#waiters.push(resolve);
    });
  }

  #flush() {
    while (this.#waiters.length > 0) {
      const frame = this.#tryRead();
      if (!frame) return;
      this.#waiters.shift()(frame);
    }
  }

  #tryRead() {
    if (this.#buffer.length < 8) return undefined;
    const opcode = this.#buffer.readUInt32LE(0);
    const length = this.#buffer.readUInt32LE(4);
    if (this.#buffer.length < 8 + length) return undefined;

    const payload = this.#buffer.subarray(8, 8 + length);
    this.#buffer = this.#buffer.subarray(8 + length);
    return {
      opcode,
      payload: JSON.parse(payload.toString("utf8")),
    };
  }
}

function writeJsonFrame(socket, opcode, payload) {
  const body = Buffer.from(JSON.stringify(payload), "utf8");
  const header = Buffer.alloc(8);
  header.writeUInt32LE(opcode, 0);
  header.writeUInt32LE(body.length, 4);
  socket.write(Buffer.concat([header, body]));
}

function once(emitter, event) {
  return new Promise((resolve, reject) => {
    emitter.once(event, resolve);
    emitter.once("error", reject);
  });
}
