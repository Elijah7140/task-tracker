import { MetadataRuleError } from "../metadata/metadata-rule-error.js";
import type { IsoWeekday } from "../settings/weekday-set-codec.js";

const lastTickOfDay = Temporal.PlainTime.from("23:59:59.9999999");
const everyDay: readonly IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];

/**
 * The user's work day (§6.3, §6.5): its start and end wall times and the weekdays
 * that are work days. A date-only due date is due at `end`, and urgency lead times
 * count only time that falls on work days.
 */
export class WorkSchedule {
  readonly days: readonly IsoWeekday[];

  constructor(
    readonly start: Temporal.PlainTime,
    readonly end: Temporal.PlainTime,
    days: readonly IsoWeekday[],
  ) {
    this.days = days.length === 0 ? everyDay : days;
  }

  /** Whether `date` falls on one of the work days. */
  isWorkDay(date: Temporal.PlainDate): boolean {
    return this.days.includes(date.dayOfWeek as IsoWeekday);
  }

  /** Whether every weekday is a work day, so lead times count calendar time. */
  get coversEveryDay(): boolean {
    return this.days.length === everyDay.length;
  }
}

/** The application default: 7:00 AM to 4:00 PM, Monday to Friday. */
export const DEFAULT_WORK_SCHEDULE = new WorkSchedule(
  Temporal.PlainTime.from("07:00"),
  Temporal.PlainTime.from("16:00"),
  [1, 2, 3, 4, 5],
);

/**
 * A schedule without work-day rules: every day counts and a date-only due date is
 * due at the last tick of its day. Tests and callers that judge plain calendar
 * time use it.
 */
export const CALENDAR_DAY_SCHEDULE = new WorkSchedule(
  Temporal.PlainTime.from("00:00"),
  lastTickOfDay,
  everyDay,
);

/** Check that a work day ends after it starts. Saving a schedule enforces this. */
export function validateWorkSchedule(schedule: WorkSchedule): void {
  if (Temporal.PlainTime.compare(schedule.end, schedule.start) <= 0) {
    throw new MetadataRuleError("The work day must end after it starts.");
  }
}
