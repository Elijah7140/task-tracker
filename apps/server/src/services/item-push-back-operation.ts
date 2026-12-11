import { pushBackOneDay, SettingsResolver } from "@task-tracker/core";
import { Effect } from "effect";
import type { SqlClient } from "effect/sql";
import { itemRepository } from "../db/repositories/item-repository.js";
import { settingsRepository } from "../db/repositories/settings-repository.js";
import { checkRules } from "./check-rules.js";
import { operationTime } from "./operation-time.js";
import { type UndoService, undoLabel } from "./undo-service.js";

/**
 * "Push back one day" (§7.14) as one undoable transaction. It validates the
 * latest stored row and moves only that item's floating dates to the next work
 * day in the global schedule (§6.3), so its
 * sub-items, repeat rule and series stay as they are.
 */
export function itemPushBackOperation(sql: SqlClient.SqlClient, undo: UndoService["Service"]) {
  const items = itemRepository(sql);
  const settings = settingsRepository(sql);

  const pushBack = Effect.fnUntraced(function* (id: string) {
    const item = yield* items.requireActive(id);
    const now = yield* operationTime;
    const schedule = SettingsResolver.resolveWorkSchedule(yield* settings.global());
    const moved = yield* checkRules(() => pushBackOneDay(item, now, schedule));
    yield* undo.capture(undoLabel("Push back", item.title), [
      { table: "TodoItem", where: sql`Id = ${item.id}` },
    ]);
    yield* items.updateDates(moved);
  }, undo.record);

  return { pushBackOneDay: pushBack };
}
