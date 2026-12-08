import type { UsageEvent } from "@task-tracker/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { SqlClient } from "effect/sql";
import { usageRepository } from "../db/repositories/usage-repository.js";
import { operationTime } from "./operation-time.js";

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const usage = usageRepository(sql);

  /**
   * Adds a batch of counts when tracking is on and discards it otherwise.
   * Returns whether tracking is on, so the renderer can stop sending.
   */
  const record = Effect.fnUntraced(function* (events: ReadonlyArray<UsageEvent>) {
    const since = yield* usage.enabledSince();
    if (Option.isNone(since)) {
      return { enabled: false };
    }
    const now = yield* operationTime;
    yield* Effect.forEach(events, (event) => usage.addEvent(event, now), { discard: true });
    return { enabled: true };
  }, sql.withTransaction);

  /** Whether tracking is on, since when, and every count. */
  const report = Effect.fnUntraced(function* () {
    const since = yield* usage.enabledSince();
    const counts = yield* usage.listCounts();
    return { enabledSince: Option.getOrNull(since), counts };
  }, sql.withTransaction);

  /** Turns tracking on or off. Turning it off keeps the counts recorded so far. */
  const setEnabled = Effect.fnUntraced(function* (enabled: boolean) {
    if (!enabled) {
      return yield* usage.disable();
    }
    const now = yield* operationTime;
    yield* usage.enable(now);
  }, sql.withTransaction);

  /** Deletes every count. */
  const clear = Effect.fnUntraced(function* () {
    const now = yield* operationTime;
    yield* usage.clear(now);
  }, sql.withTransaction);

  return { record, report, setEnabled, clear };
});

/**
 * Opt-in local usage tracking: counts of the controls, shortcuts, context menus
 * and pages the owner uses, to decide what to cut. The writes are bookkeeping,
 * not user data, so they record no undo step.
 */
export class UsageService extends Context.Service<UsageService>()(
  "@task-tracker/server/UsageService",
  { make },
) {
  static readonly layer = Layer.effect(this, make);
}
