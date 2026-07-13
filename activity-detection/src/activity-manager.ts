import type { ActivityManagerOptions, ActivitySource, DetectedActivity } from "./types.js";

const DEFAULT_PRIORITY: readonly ActivitySource[] = ["rpc", "manual", "process"];

interface StoredActivity {
  key: string;
  activity: DetectedActivity;
}

/**
 * Keeps activity state from independent producers and returns the currently
 * visible presence activities using a deterministic source priority.
 */
export class ActivityManager {
  private readonly activitiesBySource = new Map<ActivitySource, Map<string, StoredActivity>>();
  private readonly sourcePriority: readonly ActivitySource[];
  private readonly now: () => number;

  public constructor(options: ActivityManagerOptions = {}) {
    this.sourcePriority = options.sourcePriority ?? DEFAULT_PRIORITY;
    this.now = options.now ?? Date.now;
  }

  public setActivities(source: ActivitySource, activities: readonly DetectedActivity[]): void {
    const sourceActivities = new Map<string, StoredActivity>();

    for (const activity of activities) {
      sourceActivities.set(activity.id, {
        key: activity.id,
        activity: this.withDefaults(activity, source),
      });
    }

    this.activitiesBySource.set(source, sourceActivities);
  }

  public setActivity(source: ActivitySource, activity: DetectedActivity, key = activity.id): void {
    const sourceActivities = this.activitiesBySource.get(source) ?? new Map<string, StoredActivity>();
    sourceActivities.set(key, {
      key,
      activity: this.withDefaults(activity, source),
    });
    this.activitiesBySource.set(source, sourceActivities);
  }

  public clearActivity(source: ActivitySource, key: string): void {
    const sourceActivities = this.activitiesBySource.get(source);
    if (!sourceActivities) return;

    sourceActivities.delete(key);
    if (sourceActivities.size === 0) {
      this.activitiesBySource.delete(source);
    }
  }

  public clearSource(source: ActivitySource): void {
    this.activitiesBySource.delete(source);
  }

  public getActivities(): DetectedActivity[] {
    const winnerById = new Map<string, { priority: number; activity: DetectedActivity }>();

    for (const [source, storedActivities] of this.activitiesBySource.entries()) {
      const priority = this.priorityOf(source);

      for (const { activity } of storedActivities.values()) {
        const current = winnerById.get(activity.id);
        if (!current || priority < current.priority || (priority === current.priority && activity.updatedAt > current.activity.updatedAt)) {
          winnerById.set(activity.id, { priority, activity });
        }
      }
    }

    return [...winnerById.values()]
      .map(({ activity }) => activity)
      .sort((a, b) => {
        const priorityDelta = this.priorityOf(a.source) - this.priorityOf(b.source);
        if (priorityDelta !== 0) return priorityDelta;
        if (b.confidence !== a.confidence) return b.confidence - a.confidence;
        if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
        return a.name.localeCompare(b.name);
      });
  }

  public getPresencePatch(): { activities?: DetectedActivity[] } {
    const activities = this.getActivities();
    return activities.length > 0 ? { activities } : {};
  }

  private withDefaults(activity: DetectedActivity, source: ActivitySource): DetectedActivity {
    const timestamp = this.now();

    return {
      ...activity,
      source,
      startedAt: activity.startedAt ?? timestamp,
      updatedAt: activity.updatedAt ?? timestamp,
    };
  }

  private priorityOf(source: ActivitySource): number {
    const priority = this.sourcePriority.indexOf(source);
    return priority === -1 ? this.sourcePriority.length : priority;
  }
}
