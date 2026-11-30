import { addDays, dayOfWeek, isoDateToUtcMillis } from "../calendar/calendar-dates.js";

const FRIDAY = 5;
const DAYS_PER_WEEK = 7;

/** How many Fridays the Set due date submenu offers. */
export const FRIDAY_CHOICES = 4;

/**
 * The next `count` Fridays as `YYYY-MM-DD` dates, starting with `today` when
 * today is a Friday.
 */
export function nextFridays(today: string, count = FRIDAY_CHOICES): ReadonlyArray<string> {
  const first = addDays(today, (FRIDAY - dayOfWeek(today) + DAYS_PER_WEEK) % DAYS_PER_WEEK);
  return Array.from({ length: count }, (_, week) => addDays(first, week * DAYS_PER_WEEK));
}

/** Names a Friday choice such as "Fri, Dec 4", adding "(today)" for today's date. */
export function fridayChoiceLabel(date: string, today: string, locale?: string): string {
  const label = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(isoDateToUtcMillis(date));
  return date === today ? `${label} (today)` : label;
}
