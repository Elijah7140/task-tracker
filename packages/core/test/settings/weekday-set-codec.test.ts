import { describe, expect, it } from "@effect/vitest";
import { weekdaySetCodec } from "../../src/index.js";

describe("weekdaySetCodec", () => {
  it("Parses weekday numbers into a sorted set without duplicates", () => {
    const days = weekdaySetCodec.parse("5, 1,3,1");

    expect(days).toEqual([1, 3, 5]);
  });

  it.each(["", "0", "8", "1,,2", "Mon", "1.5"])("Refuses %j", (text) => {
    const attempt = () => weekdaySetCodec.parse(text);

    expect(attempt).toThrow(SyntaxError);
  });

  it("Formats weekdays in ascending order", () => {
    const text = weekdaySetCodec.format([7, 1, 6]);

    expect(text).toBe("1,6,7");
  });
});
