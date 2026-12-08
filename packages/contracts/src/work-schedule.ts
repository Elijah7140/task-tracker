import { Schema } from "effect";
import { IsoTime } from "./iso-date-time.js";

/** An ISO weekday, Monday 1 to Sunday 7. */
export const IsoWeekday = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 7 }));

/**
 * The global work day (§6.3, §6.5): start and end as `HH:mm:ss` and the work weekdays.
 * A date-only item is due at the end time, and urgency lead times count only work days.
 */
export const WorkSchedule = Schema.Struct({
  start: IsoTime,
  end: IsoTime,
  days: Schema.Array(IsoWeekday).check(Schema.isMinLength(1)),
});
