import { describe, expect, it } from "vitest";
import { offsetMinutes, offsetParts } from "../../src/editor/reminder-offset-parts.js";

describe("offsetParts", () => {
  it("Uses the largest unit that divides the offset evenly", () => {
    const minutes = [5, 90, 120, 1440, 4320, 20160, 61];

    const parts = minutes.map(offsetParts);

    expect(parts).toEqual([
      { amount: 5, unit: "minutes" },
      { amount: 90, unit: "minutes" },
      { amount: 2, unit: "hours" },
      { amount: 1, unit: "days" },
      { amount: 3, unit: "days" },
      { amount: 2, unit: "weeks" },
      { amount: 61, unit: "minutes" },
    ]);
  });
});

describe("offsetMinutes", () => {
  it("Multiplies the amount by the unit's length in minutes", () => {
    const totals = [
      offsetMinutes({ amount: 4, unit: "minutes" }),
      offsetMinutes({ amount: 4, unit: "hours" }),
      offsetMinutes({ amount: 4, unit: "days" }),
      offsetMinutes({ amount: 4, unit: "weeks" }),
    ];

    expect(totals).toEqual([4, 240, 5760, 40320]);
  });
});
