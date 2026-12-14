import { expect, it } from "@effect/vitest";
import {
  builtInPriorityLevels,
  MetadataRuleError,
  recurrenceRule,
  type ItemEdit,
  type TicketDetailInput,
} from "@task-tracker/core";
import { Effect, Layer } from "effect";
import { SqlClient } from "effect/sql";
import { TestClock } from "effect/testing";
import { FieldService } from "../../../src/services/field-service.js";
import type { ItemAddInput } from "../../../src/services/item-add-operation.js";
import { ItemService } from "../../../src/services/item-service.js";
import { ProjectService } from "../../../src/services/project-service.js";
import { TicketListService } from "../../../src/services/ticket-list-service.js";
import { withSchema } from "./fixtures.js";
import { roundTrip, snapshotTables } from "./undo-round-trip.js";

/** `ItemService.convertToTicket`: the item menu's "Convert to ticket…" (§7.19). */

const highId = builtInPriorityLevels[1].id;
const queuedStatusId = "019A0000-0000-7000-8000-000000000201";
const due = Temporal.PlainDate.from("2026-11-27");

const services = Layer.mergeAll(
  ProjectService.layer("UTC"),
  ItemService.layer("UTC"),
  FieldService.layer,
  TicketListService.layer,
);

const fields = (overrides: Partial<ItemEdit> = {}): ItemEdit => ({
  title: "Call Melissa",
  description: null,
  ticketNumber: null,
  priorityLevelId: null,
  dueDate: null,
  dueTime: null,
  ...overrides,
});

const noTicketFields: TicketDetailInput = {
  requestorId: null,
  applicationId: null,
  moduleId: null,
  interfaceId: null,
  dispatchedToId: null,
  pendingPersonId: null,
  ticketTypeId: null,
  parentTicketNumber: null,
};

const setup = Effect.gen(function* () {
  yield* TestClock.setTime(Temporal.Instant.from("2026-11-20T12:00:00Z").epochMilliseconds);
  const project = yield* (yield* ProjectService).create("ClockTower");
  const items = yield* ItemService;
  const input = (overrides: Partial<ItemAddInput>): ItemAddInput => ({
    projectId: project.id,
    folderId: null,
    parentItemId: null,
    kind: "Todo",
    fields: fields(),
    customValues: [],
    ticket: null,
    ...overrides,
  });
  return { project, items, input };
});

const readRow = (id: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    return yield* sql.withTransaction(
      sql`SELECT item.ItemKind, item.Title, item.Description, item.Notes, item.TicketNumber,
            item.TicketRank, item.StatusId, item.PriorityLevelId, item.DueDate,
            detail.InterfaceId, detail.ModuleId, detail.ParentTicketNumber,
            (SELECT COUNT(*) FROM ItemFieldValue WHERE ItemId = item.Id) AS ValueCount
          FROM TodoItem AS item LEFT JOIN TicketDetail AS detail ON detail.ItemId = item.Id
          WHERE item.Id = ${id}`,
    );
  });

it.effect("Converts a ToDo to a ranked ticket with its fields as one undo step", () =>
  withSchema(
    Effect.gen(function* () {
      const { items, input } = yield* setup;
      const lists = yield* TicketListService;
      const app = yield* lists.add("Application", null, "ClockTower");
      const module = yield* lists.add("Module", app.id, "Train");
      const iface = yield* lists.add("Interface", module.id, "Conversion");
      const field = yield* (yield* FieldService).create("Site", "Text", null);
      const todo = yield* items.add(
        input({
          fields: { ...fields({ dueDate: due }), notes: "Old notes", statusId: queuedStatusId },
          customValues: [{ fieldDefinitionId: field.id, textValue: "Mill" }],
        }),
      );
      const convert = items.convertToTicket({
        itemId: todo.id,
        fields: {
          ...fields({ title: "Summary", description: "Detail", ticketNumber: " 385405 " }),
          priorityLevelId: highId,
          dueDate: due,
          notes: "Old notes",
        },
        ticket: { ...noTicketFields, interfaceId: iface.id, parentTicketNumber: "385400" },
      });

      const tables = ["TodoItem", "TicketDetail", "ItemFieldValue"] as const;
      const { label, before, after, undone, redone } = yield* roundTrip(convert, tables);
      const saved = yield* readRow(todo.id);

      expect(label).toBe("Convert to ticket 'Call Melissa'");
      expect(saved).toEqual([
        {
          ItemKind: "Ticket",
          Title: "Summary",
          Description: "Detail",
          Notes: "Old notes",
          TicketNumber: "385405",
          TicketRank: 0,
          StatusId: queuedStatusId,
          PriorityLevelId: highId,
          DueDate: "2026-11-27",
          InterfaceId: iface.id,
          ModuleId: module.id,
          ParentTicketNumber: "385400",
          ValueCount: 0,
        },
      ]);
      expect(undone).toEqual(before);
      expect(redone).toEqual(after);
    }).pipe(Effect.provide(services)),
  ),
);

it.effect("Stops a repeating ToDo repeating when it becomes a ticket", () =>
  withSchema(
    Effect.gen(function* () {
      const { items, input } = yield* setup;
      const todo = yield* items.add(input({ fields: fields({ dueDate: due }) }));
      yield* items.edit(todo.id, {
        ...fields({ dueDate: due }),
        recurrence: recurrenceRule("Daily"),
      });

      const ticket = yield* items.convertToTicket({
        itemId: todo.id,
        fields: { ...fields({ ticketNumber: "1", dueDate: due }), notes: null },
        ticket: noTicketFields,
      });

      expect(ticket).toMatchObject({ kind: "Ticket", recurrence: null });
    }).pipe(Effect.provide(services)),
  ),
);

it.effect("Refuses an item that is already a ticket and a missing number", () =>
  withSchema(
    Effect.gen(function* () {
      const { items, input } = yield* setup;
      const todo = yield* items.add(input({}));
      const ticket = yield* items.add(
        input({ kind: "Ticket", fields: fields({ ticketNumber: "1" }) }),
      );
      const before = yield* snapshotTables(["TodoItem", "TicketDetail"]);
      const convert = (itemId: string, ticketNumber: string | null) =>
        Effect.flip(
          items.convertToTicket({
            itemId,
            fields: { ...fields({ ticketNumber }), notes: null },
            ticket: noTicketFields,
          }),
        );

      const unnumbered = yield* convert(todo.id, null);
      const already = yield* convert(ticket.id, "2");

      expect(unnumbered).toEqual(new MetadataRuleError("A ticket needs a ticket number."));
      expect(already).toEqual(new MetadataRuleError("Only a ToDo can be converted to a ticket."));
      expect(yield* snapshotTables(["TodoItem", "TicketDetail"])).toEqual(before);
    }).pipe(Effect.provide(services)),
  ),
);
