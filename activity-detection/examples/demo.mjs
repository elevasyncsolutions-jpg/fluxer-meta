import detectables from "./detectables.sample.json" with { type: "json" };
import { ActivityDetector } from "../dist/index.js";

const detector = new ActivityDetector(detectables, {
  platform: "linux",
  now: () => 1_700_000_000_000,
  categoryResolver: (app) => {
    if (app.name === "Minecraft") return "game";
    if (app.name === "Spotify") return "music";
    return "software";
  },
});

const simulatedProcesses = [
  {
    pid: 501,
    name: "java",
    executablePath: "/usr/bin/java",
    commandLine: "java -cp client.jar net.minecraft.client.main.Main --username fluxer",
    startedAt: 1_699_999_500_000,
  },
  {
    pid: 777,
    name: "spotify",
    executablePath: "/usr/bin/spotify",
    commandLine: "/usr/bin/spotify --type=browser",
    startedAt: 1_699_999_700_000,
  },
];

const activities = detector.detect(simulatedProcesses);

if (activities.length !== 2) {
  throw new Error(`Expected two demo activities, received ${activities.length}`);
}

console.log(JSON.stringify(activities, null, 2));
