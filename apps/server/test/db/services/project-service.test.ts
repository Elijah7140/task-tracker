import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { TestClock } from "effect/testing";
import { FolderService } from "../../../src/services/folder-service.js";
import { ProjectService } from "../../../src/services/project-service.js";
import type { UndoService } from "../../../src/services/undo-service.js";
import { roundTrip } from "./undo-round-trip.js";
import {
  childItemId,
  itemId,
  readItems,
  seedItem,
  setAutoComplete,
  timestamp,
  withSchema,
} from "./fixtures.js";

const withServices = <A, E>(
  test: Effect.Effect<A, E, ProjectService | FolderService | SqlClient.SqlClient | UndoService>,
) =>
  test.pipe(
    Effect.provide(ProjectService.layer("UTC")),
    Effect.provide(FolderService.layer),
    withSchema,
  );

it.effect("Restoring a project reopens a completed parent with an open child", () =>
  withServices(
    Effect.gen(function* () {
      const projects = yield* ProjectService;
      const project = yield* projects.create("Project");
      yield* setAutoComplete(false);
      yield* seedItem(project.id, { Id: itemId, CompletedAtUtc: timestamp });
      yield* seedItem(project.id, { Id: childItemId, ParentItemId: itemId });
      const batch = yield* projects.delete(project.id);
      yield* setAutoComplete(true);

      yield* projects.restore(batch);
      const rows = yield* readItems();

      expect(rows[0]).toMatchObject({ Id: itemId, CompletedAtUtc: null, DeletedAtUtc: null });
    }),
  ),
);

it.effect("Project creation, rename and reorder persist across operations", () =>
  withServices(
    Effect.gen(function* () {
      const projects = yield* ProjectService;
      const first = yield* projects.create("First");
      const second = yield* projects.create("Second");

      yield* projects.rename(first.id.toLowerCase(), " Renamed ");
      yield* projects.reorder([second.id, first.id]);
      const saved = yield* projects.list();

      expect(saved.map(({ project }) => project.id)).toEqual([second.id, first.id]);
      expect(saved[1]?.project.name).toBe("Renamed");
      expect(first.id).toMatch(
        /^[0-9A-F]{8}-[0-9A-F]{4}-7[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/,
      );
    }),
  ),
);

it.effect("Project summaries list by name when the project order is alphabetical", () =>
  withServices(
    Effect.gen(function* () {
      const projects = yield* ProjectService;
      const sql = yield* SqlClient.SqlClient;
      yield* projects.create("PCA.Common");
      yield* projects.create("ClockTower");
      yield* projects.create("billing");
      yield* sql.withTransaction(
        sql`INSERT INTO GlobalSetting (Key, Value) VALUES ('projectSortOrder', 'Alphabetical')`,
      );

      const listed = yield* projects.list();

      expect(listed.map(({ project }) => project.name)).toEqual([
        "billing",
        "ClockTower",
        "PCA.Common",
      ]);
    }),
  ),
);

it.effect(
  "Deleting a project stamps its folders and items in one batch and restores them together",
  () =>
    withServices(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const projects = yield* ProjectService;
        const folders = yield* FolderService;
        const project = yield* projects.create("Project");
        const folder = yield* folders.create(project.id, null, "Folder");
        yield* seedItem(project.id, { Id: itemId, FolderId: folder.id });

        const batch = yield* projects.delete(project.id);
        const deleted = yield* sql.withTransaction(sql`SELECT DeletionBatchId FROM Project
      UNION ALL SELECT DeletionBatchId FROM Folder UNION ALL SELECT DeletionBatchId FROM TodoItem`);
        expect(deleted).toEqual(Array.from({ length: 3 }, () => ({ DeletionBatchId: batch })));
        expect(yield* projects.list()).toEqual([]);

        yield* projects.restore(batch);
        const snapshot = yield* projects.loadWorkspace(project.id);
        const items = yield* readItems();

        expect(snapshot.folders.all.map((row) => row.id)).toEqual([folder.id]);
        expect(items).toMatchObject([{ Id: itemId, DeletedAtUtc: null, DeletionBatchId: null }]);
      }),
    ),
);

it.effect("Project summaries count open and overdue items", () =>
  withServices(
    Effect.gen(function* () {
      const projects = yield* ProjectService;
      const project = yield* projects.create("Project");
      yield* seedItem(project.id, { Id: itemId, DueDate: "2026-11-12" });
      yield* seedItem(project.id, { Id: childItemId, CompletedAtUtc: timestamp });
      yield* TestClock.setTime(Temporal.Instant.from("2026-11-13T12:00:00Z").epochMilliseconds);

      const summaries = yield* projects.list();

      expect(summaries).toMatchObject([
        { project: { id: project.id }, openTodoCount: 1, overdueCount: 1 },
      ]);
    }),
  ),
);

