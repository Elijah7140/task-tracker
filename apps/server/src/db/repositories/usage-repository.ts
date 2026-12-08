import { UsageKind, UsageSurface, type UsageEvent } from "@task-tracker/contracts";
import { Effect, Option, Schema } from "effect";
import { SqlSchema, type SqlClient } from "effect/sql";
import { UtcTimestamp } from "../storage-codecs.js";

const countRow = Schema.Struct({
  kind: UsageKind,
  name: Schema.String,
  surface: UsageSurface,
  uses: Schema.Int,
  firstSeenAtUtc: UtcTimestamp,
  lastUsedAtUtc: Schema.NullOr(UtcTimestamp),
}).pipe(
  Schema.encodeKeys({
    kind: "Kind",
    name: "Name",
    surface: "Surface",
    uses: "Uses",
    firstSeenAtUtc: "FirstSeenAtUtc",
    lastUsedAtUtc: "LastUsedAtUtc",
  }),
);

/** One stored usage count. */
export type UsageCountRow = typeof countRow.Type;

const trackingRow = Schema.Struct({ enabledSinceUtc: UtcTimestamp }).pipe(
  Schema.encodeKeys({ enabledSinceUtc: "EnabledSinceUtc" }),
);

const encodeTimestamp = Schema.encodeEffect(UtcTimestamp);

/** Usage tracking reads and writes on the caller's transaction. */
export function usageRepository(sql: SqlClient.SqlClient) {
  const findTracking = SqlSchema.findOneOption({
    Request: Schema.Void,
    Result: trackingRow,
    execute: () => sql`SELECT EnabledSinceUtc FROM UsageTracking WHERE Id = 1`,
  });
  const listCounts = SqlSchema.findAll({
    Request: Schema.Void,
    Result: countRow,
    execute: () => sql`SELECT * FROM UsageCount ORDER BY Uses DESC, Kind, Name, Surface`,
  });

  /** Adds one event's uses to its count, creating the count when it is first seen. */
  const addEvent = Effect.fnUntraced(function* (event: UsageEvent, now: Temporal.Instant) {
    const at = yield* encodeTimestamp(now);
    const lastUsed = event.uses > 0 ? at : null;
    yield* sql`INSERT INTO UsageCount (Kind, Name, Surface, Uses, FirstSeenAtUtc, LastUsedAtUtc)
               VALUES (${event.kind}, ${event.name}, ${event.surface}, ${event.uses}, ${at}, ${lastUsed})
               ON CONFLICT (Kind, Name, Surface) DO UPDATE SET
                 Uses = Uses + excluded.Uses,
                 LastUsedAtUtc = COALESCE(excluded.LastUsedAtUtc, LastUsedAtUtc)`;
  });

  /** Starts tracking at `now`, or keeps the earlier start when it is already on. */
  const enable = Effect.fnUntraced(function* (now: Temporal.Instant) {
    const at = yield* encodeTimestamp(now);
    yield* sql`INSERT INTO UsageTracking (Id, EnabledSinceUtc) VALUES (1, ${at})
               ON CONFLICT (Id) DO NOTHING`;
  });

  return {
    /** When tracking was turned on, or none while it is off. */
    enabledSince: () =>
      findTracking(undefined).pipe(Effect.map(Option.map((row) => row.enabledSinceUtc))),
    /** Every count, most used first. */
    listCounts: () => listCounts(undefined),
    addEvent,
    enable,
    /** Stops tracking. The counts stay until they are cleared. */
    disable: () => sql`DELETE FROM UsageTracking`.pipe(Effect.asVoid),
    /** Deletes every count and restarts the tracking period at `now` when tracking is on. */
    clear: Effect.fnUntraced(function* (now: Temporal.Instant) {
      const at = yield* encodeTimestamp(now);
      yield* sql`DELETE FROM UsageCount`;
      yield* sql`UPDATE UsageTracking SET EnabledSinceUtc = ${at}`;
    }),
  };
}
