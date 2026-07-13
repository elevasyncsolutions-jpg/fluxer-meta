import type {
  ActivityCategory,
  ActivityDetectorOptions,
  DetectableApplication,
  DetectedActivity,
  MatchedRule,
  ProcessInfo,
  SupportedPlatform,
} from "./types.js";

const SUPPORTED_PLATFORMS = new Set<SupportedPlatform>(["win32", "linux", "darwin"]);

export class ActivityDetector {
  private readonly platform: SupportedPlatform;
  private readonly source: DetectedActivity["source"];
  private readonly now: () => number;
  private readonly categoryResolver: NonNullable<ActivityDetectorOptions["categoryResolver"]>;

  public constructor(
    private readonly applications: readonly DetectableApplication[],
    options: ActivityDetectorOptions = {},
  ) {
    this.platform = normalizePlatform(options.platform ?? process.platform);
    this.source = options.source ?? "process";
    this.now = options.now ?? Date.now;
    this.categoryResolver = options.categoryResolver ?? (() => "software");
  }

  public detect(processes: readonly ProcessInfo[]): DetectedActivity[] {
    const bestByApplication = new Map<string, DetectedActivity>();

    for (const processInfo of processes) {
      for (const application of this.applications) {
        const matchedRule = matchApplication(application, processInfo, this.platform);
        if (!matchedRule) continue;

        const activity = this.toActivity(application, processInfo, matchedRule);
        const previous = bestByApplication.get(activity.id);
        if (!previous || compareActivities(activity, previous) < 0) {
          bestByApplication.set(activity.id, activity);
        }
      }
    }

    return [...bestByApplication.values()].sort(compareActivities);
  }

  private toActivity(
    application: DetectableApplication,
    processInfo: ProcessInfo,
    matchedRule: MatchedRule,
  ): DetectedActivity {
    const timestamp = this.now();
    const category = this.categoryResolver(application, processInfo);
    const startedAt = processInfo.startedAt ?? timestamp;

    return {
      id: stableActivityId(application.name),
      name: application.name,
      category,
      source: this.source,
      details: detailsFor(category, application.name),
      startedAt,
      updatedAt: timestamp,
      confidence: matchedRule.confidence,
      assets: {
        largeImage: application.icon,
        largeText: application.name,
      },
      process: processInfo,
      matchedRule,
    };
  }
}

export function matchApplication(
  application: DetectableApplication,
  processInfo: ProcessInfo,
  platform: NodeJS.Platform | SupportedPlatform = process.platform,
): MatchedRule | undefined {
  const supportedPlatform = normalizePlatform(platform);

  for (const executable of application.executables) {
    if (executable.os !== supportedPlatform) continue;

    const sharedRuntime = executable.name.startsWith(">");
    const rawRuleName = sharedRuntime ? executable.name.slice(1) : executable.name;
    const rulePath = normalizePath(rawRuleName);
    const ruleName = normalizeExecutableName(rawRuleName);
    const processName = normalizeExecutableName(processInfo.name);
    const executablePath = normalizePath(processInfo.executablePath ?? processInfo.name);
    const commandLine = processInfo.commandLine ?? "";

    if (executable.arguments && !containsArgument(commandLine, executable.arguments)) {
      continue;
    }

    if (sharedRuntime) {
      if (matchesExecutable(ruleName, processName, executablePath)) {
        return { executable, confidence: 0.95, reason: "shared-runtime" };
      }
      continue;
    }

    if (rulePath.includes("/")) {
      if (executablePath.endsWith(rulePath)) {
        return { executable, confidence: 0.9, reason: "path-suffix" };
      }
      continue;
    }

    if (matchesExecutable(ruleName, processName, executablePath)) {
      return { executable, confidence: 0.85, reason: "executable" };
    }
  }

  return undefined;
}

export function normalizePlatform(platform: NodeJS.Platform | SupportedPlatform): SupportedPlatform {
  if (!SUPPORTED_PLATFORMS.has(platform as SupportedPlatform)) {
    throw new Error(`Unsupported activity detection platform: ${platform}`);
  }
  return platform as SupportedPlatform;
}

export function stableActivityId(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizePath(value: string): string {
  return value.trim().replace(/\\+/g, "/").toLowerCase();
}

export function normalizeExecutableName(value: string): string {
  const normalized = normalizePath(value);
  const parts = normalized.split("/");
  return parts[parts.length - 1] ?? normalized;
}

function matchesExecutable(ruleName: string, processName: string, executablePath: string): boolean {
  return processName === ruleName || normalizeExecutableName(executablePath) === ruleName;
}

function containsArgument(commandLine: string, expected: string): boolean {
  return commandLine.includes(expected) || commandLine.toLowerCase().includes(expected.toLowerCase());
}

function detailsFor(category: ActivityCategory, applicationName: string): string {
  switch (category) {
    case "game":
      return `Playing ${applicationName}`;
    case "music":
      return `Listening to ${applicationName}`;
    case "software":
      return `Using ${applicationName}`;
  }
}

function compareActivities(a: DetectedActivity, b: DetectedActivity): number {
  if (b.confidence !== a.confidence) return b.confidence - a.confidence;
  if (a.startedAt !== b.startedAt) return a.startedAt - b.startedAt;
  return a.name.localeCompare(b.name);
}
