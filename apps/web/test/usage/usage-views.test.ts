import type { UsageEntry } from "@task-tracker/contracts";
import { describe, expect, it } from "vitest";
import { filterUsage } from "../../src/usage/usage-views.js";

const entry = (kind: UsageEntry["kind"], name: string, uses: number): UsageEntry => ({
  kind,
  name,
  surface: "main",
  uses,
  firstSeenAtUtc: "2026-12-08T12:00:00Z",
  lastUsedAtUtc: uses > 0 ? "2026-12-08T12:00:00Z" : null,
});

const entries = [
  entry("control", "b-button", 2),
  entry("control", "z-unused", 0),
  entry("control", "a-unused", 0),
  entry("shortcut", "Ctrl+Shift+K", 5),
  entry("view", "/settings", 1),
];

describe("filterUsage", () => {
  it("Lists everything used, most used first", () => {
    const names = filterUsage(entries, "used").map((shown) => shown.name);

    expect(names).toEqual(["Ctrl+Shift+K", "b-button", "/settings"]);
  });

  it("Lists shown but never used controls by name", () => {
    const names = filterUsage(entries, "neverUsed").map((shown) => shown.name);

    expect(names).toEqual(["a-unused", "z-unused"]);
  });

  it("Lists one kind of use", () => {
    const names = filterUsage(entries, "view").map((shown) => shown.name);

    expect(names).toEqual(["/settings"]);
  });
});
