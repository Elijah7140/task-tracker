import { expect, it } from "@effect/vitest";
import type { UsageEvent } from "@task-tracker/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { TestClock } from "effect/testing";
import { UndoService } from "../../../src/services/undo-service.js";
import { UsageService } from "../../../src/services/usage-service.js";
import { withSchema } from "./fixtures.js";

const startedAt = Temporal.Instant.from("2026-12-08T12:00:00Z");
const later = Temporal.Instant.from("2026-12-08T13:30:00Z");

const run = <A, E>(test: Effect.Effect<A, E, UsageService | UndoService | SqlClient.SqlClient>) =>
  test.pipe(Effect.provide(UsageService.layer), withSchema);

const pressed = (name: string, uses = 1): UsageEvent => ({
  kind: "control",
  name,
  surface: "main",
  uses,
});

/** Reads the stored counts through a fresh operation. */
const storedCounts = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql.withTransaction(
    sql`SELECT Kind, Name, Surface, Uses, FirstSeenAtUtc, LastUsedAtUtc FROM UsageCount ORDER BY Name`,
  );
});

it.effect("Recording while tracking is off stores nothing", () =>
  run(
    Effect.gen(function* () {
      const usage = yield* UsageService;

      const result = yield* usage.record([pressed("history-undo")]);

      expect(result).toEqual({ enabled: false });
      expect(yield* storedCounts).toEqual([]);
    }),
  ),
);

it.effect("Recorded uses add up and a shown control keeps its last use", () =>
  run(
    Effect.gen(function* () {
      const usage = yield* UsageService;
      yield* TestClock.setTime(startedAt.epochMilliseconds);
      yield* usage.setEnabled(true);
      yield* usage.record([pressed("history-undo", 2), pressed("history-redo", 0)]);
      yield* TestClock.setTime(later.epochMilliseconds);

      const result = yield* usage.record([pressed("history-undo", 3), pressed("history-redo", 0)]);

      expect(result).toEqual({ enabled: true });
      expect(yield* storedCounts).toEqual([
        {
          Kind: "control",
          Name: "history-redo",
          Surface: "main",
          Uses: 0,
          FirstSeenAtUtc: "2026-12-08 12:00:00",
          LastUsedAtUtc: null,
        },
        {
          Kind: "control",
          Name: "history-undo",
          Surface: "main",
          Uses: 5,
          FirstSeenAtUtc: "2026-12-08 12:00:00",
          LastUsedAtUtc: "2026-12-08 13:30:00",
        },
      ]);
    }),
  ),
);

it.effect("The report lists counts most used first with the tracking start", () =>
  run(
    Effect.gen(function* () {
      const usage = yield* UsageService;
      yield* TestClock.setTime(startedAt.epochMilliseconds);
      yield* usage.setEnabled(true);
      yield* TestClock.setTime(later.epochMilliseconds);
      yield* usage.setEnabled(true);
      yield* usage.record([pressed("a", 1), pressed("b", 4)]);

      const report = yield* usage.report();

      expect(report.enabledSince?.toString()).toBe(startedAt.toString());
      expect(report.counts.map((count) => [count.name, count.uses])).toEqual([
        ["b", 4],
        ["a", 1],
      ]);
    }),
  ),
);

it.effect("Turning tracking off keeps the counts and clearing deletes them", () =>
  run(
    Effect.gen(function* () {
      const usage = yield* UsageService;
      yield* TestClock.setTime(startedAt.epochMilliseconds);
      yield* usage.setEnabled(true);
      yield* usage.record([pressed("a")]);

      yield* usage.setEnabled(false);
      const afterOff = yield* usage.report();
      yield* usage.clear();
      const afterClear = yield* usage.report();

      expect(afterOff.enabledSince).toBeNull();
      expect(afterOff.counts).toHaveLength(1);
      expect(afterClear.counts).toEqual([]);
    }),
  ),
);

it.effect("Clearing while tracking is on restarts the tracking period", () =>
  run(
    Effect.gen(function* () {
      const usage = yield* UsageService;
      yield* TestClock.setTime(startedAt.epochMilliseconds);
      yield* usage.setEnabled(true);
      yield* TestClock.setTime(later.epochMilliseconds);

      yield* usage.clear();

      expect((yield* usage.report()).enabledSince?.toString()).toBe(later.toString());
    }),
  ),
);

it.effect("Usage writes record no undo step", () =>
  run(
    Effect.gen(function* () {
      const usage = yield* UsageService;
      const undo = yield* UndoService;

      yield* usage.setEnabled(true);
      yield* usage.record([pressed("a")]);
      yield* usage.clear();

      expect(yield* undo.status()).toMatchObject({ undo: null, redo: null });
    }),
  ),
);
