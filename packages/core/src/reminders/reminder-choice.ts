import { MetadataRuleError } from "../metadata/metadata-rule-error.js";

/** The largest offset an item can choose: 60 weeks, in minutes (§7.12). */
export const MAX_REMINDER_OFFSET_MINUTES = 60 * 7 * 24 * 60;

/** Whether an item may remind this many minutes before its due moment: 0 up to 60 weeks. */
export function isSupportedReminderOffset(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= 0 && minutes <= MAX_REMINDER_OFFSET_MINUTES;
}

/**
 * An item's reminder choice: the effective default, no reminder, or a whole
 * number of minutes before the due moment.
 */
export type ReminderChoice =
  | { readonly kind: "default" }
  | { readonly kind: "none" }
  | { readonly kind: "offset"; readonly minutes: number };

/** The choice of a new item, which follows the effective settings. */
export const DEFAULT_REMINDER: ReminderChoice = { kind: "default" };

/** Returns the choice unchanged when its offset is supported. */
export function validateReminderChoice(choice: ReminderChoice): ReminderChoice {
  if (choice.kind === "offset" && !isSupportedReminderOffset(choice.minutes)) {
    throw new MetadataRuleError("Choose a reminder offset from 0 minutes to 60 weeks.");
  }
  return choice;
}

/** Whether two choices remind in the same way. */
export function sameReminderChoice(left: ReminderChoice, right: ReminderChoice): boolean {
  if (left.kind !== right.kind) {
    return false;
  }
  return left.kind !== "offset" || left.minutes === (right as typeof left).minutes;
}
