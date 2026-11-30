import { expect, it } from "@effect/vitest";
import { EntityMissing, MetadataRuleError, recurrenceRule } from "@task-tracker/core";
import { Effect } from "effect";
import type { SqlClient } from "effect/sql";
import { TestClock } from "effect/testing";
import { UndoService } from "../../../src/services/undo-service.js";
import { readItems } from "./fixtures.js";
import { editFields, type SearchServices, withSearchServices } from "./search-fixtures.js";

const due = Temporal.PlainDate.from("2026-11-10");
const friday = Temporal.PlainDate.from("2026-12-04");
const dueTime = Temporal.PlainTime.from("15:30");

interface StoredDates {
  readonly DueDate: string | null;
  readonly DueTime: string | null;
  readonly RecurrenceFrequency: number | null;
  readonly UpdatedAtUtc: string;
}

const setup = (svc: SearchServices) =>
  Effect.gen(function* () {
    yield* TestClock.setTime(Temporal.Instant.from("2026-11-13T12:00:00Z").epochMilliseconds);
    const project = yield* svc.projects.create("Project");
    const create = (title: string, parentId: string | null = null) =>
      svc.items.create(project.id, null, parentId, title);
    const read = (itemId: string) =>
      svc.sql<StoredDates>`SELECT DueDate, DueTime, RecurrenceFrequency, UpdatedAtUtc
        FROM TodoItem WHERE Id = ${itemId}`.pipe(
        svc.sql.withTransaction,
        Effect.map((rows) => rows[0]!),
      );
    return { projectId: project.id, create, read, undo: yield* UndoService };
  });

type World = Effect.Success<ReturnType<typeof setup>>;

const test = (
  name: string,
  body: (
    svc: SearchServices,
    world: World,
  ) => Effect.Effect<void, unknown, SqlClient.SqlClient | UndoService>,
) =>
  it.effect(name, () =>
    withSearchServices((svc) => Effect.flatMap(setup(svc), (world) => body(svc, world))),
  );

test("Set due date moves only the item's date and keeps its time and repeat rule", (svc, world) =>
  Effect.gen(function* () {
    const parent = yield* world.create("Report");
    const child = yield* world.create("Child", parent.id);
    const rule = recurrenceRule("Daily", {});
    yield* svc.items.edit(
      parent.id,
      editFields("Report", { dueDate: due, dueTime, recurrence: rule }),
    );
    yield* svc.items.edit(child.id, editFields("Child", { dueDate: due }));
    yield* TestClock.adjust("1 minute");

    yield* svc.items.setDueDate(parent.id, friday);

    expect(yield* world.read(parent.id)).toMatchObject({
      DueDate: "2026-12-04",
      DueTime: "15:30:00",
      RecurrenceFrequency: 1,
      UpdatedAtUtc: "2026-11-13 12:01:00",
    });
    expect((yield* world.read(child.id)).DueDate).toBe("2026-11-10");
    expect((yield* world.undo.status()).undo).toBe("Set due date of 'Report'");

    yield* world.undo.apply("undo");

    expect((yield* world.read(parent.id)).DueDate).toBe("2026-11-10");
  }));

test("Set due date gives an undated item the chosen day", (svc, world) =>
  Effect.gen(function* () {
    const item = yield* world.create("Undated");

    yield* svc.items.setDueDate(item.id, friday);

    expect(yield* world.read(item.id)).toMatchObject({ DueDate: "2026-12-04", DueTime: null });
  }));

test("Set due date refuses completed and deleted items without saving", (svc, world) =>
  Effect.gen(function* () {
    const completed = yield* world.create("Completed");
    const deleted = yield* world.create("Deleted");
    yield* svc.items.edit(completed.id, editFields("Completed", { dueDate: due }));
    yield* svc.items.setCompleted(world.projectId, null, completed.id, true);
    yield* svc.items.delete(world.projectId, null, deleted.id);
    const before = yield* readItems();

    const failures = yield* Effect.forEach([completed, deleted], (item) =>
      Effect.flip(svc.items.setDueDate(item.id, friday)),
    );

    expect(failures).toEqual([
      new MetadataRuleError("Completed items cannot be rescheduled."),
      new EntityMissing("Item"),
    ]);
    expect(yield* readItems()).toEqual(before);
  }));
