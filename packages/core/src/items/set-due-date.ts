import { MetadataRuleError } from "../metadata/metadata-rule-error.js";
import { isSupportedDate } from "./recurrence/recurrence-calculator.js";
import type { TodoItem } from "./todo-item.js";

/** Shown when a completed item is given a new due date from a row menu. */
export const SET_DUE_DATE_COMPLETED = "Completed items cannot be rescheduled.";

/** Shown when the chosen date lies outside the supported calendar. */
export const SET_DUE_DATE_UNSUPPORTED = "The chosen date is outside the supported calendar.";

/**
 * "Set due date" from a row menu: moves an open item's own due date to `dueDate`
 * and keeps its due time. An undated item gets the date with no time. Sub-items,
 * the repeat rule and the series stay as they are, as with Push back (§7.14).
 */
export function setDueDate(
  item: TodoItem,
  dueDate: Temporal.PlainDate,
  now: Temporal.Instant,
): TodoItem {
  if (item.completedAtUtc !== null) {
    throw new MetadataRuleError(SET_DUE_DATE_COMPLETED);
  }
  if (!isSupportedDate(dueDate)) {
    throw new MetadataRuleError(SET_DUE_DATE_UNSUPPORTED);
  }
  return { ...item, dueDate, updatedAtUtc: now };
}
