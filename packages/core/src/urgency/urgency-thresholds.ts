import type { DurationTicks } from "../time/duration-ticks.js";
import { CALENDAR_DAY_SCHEDULE, type WorkSchedule } from "./work-schedule.js";

/**
 * Nonnegative urgency windows in TimeSpan ticks, with yellow clamped to at least red,
 * and the work schedule they count in (§6.3). Without a schedule, every day counts and
 * a date-only due date ends at midnight.
 */
export class UrgencyThresholds {
  readonly yellow: DurationTicks;

  constructor(
    yellow: DurationTicks,
    readonly red: DurationTicks,
    readonly schedule: WorkSchedule = CALENDAR_DAY_SCHEDULE,
  ) {
    if (yellow < 0n || red < 0n) {
      throw new RangeError("Urgency thresholds cannot be negative.");
    }
    this.yellow = yellow < red ? red : yellow;
  }
}
