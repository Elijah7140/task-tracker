import type { InProgressItem } from "@task-tracker/contracts";
import { describe, expect, it } from "vitest";
import { groupInProgressByProject } from "../../src/tray-card/in-progress-groups.js";

type Item = typeof InProgressItem.Type;

function item(itemId: string, projectId: string, projectName: string): Item {
  return {
    itemId,
    projectId,
    folderId: null,
    itemKind: "Ticket",
    ticketNumber: null,
    title: itemId,
    projectName,
    folderPath: null,
    statusName: "In progress",
    priorityName: null,
    dueDate: null,
    dueTime: null,
    urgency: "None",
  };
}

describe("groupInProgressByProject", () => {
  it("Puts each project's items under one group in the stack's order", () => {
    const items = [
      item("CT-1", "P2", "ClockTower"),
      item("CT-2", "P2", "ClockTower"),
      item("PCA-1", "P1", "PCA.Common"),
    ];

    const groups = groupInProgressByProject(items);

    expect(
      groups.map((group) => [group.projectName, group.items.map((entry) => entry.itemId)]),
    ).toEqual([
      ["ClockTower", ["CT-1", "CT-2"]],
      ["PCA.Common", ["PCA-1"]],
    ]);
  });
});
