import type { GlobalSettings, WorkSchedule } from "@task-tracker/contracts";
import { displayTime, normalizeTime } from "./reminder-settings-draft.js";

type Schedule = typeof WorkSchedule.Type;

/** The work day of a database that stores none: 7:00 AM to 4:00 PM, Monday to Friday (§6.5). */
export const DEFAULT_WORK_SCHEDULE: Schedule = {
  start: "07:00:00",
  end: "16:00:00",
  days: [1, 2, 3, 4, 5],
};

/** The weekdays in the order the form lists them, Monday first, with ISO numbers. */
export const WEEKDAYS = [
  { day: 1, label: "Mon", name: "Monday" },
  { day: 2, label: "Tue", name: "Tuesday" },
  { day: 3, label: "Wed", name: "Wednesday" },
  { day: 4, label: "Thu", name: "Thursday" },
  { day: 5, label: "Fri", name: "Friday" },
  { day: 6, label: "Sat", name: "Saturday" },
  { day: 7, label: "Sun", name: "Sunday" },
] as const;

/** The work day fields of the settings form: time box text and the chosen weekdays. */
export interface WorkDayDraft {
  readonly start: string;
  readonly end: string;
  readonly days: readonly number[];
}

/** The saved work day, the default for a server that sent none. */
export function workScheduleOf(settings: typeof GlobalSettings.Type): Schedule {
  return settings.workSchedule ?? DEFAULT_WORK_SCHEDULE;
}

/** The form fields for a saved work day. */
export function workDayDraftFrom(schedule: Schedule): WorkDayDraft {
  return {
    start: displayTime(schedule.start),
    end: displayTime(schedule.end),
    days: schedule.days,
  };
}

/** Why the work day fields cannot save, or null when they can. */
export function workDayError(draft: WorkDayDraft): string | null {
  const start = normalizeTime(draft.start);
  const end = normalizeTime(draft.end);
  if (start === null || end === null) {
    return "Choose when the work day starts and ends.";
  }
  if (end <= start) {
    return "The work day must end after it starts.";
  }
  return draft.days.length === 0 ? "Choose at least one work day." : null;
}

/** The work day the fields would save, or null while they are invalid. */
export function workScheduleFrom(draft: WorkDayDraft): Schedule | null {
  const start = normalizeTime(draft.start);
  const end = normalizeTime(draft.end);
  if (start === null || end === null || workDayError(draft) !== null) {
    return null;
  }
  return { start, end, days: draft.days.toSorted((left, right) => left - right) };
}

/** Whether two work days are the same. */
export function sameWorkSchedule(left: Schedule, right: Schedule): boolean {
  return (
    normalizeTime(left.start) === normalizeTime(right.start) &&
    normalizeTime(left.end) === normalizeTime(right.end) &&
    left.days.length === right.days.length &&
    left.days.every((day) => right.days.includes(day))
  );
}

/** The weekdays with `day` turned on or off. */
export function toggleWorkday(days: readonly number[], day: number, on: boolean): number[] {
  const others = days.filter((other) => other !== day);
  return on ? [...others, day].toSorted((left, right) => left - right) : others;
}
