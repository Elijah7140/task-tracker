import { expect, it } from "vitest";
import { describeTime } from "../../src/editor/use-workday-end.js";

it("Shows an afternoon time on a 12-hour clock with its period", () => {
  const text = describeTime("16:00", "en-US");

  expect(text).toBe("4:00 PM");
});

it("Shows noon and midnight as 12 on a 12-hour clock", () => {
  const noon = describeTime("12:30", "en-US");
  const midnight = describeTime("00:05", "en-US");

  expect(noon).toBe("12:30 PM");
  expect(midnight).toBe("12:05 AM");
});

it("Shows a 24-hour time unchanged on a 24-hour clock", () => {
  const text = describeTime("07:00", "en-GB");

  expect(text).toBe("07:00");
});
