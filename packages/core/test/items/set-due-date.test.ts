import { describe, expect, it } from "@effect/vitest";
import {
  MetadataRuleError,
  RecurrenceWeekday,
  recurrenceRule,
  setDueDate,
} from "../../src/index.js";
import { earlier, item, now } from "../fixtures.js";

const date = (value: string) => Temporal.PlainDate.from(value);

describe("setting an item's due date", () => {
  it("Moves the due date to the chosen day and keeps its time", () => {
    const dated = item("task", {
      dueDate: date("2026-11-10"),
      dueTime: Temporal.PlainTime.from("15:30"),
    });

    const moved = setDueDate(dated, date("2026-12-04"), now);

    expect(moved.dueDate).toEqual(date("2026-12-04"));
    expect(moved.dueTime).toEqual(Temporal.PlainTime.from("15:30"));
    expect(moved.updatedAtUtc).toEqual(now);
  });

  it("Gives an undated item the chosen day", () => {
    const undated = item("undated");

    const moved = setDueDate(undated, date("2026-12-04"), now);

    expect(moved.dueDate).toEqual(date("2026-12-04"));
    expect(moved.dueTime).toBeNull();
  });

  it("Moves only this occurrence of a repeating item and keeps its rule and series", () => {
    const rule = recurrenceRule("Weekly", { weekdays: RecurrenceWeekday.Friday });
    const repeating = item("task", {
      dueDate: date("2026-11-13"),
      recurrence: rule,
      recurrenceSeriesId: "series",
    });

    const moved = setDueDate(repeating, date("2026-12-11"), now);

    expect(moved).toMatchObject({ recurrence: rule, recurrenceSeriesId: "series" });
    expect(moved.dueDate).toEqual(date("2026-12-11"));
  });

  it("Refuses a completed item", () => {
    const completed = item("done", { dueDate: date("2026-11-10"), completedAtUtc: earlier });

    const act = () => setDueDate(completed, date("2026-12-04"), now);

    expect(act).toThrow(new MetadataRuleError("Completed items cannot be rescheduled."));
  });

  it("Refuses a day outside the supported calendar", () => {
    const dated = item("task", { dueDate: date("2026-11-10") });

    const act = () => setDueDate(dated, date("+010000-01-01"), now);

    expect(act).toThrow(
      new MetadataRuleError("The chosen date is outside the supported calendar."),
    );
  });
});
