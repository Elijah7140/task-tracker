import { describe, expect, it } from "@effect/vitest";
import {
  CALENDAR_DAY_SCHEDULE,
  DEFAULT_WORK_SCHEDULE,
  FloatingTime,
  MetadataRuleError,
  pushBackOneDay,
  pushBackUnavailableReason,
  RecurrenceWeekday,
  recurrenceRule,
  WorkSchedule,
} from "../../src/index.js";
import { earlier, item, now } from "../fixtures.js";

const date = (value: string) => Temporal.PlainDate.from(value);

describe("push back eligibility", () => {
  it.each([
    [false, true, null],
    [false, false, "This item has no due date."],
    [true, true, "Completed items cannot be pushed back."],
    [true, false, "Completed items cannot be pushed back."],
  ])(
    "Completed %s with dates %s explains why the item cannot move",
    (completed, hasDates, reason) => {
      const result = pushBackUnavailableReason({ isCompleted: completed, hasDates });

      expect(result).toBe(reason);
    },
  );
});

describe("pushing an item back one day", () => {
  it("Moves the due date and keeps its time, counting from the item's own date", () => {
    const overdue = item("task", {
      dueDate: date("2026-11-10"),
      dueTime: Temporal.PlainTime.from("15:30"),
    });

    const moved = pushBackOneDay(overdue, now, CALENDAR_DAY_SCHEDULE);

    expect(moved.dueDate).toEqual(date("2026-11-11"));
    expect(moved.dueTime).toEqual(Temporal.PlainTime.from("15:30"));
    expect(moved.updatedAtUtc).toEqual(now);
  });

  it.each([
    ["2026-01-31", "2026-02-01"],
    ["2026-02-28", "2026-03-01"],
    ["2028-02-28", "2028-02-29"],
    ["2028-02-29", "2028-03-01"],
    ["2026-12-31", "2027-01-01"],
    ["9999-12-30", "9999-12-31"],
  ])("Moves a due date on %s to %s", (from, to) => {
    const moved = pushBackOneDay(item("task", { dueDate: date(from) }), now, CALENDAR_DAY_SCHEDULE);

    expect(moved.dueDate).toEqual(date(to));
  });

  it("Keeps the floating wall-clock times when the next day starts or ends daylight saving time", () => {
    const zone = "America/New_York";
    const spring = item("spring", {
      dueDate: date("2026-03-07"),
      dueTime: Temporal.PlainTime.from("02:30"),
    });
    const autumn = item("autumn", {
      dueDate: date("2026-10-31"),
      dueTime: Temporal.PlainTime.from("01:30"),
    });

    const springMoved = pushBackOneDay(spring, now, CALENDAR_DAY_SCHEDULE);
    const autumnMoved = pushBackOneDay(autumn, now, CALENDAR_DAY_SCHEDULE);

    expect(springMoved.dueDate).toEqual(date("2026-03-08"));
    expect(springMoved.dueTime).toEqual(Temporal.PlainTime.from("02:30"));
    expect(
      FloatingTime.toUtc(springMoved.dueDate!.toPlainDateTime(springMoved.dueTime!), zone),
    ).toEqual(Temporal.Instant.from("2026-03-08T07:00:00Z"));
    expect(autumnMoved.dueTime).toEqual(Temporal.PlainTime.from("01:30"));
    expect(
      FloatingTime.toUtc(autumnMoved.dueDate!.toPlainDateTime(autumnMoved.dueTime!), zone),
    ).toEqual(Temporal.Instant.from("2026-11-01T05:30:00Z"));
  });

  it.each([
    ["Monday", "2026-11-09", "2026-11-10"],
    ["Thursday", "2026-11-12", "2026-11-13"],
    ["Friday", "2026-11-13", "2026-11-16"],
    ["Saturday", "2026-11-14", "2026-11-16"],
    ["Sunday", "2026-11-15", "2026-11-16"],
  ])("Moves a %s due date to the next work day, %s to %s", (_day, from, to) => {
    const dated = item("task", { dueDate: date(from), dueTime: Temporal.PlainTime.from("09:00") });

    const moved = pushBackOneDay(dated, now, DEFAULT_WORK_SCHEDULE);

    expect(moved.dueDate).toEqual(date(to));
    expect(moved.dueTime).toEqual(Temporal.PlainTime.from("09:00"));
  });

  it("Follows the chosen work days, so a Saturday work day takes a Friday push back", () => {
    const schedule = new WorkSchedule(
      DEFAULT_WORK_SCHEDULE.start,
      DEFAULT_WORK_SCHEDULE.end,
      [2, 4, 6],
    );
    const friday = item("task", { dueDate: date("2026-11-13") });
    const saturday = item("task", { dueDate: date("2026-11-14") });

    const fromFriday = pushBackOneDay(friday, now, schedule);
    const fromSaturday = pushBackOneDay(saturday, now, schedule);

    expect(fromFriday.dueDate).toEqual(date("2026-11-14"));
    expect(fromSaturday.dueDate).toEqual(date("2026-11-17"));
  });

  it("Moves only this occurrence of a repeating item and keeps its rule and series", () => {
    const rule = recurrenceRule("Weekly", {
      weekdays: RecurrenceWeekday.Friday,
      endKind: "AfterCount",
      remaining: 3,
    });
    const repeating = item("task", {
      dueDate: date("2026-11-13"),
      recurrence: rule,
      recurrenceSeriesId: "series",
    });

    const moved = pushBackOneDay(repeating, now, DEFAULT_WORK_SCHEDULE);

    expect(moved).toMatchObject({ recurrence: rule, recurrenceSeriesId: "series" });
    expect(moved.dueDate).toEqual(date("2026-11-16"));
  });

  it("Refuses completed and undated items", () => {
    const completed = item("done", { dueDate: date("2026-11-10"), completedAtUtc: earlier });
    const undated = item("undated", { dueTime: Temporal.PlainTime.from("09:00") });

    expect(() => pushBackOneDay(completed, now, DEFAULT_WORK_SCHEDULE)).toThrow(
      new MetadataRuleError("Completed items cannot be pushed back."),
    );
    expect(() => pushBackOneDay(undated, now, DEFAULT_WORK_SCHEDULE)).toThrow(
      new MetadataRuleError("This item has no due date."),
    );
  });

  it("Refuses a move past the last supported date", () => {
    const last = item("last", { dueDate: date("9999-12-31") });

    expect(() => pushBackOneDay(last, now, DEFAULT_WORK_SCHEDULE)).toThrow(
      new MetadataRuleError("Pushing back would move a date outside the supported calendar."),
    );
  });
});
