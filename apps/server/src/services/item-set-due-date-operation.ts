import { setDueDate } from "@task-tracker/core";
import { Effect } from "effect";
import type { SqlClient } from "effect/sql";
import { itemRepository } from "../db/repositories/item-repository.js";
import { checkRules } from "./check-rules.js";
import { operationTime } from "./operation-time.js";
import { type UndoService, undoLabel } from "./undo-service.js";

/**
 * "Set due date" from a row menu as one undoable transaction. It validates the
 * latest stored row and changes only that item's due date, keeping its time,
 * sub-items, repeat rule and series.
 */
export function itemSetDueDateOperation(sql: SqlClient.SqlClient, undo: UndoService["Service"]) {
  const items = itemRepository(sql);

  const setItemDueDate = Effect.fnUntraced(function* (id: string, dueDate: Temporal.PlainDate) {
    const item = yield* items.requireActive(id);
    const now = yield* operationTime;
    const moved = yield* checkRules(() => setDueDate(item, dueDate, now));
    yield* undo.capture(undoLabel("Set due date of", item.title), [
      { table: "TodoItem", where: sql`Id = ${item.id}` },
    ]);
    yield* items.updateDates(moved);
  }, undo.record);

  return { setDueDate: setItemDueDate };
}
