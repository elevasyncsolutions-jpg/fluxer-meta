import assert from "node:assert/strict";
import { test } from "node:test";

import { ActivityManager } from "../dist/index.js";

const processActivity = {
  id: "minecraft",
  name: "Minecraft",
  category: "game",
  source: "process",
  details: "Playing Minecraft",
  startedAt: 1_000,
  updatedAt: 1_000,
  confidence: 0.95,
  assets: { largeImage: "minecraft.png" },
};

const rpcActivity = {
  id: "minecraft",
  applicationId: "123",
  name: "Minecraft",
  category: "game",
  source: "rpc",
  details: "In Hypixel",
  state: "SkyBlock",
  startedAt: 2_000,
  updatedAt: 2_000,
  confidence: 1,
  assets: { largeImage: "rpc-minecraft" },
};

test("RPC activities override process-detected activities with the same id", () => {
  const manager = new ActivityManager();

  manager.setActivities("process", [processActivity]);
  manager.setActivity("rpc", rpcActivity, "client:123");

  const activities = manager.getActivities();
  assert.equal(activities.length, 1);
  assert.equal(activities[0].source, "rpc");
  assert.equal(activities[0].details, "In Hypixel");
});

test("clearing an RPC client reveals the lower-priority process activity again", () => {
  const manager = new ActivityManager();

  manager.setActivities("process", [processActivity]);
  manager.setActivity("rpc", rpcActivity, "client:123");
  manager.clearActivity("rpc", "client:123");

  const activities = manager.getActivities();
  assert.equal(activities.length, 1);
  assert.equal(activities[0].source, "process");
  assert.equal(activities[0].details, "Playing Minecraft");
});

test("presence patch omits activities when no sources are active", () => {
  const manager = new ActivityManager();
  assert.deepEqual(manager.getPresencePatch(), {});
});
