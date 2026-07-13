export type SupportedPlatform = "win32" | "linux" | "darwin";

export type ActivityCategory = "game" | "music" | "software";

export type ActivitySource = "process" | "rpc" | "manual";

export interface DetectableExecutable {
  /** Lowercase executable name or path suffix. Prefix with `>` for shared runtimes that require arguments. */
  name: string;
  os: SupportedPlatform;
  /** Command-line substring required for shared-runtime matches. */
  arguments?: string;
}

export interface DetectableApplication {
  name: string;
  aliases?: string[];
  icon: string;
  executables: DetectableExecutable[];
  presence_assets?: Record<string, string>;
}

export interface ProcessInfo {
  pid: number;
  /** Process executable basename when available. */
  name: string;
  /** Absolute executable path, application bundle path, or command path when available. */
  executablePath?: string;
  /** Full command line when available. */
  commandLine?: string;
  /** Unix epoch milliseconds if known. */
  startedAt?: number;
}

export interface ActivityAssets {
  largeImage: string;
  largeText?: string;
  smallImage?: string;
  smallText?: string;
}

export interface MatchedRule {
  executable: DetectableExecutable;
  confidence: number;
  reason: "executable" | "path-suffix" | "shared-runtime";
}

export interface DetectedActivity {
  id: string;
  applicationId?: string;
  name: string;
  category: ActivityCategory;
  source: ActivitySource;
  details?: string;
  state?: string;
  startedAt: number;
  updatedAt: number;
  confidence: number;
  assets: ActivityAssets;
  process?: ProcessInfo;
  matchedRule?: MatchedRule;
  metadata?: Record<string, unknown>;
}

export interface ActivityDetectorOptions {
  platform?: NodeJS.Platform | SupportedPlatform;
  source?: ActivitySource;
  now?: () => number;
  categoryResolver?: (application: DetectableApplication, process: ProcessInfo) => ActivityCategory;
}

export interface ActivityManagerOptions {
  sourcePriority?: readonly ActivitySource[];
  now?: () => number;
}

export interface RpcActivityPayload {
  name?: string;
  type?: number;
  state?: string;
  details?: string;
  timestamps?: {
    start?: number;
    end?: number;
  };
  assets?: {
    large_image?: string;
    large_text?: string;
    small_image?: string;
    small_text?: string;
  };
  party?: Record<string, unknown>;
  secrets?: Record<string, unknown>;
  buttons?: unknown[];
  instance?: boolean;
}
