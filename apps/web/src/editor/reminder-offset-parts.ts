/** A unit an item's reminder offset is counted in (§7.12). */
export type ReminderUnit = "minutes" | "hours" | "days" | "weeks";

/** Minutes in one of each unit, largest first. */
const UNIT_MINUTES: ReadonlyArray<readonly [ReminderUnit, number]> = [
  ["weeks", 10080],
  ["days", 1440],
  ["hours", 60],
  ["minutes", 1],
];

/** The largest amount the amount list offers, in any unit. */
export const MAX_REMINDER_AMOUNT = 60;

/** An offset before the due moment as an amount of a unit, such as 2 hours. */
export interface ReminderOffsetParts {
  readonly amount: number;
  readonly unit: ReminderUnit;
}

/** The minutes in one of the unit. */
export function unitMinutes(unit: ReminderUnit): number {
  return UNIT_MINUTES.find(([name]) => name === unit)?.[1] ?? 1;
}

/**
 * Splits a positive offset into the largest unit that divides it evenly, so 120 minutes
 * reads as 2 hours and 90 minutes as 90 minutes.
 */
export function offsetParts(minutes: number): ReminderOffsetParts {
  const [unit, size] = UNIT_MINUTES.find(([, length]) => minutes % length === 0) ?? ["minutes", 1];
  return { amount: minutes / size, unit };
}

/** The offset in minutes that an amount of a unit names. */
export function offsetMinutes(parts: ReminderOffsetParts): number {
  return parts.amount * unitMinutes(parts.unit);
}
