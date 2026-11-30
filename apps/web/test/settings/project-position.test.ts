import type { ProjectSummary } from "@task-tracker/contracts";
import { describe, expect, it } from "vitest";
import { idsByPosition, moveToPosition } from "../../src/settings/project-position.js";

function summary(id: string, sortOrder: number): typeof ProjectSummary.Type {
  return {
    project: {
      id,
      name: id,
      description: null,
      sortOrder,
      createdAtUtc: "2026-11-18T12:00:00Z",
      updatedAtUtc: "2026-11-18T12:00:00Z",
    },
    openTicketCount: 0,
    openTodoCount: 0,
    overdueCount: 0,
  };
}

describe("project-position", () => {
  it("Reads the set positions even when the list is alphabetical", () => {
    const summaries = [summary("Billing", 2), summary("ClockTower", 1), summary("PCA", 0)];

    const ids = idsByPosition(summaries);

    expect(ids).toEqual(["PCA", "ClockTower", "Billing"]);
  });

  it("Moves a project to an earlier or later position", () => {
    const ids = ["PCA", "Billing", "ClockTower"];

    const first = moveToPosition(ids, "ClockTower", 0);
    const last = moveToPosition(ids, "PCA", 2);

    expect(first).toEqual(["ClockTower", "PCA", "Billing"]);
    expect(last).toEqual(["Billing", "ClockTower", "PCA"]);
  });
});
