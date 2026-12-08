import {
  USAGE_BATCH_MAX_EVENTS,
  type UsageEvent,
  type UsageKind,
  type UsageSurface,
} from "@task-tracker/contracts";

const keyOf = (kind: UsageKind, name: string) => `${kind}\u0000${name}`;

/**
 * Collects counts between sends. Each control is reported as shown once per
 * window session; a use also marks it shown.
 */
export class UsageBuffer {
  readonly #pending = new Map<string, UsageEvent>();
  readonly #shown = new Set<string>();

  constructor(readonly surface: UsageSurface) {}

  /** Counts one use. */
  use(kind: UsageKind, name: string): void {
    const key = keyOf(kind, name);
    const pending = this.#pending.get(key);
    this.#shown.add(key);
    this.#pending.set(key, { kind, name, surface: this.surface, uses: (pending?.uses ?? 0) + 1 });
  }

  /** Reports controls as shown, skipping those already reported this session. */
  show(names: Iterable<string>): void {
    for (const name of names) {
      const key = keyOf("control", name);
      if (!this.#shown.has(key)) {
        this.#shown.add(key);
        this.#pending.set(key, { kind: "control", name, surface: this.surface, uses: 0 });
      }
    }
  }

  /** Removes and returns up to one batch of counts. */
  drain(): UsageEvent[] {
    const batch = [...this.#pending.entries()].slice(0, USAGE_BATCH_MAX_EVENTS);
    for (const [key] of batch) {
      this.#pending.delete(key);
    }
    return batch.map(([, event]) => event);
  }

  /** Drops everything, including which controls were already reported as shown. */
  clear(): void {
    this.#pending.clear();
    this.#shown.clear();
  }

  get size(): number {
    return this.#pending.size;
  }
}
