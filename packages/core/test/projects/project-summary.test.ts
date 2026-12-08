import { expect, it } from "@effect/vitest";
import {
  createProject,
  DEFAULT_WORK_SCHEDULE,
  overdueDateBound,
  summarizeProject,
  WorkSchedule,
} from "../../src/index.js";
import { earlier, now } from "../fixtures.js";

const project = createProject("billing", "Billing DB", earlier);
const noDates = { dueDate: null, dueTime: null };
const NO_COUNTS = { openTicketCount: 0, openTodoCount: 0 };

it("counts only the deadlines that have passed as overdue", () => {
  const today = Temporal.PlainDate.from("2026-11-13");
  const deadlines = [
    { ...noDates, dueDate: today.subtract({ days: 1 }) },
    { ...noDates, dueDate: today, dueTime: Temporal.PlainTime.from("11:59") },
    { ...noDates, dueDate: today, dueTime: Temporal.PlainTime.from("12:00") },
    { ...noDates, dueDate: today },
    noDates,
  ];

  const counts = { openTicketCount: 4, openTodoCount: 9 };

  const summary = summarizeProject(project, counts, deadlines, now, "UTC", DEFAULT_WORK_SCHEDULE);

  expect(summary).toEqual({ project, openTicketCount: 4, openTodoCount: 9, overdueCount: 2 });
});

it("counts a date-only item for today as overdue once the work day has ended", () => {
  const today = Temporal.PlainDate.from("2026-11-13");
  const deadlines = [{ ...noDates, dueDate: today }];
  const morningShift = new WorkSchedule(
    Temporal.PlainTime.from("06:00"),
    Temporal.PlainTime.from("11:00"),
    [1, 2, 3, 4, 5],
  );

  const summary = summarizeProject(project, NO_COUNTS, deadlines, now, "UTC", morningShift);

  expect(summary.overdueCount).toBe(1);
});

it("bounds overdue dates two local days after now in the given zone", () => {
  const lateEvening = Temporal.Instant.from("2026-11-13T23:30:00Z");

  const utc = overdueDateBound(lateEvening, "UTC");
  const auckland = overdueDateBound(lateEvening, "Pacific/Auckland");

  expect(utc.toString()).toBe("2026-11-15");
  expect(auckland.toString()).toBe("2026-11-16");
});
