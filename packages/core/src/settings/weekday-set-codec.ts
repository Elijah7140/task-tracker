import type { SettingCodec } from "./setting-codec.js";

/** ISO weekday numbers, Monday 1 to Sunday 7, as `Temporal.PlainDate.dayOfWeek` reports them. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

function isIsoWeekday(value: number): value is IsoWeekday {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

/** Sort and deduplicate weekdays, rejecting an empty set or a number outside 1–7. */
export function checkWeekdays(days: Iterable<number>): readonly IsoWeekday[] {
  const unique = [...new Set(days)].toSorted((left, right) => left - right);
  if (unique.length === 0 || !unique.every(isIsoWeekday)) {
    throw new SyntaxError("Expected one or more weekdays numbered 1 (Monday) to 7 (Sunday).");
  }
  return unique;
}

/**
 * Stores a non-empty set of ISO weekdays as comma-separated numbers in ascending
 * order, such as `1,2,3,4,5` for Monday to Friday (§6.5).
 */
export const weekdaySetCodec: SettingCodec<readonly IsoWeekday[]> = {
  parse(text) {
    const parts = text.split(",").map((part) => part.trim());
    if (!parts.every((part) => /^\d$/.test(part))) {
      throw new SyntaxError("Expected comma-separated weekday numbers.");
    }
    return checkWeekdays(parts.map(Number));
  },
  format: (days) => checkWeekdays(days).join(","),
};
