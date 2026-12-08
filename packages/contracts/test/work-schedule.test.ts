import { Schema } from "effect";
import { expect, it } from "vitest";
import { WorkSchedule } from "../src/work-schedule.js";

it("Accepts a work day with its weekdays", () => {
  const schedule = { start: "07:00:00", end: "16:00:00", days: [1, 2, 3, 4, 5] };

  const decoded = Schema.decodeUnknownSync(WorkSchedule)(schedule);

  expect(decoded).toEqual(schedule);
});

it.each([[[]], [[0]], [[8]], [[1.5]]])("Rejects the weekdays %j", (days) => {
  const decode = () =>
    Schema.decodeUnknownSync(WorkSchedule)({ start: "07:00:00", end: "16:00:00", days });

  expect(decode).toThrow();
});
