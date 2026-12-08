import { expect, it } from "@effect/vitest";
import { CALENDAR_DAY_SCHEDULE, DEFAULT_WORK_SCHEDULE, workTimeBetween } from "../../src/index.js";

const hour = 3_600_000_000_000n;
const noLimit = 1000n * hour;

function at(text: string) {
  return Temporal.Instant.from(text);
}

it("counts calendar time when every day is a work day", () => {
  const from = at("2026-11-13T17:00:00Z");
  const to = at("2026-11-16T16:00:00Z");

  const counted = workTimeBetween(from, to, "UTC", CALENDAR_DAY_SCHEDULE, noLimit);

  expect(counted).toBe(71n * hour);
});

it("leaves out whole non-work days between a Friday and a Monday", () => {
  const fridayEvening = at("2026-11-13T17:00:00Z");
  const mondayAfternoon = at("2026-11-16T16:00:00Z");

  const counted = workTimeBetween(
    fridayEvening,
    mondayAfternoon,
    "UTC",
    DEFAULT_WORK_SCHEDULE,
    noLimit,
  );

  expect(counted).toBe(23n * hour);
});

it("counts nothing from a Saturday to a Sunday deadline", () => {
  const saturday = at("2026-11-14T09:00:00Z");
  const sunday = at("2026-11-15T16:00:00Z");

  const counted = workTimeBetween(saturday, sunday, "UTC", DEFAULT_WORK_SCHEDULE, noLimit);

  expect(counted).toBe(0n);
});

it("splits days at local midnight in the given zone", () => {
  const fridayNoonInNewYork = at("2026-11-13T17:00:00Z");
  const saturdayNoonInNewYork = at("2026-11-14T17:00:00Z");

  const counted = workTimeBetween(
    fridayNoonInNewYork,
    saturdayNoonInNewYork,
    "America/New_York",
    DEFAULT_WORK_SCHEDULE,
    noLimit,
  );

  expect(counted).toBe(12n * hour);
});

it("stops counting once the total passes the limit", () => {
  const from = at("2026-11-16T00:00:00Z");
  const farAway = at("2036-11-16T00:00:00Z");

  const counted = workTimeBetween(from, farAway, "UTC", DEFAULT_WORK_SCHEDULE, 30n * hour);

  expect(counted).toBe(48n * hour);
});
