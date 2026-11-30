import { describe, expect, it } from "vitest";
import { fridayChoiceLabel, nextFridays } from "../../src/workspace/next-fridays.js";

describe("nextFridays", () => {
  it("Starts with today when today is a Friday", () => {
    const fridays = nextFridays("2026-12-04");

    expect(fridays).toEqual(["2026-12-04", "2026-12-11", "2026-12-18", "2026-12-25"]);
  });

  it.each([
    ["2026-11-30", "2026-12-04"],
    ["2026-12-03", "2026-12-04"],
    ["2026-12-05", "2026-12-11"],
    ["2026-12-06", "2026-12-11"],
  ])("Starts on %s with the Friday %s", (today, first) => {
    const fridays = nextFridays(today);

    expect(fridays[0]).toBe(first);
  });

  it("Crosses month and year boundaries", () => {
    const fridays = nextFridays("2026-12-26");

    expect(fridays).toEqual(["2027-01-01", "2027-01-08", "2027-01-15", "2027-01-22"]);
  });
});

describe("fridayChoiceLabel", () => {
  it("Names the day and marks today", () => {
    const today = fridayChoiceLabel("2026-12-04", "2026-12-04", "en-US");
    const later = fridayChoiceLabel("2026-12-11", "2026-12-04", "en-US");

    expect(today).toBe("Fri, Dec 4 (today)");
    expect(later).toBe("Fri, Dec 11");
  });
});
