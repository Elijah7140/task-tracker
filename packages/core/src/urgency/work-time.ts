import type { WorkSchedule } from "./work-schedule.js";

/** The instant the local day after `moment` starts, honoring zone transitions. */
function nextDayStart(moment: Temporal.ZonedDateTime): Temporal.ZonedDateTime {
  return moment.toPlainDate().add({ days: 1 }).toZonedDateTime(moment.timeZoneId);
}

/**
 * Nanoseconds between `from` and `to` that fall on the schedule's work days, in
 * `timeZone` (§6.3). Whole non-work days do not count, so on a Friday afternoon a
 * Monday deadline is about one day away. Counting stops once it exceeds `limit`,
 * which keeps far deadlines cheap: callers only compare the result to a threshold.
 */
export function workTimeBetween(
  from: Temporal.Instant,
  to: Temporal.Instant,
  timeZone: string,
  schedule: WorkSchedule,
  limit: bigint,
): bigint {
  const total = to.epochNanoseconds - from.epochNanoseconds;
  if (total <= 0n || schedule.coversEveryDay) {
    return total;
  }
  let counted = 0n;
  let cursor = from.toZonedDateTimeISO(timeZone);
  while (cursor.epochNanoseconds < to.epochNanoseconds && counted <= limit) {
    const dayEnd = nextDayStart(cursor).epochNanoseconds;
    const segmentEnd = dayEnd < to.epochNanoseconds ? dayEnd : to.epochNanoseconds;
    if (schedule.isWorkDay(cursor.toPlainDate())) {
      counted += segmentEnd - cursor.epochNanoseconds;
    }
    cursor = new Temporal.ZonedDateTime(segmentEnd, timeZone);
  }
  return counted;
}
