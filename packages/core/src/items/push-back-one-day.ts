import { MetadataRuleError } from "../metadata/metadata-rule-error.js";
import type { WorkSchedule } from "../urgency/work-schedule.js";
import { shiftItemDates } from "./recurrence/occurrence-dates.js";
import type { TodoItem } from "./todo-item.js";

/** Shown when a completed item is pushed back (§7.14). */
export const PUSH_BACK_COMPLETED = "Completed items cannot be pushed back.";

/** Shown when an item has no due date (§7.14). */
export const PUSH_BACK_UNDATED = "This item has no due date.";

/** Shown when adding a day would leave the supported calendar (§7.14). */
export const PUSH_BACK_OVERFLOW = "Pushing back would move a date outside the supported calendar.";

/** What decides whether an item can be pushed back. */
export interface PushBackEligibility {
  readonly isCompleted: boolean;
  readonly hasDates: boolean;
}

/** Why Push back one day is unavailable for an item, or null when it can move (§7.14). */
export function pushBackUnavailableReason({ isCompleted, hasDates }: PushBackEligibility) {
  if (isCompleted) {
    return PUSH_BACK_COMPLETED;
  }
  return hasDates ? null : PUSH_BACK_UNDATED;
}

/**
 * "Push back one day" (§7.14): moves the item's own due date to the next work
 * day after it in `schedule` (§6.3), keeping the due time, so Friday moves to
 * Monday under the default schedule. Sub-items, the repeat rule and the series
 * are left alone.
 */
export function pushBackOneDay(
  item: TodoItem,
  now: Temporal.Instant,
  schedule: WorkSchedule,
): TodoItem {
  const reason = pushBackUnavailableReason({
    isCompleted: item.completedAtUtc !== null,
    hasDates: item.dueDate !== null,
  });
  if (reason !== null) {
    throw new MetadataRuleError(reason);
  }
  const days = daysToNextWorkDay(item.dueDate!, schedule);
  return { ...shiftItemDates(item, days, PUSH_BACK_OVERFLOW), updatedAtUtc: now };
}

/** Days from `date` to the first later work day. A schedule always has one in the next week. */
function daysToNextWorkDay(date: Temporal.PlainDate, schedule: WorkSchedule): number {
  let days = 1;
  while (!schedule.isWorkDay(date.add({ days }))) {
    days += 1;
  }
  return days;
}
