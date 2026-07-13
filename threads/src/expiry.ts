import type { Thread, ThreadExpiryConfig, ThreadExpiryUnit, ThreadState } from "./types.js";

const UNIT_MILLIS: Record<ThreadExpiryUnit, number> = {
  hours: 3_600_000,
  days: 86_400_000,
  weeks: 604_800_000,
};

export function expiryToMillis(config: ThreadExpiryConfig): number {
  const multiplier = UNIT_MILLIS[config.unit];
  if (!multiplier) {
    throw new Error(`Unknown expiry unit: ${config.unit}`);
  }
  if (config.value <= 0 || !Number.isInteger(config.value)) {
    throw new Error(`Expiry value must be a positive integer, got ${config.value}`);
  }
  return config.value * multiplier;
}

export function computeExpiresAt(config: ThreadExpiryConfig, now: number): number {
  return now + expiryToMillis(config);
}

export function isExpired(thread: Thread, now: number): boolean {
  return thread.state === "active" && now >= thread.expiresAt;
}

export function scheduleExpiryCheck(
  thread: Thread,
  onExpired: (thread: Thread) => void,
  now: number,
): { clear: () => void } {
  if (thread.state !== "active") return { clear: () => {} };

  const remaining = Math.max(0, thread.expiresAt - now);
  const timer = setTimeout(() => onExpired(thread), remaining);

  return {
    clear: () => clearTimeout(timer),
  };
}

export function listExpired(threads: Thread[], now: number): Thread[] {
  return threads.filter((t) => isExpired(t, now));
}

export function validateExpiryConfig(config: ThreadExpiryConfig): string | null {
  if (!config || typeof config !== "object") return "Expiry config is required";
  if (!Number.isInteger(config.value) || config.value < 1) {
    return "Expiry value must be a positive integer";
  }
  if (!["hours", "days", "weeks"].includes(config.unit)) {
    return "Expiry unit must be hours, days, or weeks";
  }
  return null;
}
