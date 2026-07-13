# Activity Detection / RPC

Reference implementation for [Fluxer Activity Detection / RPC bounty #8](https://github.com/fluxerapp/fluxer-meta/issues/8).

The package turns running processes and Discord-compatible local RPC updates into Fluxer activity payloads using the application metadata schema from [`fluxerapp/detectables`](https://github.com/fluxerapp/detectables):

- exact executable and path-suffix process matching;
- shared-runtime matching with `>` executable rules plus command-line `arguments` (for example Minecraft through Java);
- platform filtering for `win32`, `linux`, and `darwin`;
- deterministic de-duplication when multiple processes match the same app;
- normalized Fluxer activity payloads for games, music, and software;
- a process collector for Linux/macOS (`ps`) and Windows (`powershell Get-CimInstance`);
- a source-priority `ActivityManager` where RPC rich presence overrides automatic process detection;
- a minimal Discord-compatible local IPC server supporting handshake, `SET_ACTIVITY`, `activity: null`, ping/pong, and disconnect cleanup.

## Run

```sh
cd activity-detection
npm install
npm test
```

`npm test` builds the TypeScript package, runs unit tests, and executes a small demo that detects a simulated Minecraft game and Spotify music activity.

## Integration sketch

```ts
import { ActivityDetector, collectRunningProcesses } from "./dist/index.js";
import detectables from "../detectables/data/detectables.json" with { type: "json" };

const detector = new ActivityDetector(detectables, {
  platform: process.platform,
  source: "process",
  categoryResolver: (app) => app.name === "Spotify" ? "music" : "software",
});

const activities = detector.detect(await collectRunningProcesses());
```

The returned `DetectedActivity[]` is ready to attach to a presence update as an optional `activities` field.

RPC-rich-presence events use the same shape with higher source priority:

```ts
import {
  ActivityManager,
  DiscordIpcActivityServer,
  collectRunningProcesses,
} from "./dist/index.js";

const manager = new ActivityManager();
const rpc = new DiscordIpcActivityServer({ activityManager: manager });
await rpc.start(); // listens on a Discord-compatible discord-ipc-0 local socket/pipe

setInterval(async () => {
  manager.setActivities("process", detector.detect(await collectRunningProcesses()));
  sendPresenceUpdate({
    status: "online",
    ...manager.getPresencePatch(),
  });
}, 15_000);
```

Each IPC client owns one RPC activity slot. Sending `SET_ACTIVITY` with `activity: null`, closing the IPC socket, or process exit clears that slot so stale activities do not remain in presence.
