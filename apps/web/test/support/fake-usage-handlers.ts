import type { UsageEntry, UsageEvent } from "@task-tracker/contracts";
import { Effect } from "effect";

const FIXED_INSTANT = "2026-12-08T12:00:00Z";

/**
 * Usage tracking behind the browser tests' real RPC client. It keeps counts
 * only while enabled, as the server does, and never records calls, so tests
 * that compare the call list are unaffected by the recorder.
 */
export class FakeUsage {
  enabled = false;
  enabledSinceUtc: string | null = null;
  readonly entries: Array<UsageEntry> = [];
  /** Ignores sent batches, so a seeded report stays the same while the page records. */
  fixedReport = false;
  /** Every batch sent, including those discarded while tracking was off. */
  readonly batches: Array<ReadonlyArray<UsageEvent>> = [];

  /** Turns tracking on with a fixed start, as the tests' clock would. */
  enable() {
    this.enabled = true;
    this.enabledSinceUtc ??= FIXED_INSTANT;
  }

  add(event: UsageEvent) {
    const existing = this.entries.findIndex(
      (entry) =>
        entry.kind === event.kind && entry.name === event.name && entry.surface === event.surface,
    );
    const previous = this.entries[existing];
    const lastUsedAtUtc = event.uses > 0 ? FIXED_INSTANT : (previous?.lastUsedAtUtc ?? null);
    const next = {
      ...event,
      uses: (previous?.uses ?? 0) + event.uses,
      firstSeenAtUtc: previous?.firstSeenAtUtc ?? FIXED_INSTANT,
      lastUsedAtUtc,
    };
    if (existing === -1) {
      this.entries.push(next);
    } else {
      this.entries[existing] = next;
    }
  }

  /** Whether any batch counted `name` with at least one use. */
  used(kind: UsageEvent["kind"], name: string) {
    return this.batches.some((batch) =>
      batch.some((event) => event.kind === kind && event.name === name && event.uses > 0),
    );
  }
}

/** Usage tracking endpoints for the fake server. */
export function usageHandlers(usage: FakeUsage) {
  return {
    RecordUsage: ({ events }: { events: ReadonlyArray<UsageEvent> }) =>
      Effect.sync(() => {
        usage.batches.push(events);
        if (usage.enabled && !usage.fixedReport) {
          events.forEach((event) => usage.add(event));
        }
        return { enabled: usage.enabled };
      }),
    GetUsageReport: () =>
      Effect.sync(() => ({
        enabled: usage.enabled,
        enabledSinceUtc: usage.enabled ? usage.enabledSinceUtc : null,
        entries: [...usage.entries].sort((left, right) => right.uses - left.uses),
      })),
    SetUsageTracking: ({ enabled }: { enabled: boolean }) =>
      Effect.sync(() => {
        if (enabled) {
          usage.enable();
        } else {
          usage.enabled = false;
          usage.enabledSinceUtc = null;
        }
      }),
    ClearUsage: () =>
      Effect.sync(() => {
        usage.entries.length = 0;
      }),
  };
}
