import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ActivityDetector,
  matchApplication,
  stableActivityId,
} from "../dist/index.js";

const detectables = [
  {
    name: "Minecraft",
    aliases: ["Minecraft: Java Edition"],
    icon: "minecraft.png",
    executables: [
      { name: "minecraft.windows.exe", os: "win32" },
      { name: ">javaw.exe", os: "win32", arguments: "net.minecraft.client.main.Main" },
      { name: ">java", os: "linux", arguments: "net.minecraft.client.main.Main" },
    ],
  },
  {
    name: "Spotify",
    icon: "spotify.png",
    executables: [
      { name: "spotify.exe", os: "win32" },
      { name: "spotify", os: "linux" },
    ],
  },
  {
    name: "Example Editor",
    icon: "editor.png",
    executables: [{ name: "bin/example-editor", os: "linux" }],
  },
];

test("matches a shared Java runtime only when the required arguments are present", () => {
  const process = {
    pid: 42,
    name: "java",
    executablePath: "/usr/bin/java",
    commandLine: "java -cp client.jar net.minecraft.client.main.Main --username fluxer",
  };

  const match = matchApplication(detectables[0], process, "linux");

  assert.equal(match?.reason, "shared-runtime");
  assert.equal(match?.confidence, 0.95);
});

test("does not match shared runtimes when the command line belongs to another app", () => {
  const process = {
    pid: 43,
    name: "java",
    executablePath: "/usr/bin/java",
    commandLine: "java -jar unrelated-server.jar",
  };

  assert.equal(matchApplication(detectables[0], process, "linux"), undefined);
});

test("matches exact executable names and resolves a music activity", () => {
  const detector = new ActivityDetector(detectables, {
    platform: "linux",
    now: () => 1_700_000_000_000,
    categoryResolver: (app) => (app.name === "Spotify" ? "music" : "software"),
  });

  const activities = detector.detect([
    { pid: 100, name: "spotify", executablePath: "/usr/bin/spotify", startedAt: 1_699_999_000_000 },
  ]);

  assert.equal(activities.length, 1);
  assert.equal(activities[0].name, "Spotify");
  assert.equal(activities[0].category, "music");
  assert.equal(activities[0].details, "Listening to Spotify");
  assert.equal(activities[0].assets.largeImage, "spotify.png");
});

test("matches path suffix rules", () => {
  const match = matchApplication(
    detectables[2],
    { pid: 7, name: "example-editor", executablePath: "/opt/fluxer/bin/example-editor" },
    "linux",
  );

  assert.equal(match?.reason, "path-suffix");
});

test("deduplicates multiple processes for the same app using highest confidence", () => {
  const detector = new ActivityDetector(detectables, {
    platform: "linux",
    now: () => 1_700_000_000_000,
    categoryResolver: (app) => (app.name === "Minecraft" ? "game" : "software"),
  });

  const activities = detector.detect([
    {
      pid: 12,
      name: "java",
      commandLine: "java -cp client.jar net.minecraft.client.main.Main",
    },
    {
      pid: 13,
      name: "minecraft-launcher",
      commandLine: "minecraft-launcher",
    },
  ]);

  assert.equal(activities.length, 1);
  assert.equal(activities[0].id, "minecraft");
  assert.equal(activities[0].category, "game");
});

test("creates stable presence ids", () => {
  assert.equal(stableActivityId("osu! lazer"), "osu-lazer");
});