it.effect("Project summaries count every open ticket and only top-level open ToDos", () =>
  withServices(
    Effect.gen(function* () {
      const projects = yield* ProjectService;
      const project = yield* projects.create("Project");
      const id = (suffix: string) => `019A0000-0000-7000-8000-0000000000${suffix}`;
      const ticket = { ItemKind: "Ticket" as const, TicketNumber: "JIRA-1" };
      yield* seedItem(project.id, { Id: id("C1") });
      yield* seedItem(project.id, { Id: id("C2"), ParentItemId: id("C1") });
      yield* seedItem(project.id, { Id: id("C3"), ParentItemId: id("C1"), ...ticket });
      yield* seedItem(project.id, { Id: id("C4"), ...ticket });
      yield* seedItem(project.id, { Id: id("C5"), ParentItemId: id("C4") });
      yield* seedItem(project.id, { Id: id("C6"), ...ticket, CompletedAtUtc: timestamp });
      yield* seedItem(project.id, { Id: id("C7"), CompletedAtUtc: timestamp });

      const summaries = yield* projects.list();

      expect(summaries).toMatchObject([{ openTicketCount: 2, openTodoCount: 1 }]);
    }),
  ),
);

it.effect(
  "Project summaries count each project apart and skip deadlines that have not passed",
  () =>
    withServices(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const projects = yield* ProjectService;
        const first = yield* projects.create("First");
        const second = yield* projects.create("Second");
        const empty = yield* projects.create("Empty");
        type Dates = Omit<Parameters<typeof seedItem>[1], "Id">;
        const seed = (projectId: string, suffix: string, fields: Dates) =>
          seedItem(projectId, { Id: `019A0000-0000-7000-8000-0000000000${suffix}`, ...fields });
        yield* seed(first.id, "A1", { DueDate: "2026-11-13", DueTime: "11:59:00" });
        yield* seed(first.id, "A2", { DueDate: "2026-11-13", DueTime: "12:00:00" });
        yield* seed(first.id, "A3", { DueDate: "2026-11-13" });
        yield* seed(first.id, "A4", { DueDate: "2027-01-01" });
        yield* seed(first.id, "A5", { DueDate: "2026-11-01", CompletedAtUtc: timestamp });
        yield* seed(second.id, "B1", { DueDate: "2026-11-13", DueTime: "08:00:00" });
        yield* seed(second.id, "B2", { DueDate: "2026-11-01" });
        yield* sql`UPDATE TodoItem SET DeletedAtUtc = ${timestamp}
        WHERE Id = '019A0000-0000-7000-8000-0000000000B2'`;
        yield* TestClock.setTime(Temporal.Instant.from("2026-11-13T12:00:00Z").epochMilliseconds);

        const summaries = yield* projects.list();

        expect(summaries).toMatchObject([
          { project: { id: first.id }, openTodoCount: 4, overdueCount: 1 },
          { project: { id: second.id }, openTodoCount: 1, overdueCount: 1 },
          { project: { id: empty.id }, openTodoCount: 0, overdueCount: 0 },
        ]);
      }),
    ),
);

it.effect("Project summaries resolve deadlines in the server time zone", () =>
  Effect.gen(function* () {
    const projects = yield* ProjectService;
    const project = yield* projects.create("Project");
    yield* seedItem(project.id, { Id: itemId, DueDate: "2026-11-14", DueTime: "09:00:00" });
    yield* TestClock.setTime(Temporal.Instant.from("2026-11-13T21:00:00Z").epochMilliseconds);

    const summaries = yield* projects.list();

    expect(summaries).toMatchObject([{ openTodoCount: 1, overdueCount: 1 }]);
  }).pipe(
    Effect.provide(ProjectService.layer("Pacific/Auckland")),
    Effect.provide(FolderService.layer),
    withSchema,
  ),
);

it.effect("A failed completion write rolls back the entire project restore", () =>
  withServices(
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const projects = yield* ProjectService;
      const folders = yield* FolderService;
      const project = yield* projects.create("Project");
      const folder = yield* folders.create(project.id, null, "Folder");
      yield* seedItem(project.id, { Id: itemId, FolderId: folder.id, CompletedAtUtc: timestamp });
      yield* seedItem(project.id, { Id: childItemId, FolderId: folder.id, ParentItemId: itemId });
      const batch = yield* projects.delete(project.id);
      yield* sql`CREATE TRIGGER fail_completion BEFORE UPDATE OF CompletedAtUtc ON TodoItem
      BEGIN SELECT RAISE(ABORT, 'completion write failed'); END`;

      const error = yield* Effect.flip(projects.restore(batch));
      const items = yield* readItems();

      expect(error.message).toContain("completion write failed");
      expect(yield* projects.list()).toEqual([]);
      expect(yield* sql.withTransaction(sql`SELECT DeletionBatchId FROM Folder`)).toEqual([
        { DeletionBatchId: batch },
      ]);
      expect(items).toMatchObject([
        { Id: itemId, DeletionBatchId: batch, CompletedAtUtc: timestamp },
        { Id: childItemId, DeletionBatchId: batch },
      ]);
    }),
  ),
);

it.effect("Changing a project icon is one undo step and an invalid key changes nothing", () =>
  withServices(
    Effect.gen(function* () {
      const projects = yield* ProjectService;
      const project = yield* projects.create("Billing DB");

      const { label, after, undone } = yield* roundTrip(projects.setIcon(project.id, "database"), [
        "Project",
      ]);
      const refused = yield* Effect.flip(projects.setIcon(project.id, "Not A Key"));
      const [listed] = yield* projects.list();

      expect(label).toBe("Change icon of 'Billing DB'");
      expect(after[0]![0]!["IconKey"]).toBe("database");
      expect(undone[0]![0]!["IconKey"]).toBeNull();
      expect(refused.message).toBe("Icon must be a short lowercase name such as 'database'.");
      expect(listed?.project.iconKey).toBe("database");
    }),
  ),
);
