import type { StatusProjection } from "@task-tracker/contracts";
import { describe, expect, it } from "vitest";
import { cardOrderOf } from "../../src/workspace/card-order.js";
import type { ItemNode } from "../../src/workspace/item-outline.js";

const STATUSES: ReadonlyArray<typeof StatusProjection.Type> = [
  { id: "IP", name: "In progress", sortOrder: 0 },
  { id: "TEST", name: "Testing", sortOrder: 1 },
].map((status) => ({ ...status, kind: "Open", isArchived: false, isInProgress: false }));

function card(
  title: string,
  options: { dueDate?: string; dueTime?: string; statusId?: string } = {},
): ItemNode {
  return {
    item: {
      id: title,
      projectId: "0190A1B2-0000-7000-8000-000000000001",
      folderId: null,
      parentItemId: null,
      title,
      description: null,
      notes: null,
      ticketNumber: null,
      priorityLevelId: null,
      statusId: options.statusId ?? null,
      reopenStatusId: null,
      dueDate: options.dueDate ?? null,
      dueTime: options.dueTime ?? null,
      completedAtUtc: null,
      sortOrder: 0,
      createdAtUtc: "2026-11-18T12:00:00Z",
      updatedAtUtc: "2026-11-18T12:00:00Z",
      deletedAtUtc: null,
      deletionBatchId: null,
    },
    ownUrgency: "None",
    displayedUrgency: { value: "None", sourceDescendantId: null },
    isFinished: false,
    showsDetailOnCard: false,
    children: { open: [], finished: [] },
  };
}

const CARDS = [
  card("Testing, undated", { statusId: "TEST" }),
  card("Undated"),
  card("Testing, tomorrow", { dueDate: "2026-12-01", statusId: "TEST" }),
  card("In progress, undated", { statusId: "IP" }),
  card("Today, all day", { dueDate: "2026-11-30" }),
  card("In progress, tomorrow", { dueDate: "2026-12-01", statusId: "IP" }),
  card("Today at nine", { dueDate: "2026-11-30", dueTime: "09:00:00" }),
];

const titlesIn = (order: Parameters<typeof cardOrderOf>[1]) =>
  CARDS.toSorted(cardOrderOf(STATUSES, order)).map((node) => node.item.title);

describe("cardOrderOf", () => {
  it("Sorts by due date, soonest first and undated last, then by status by default", () => {
    const titles = titlesIn(undefined);

    expect(titles).toEqual([
      "Today at nine",
      "Today, all day",
      "In progress, tomorrow",
      "Testing, tomorrow",
      "In progress, undated",
      "Testing, undated",
      "Undated",
    ]);
  });

  it("Sorts by status first, then by due date", () => {
    const titles = titlesIn("StatusThenDueDate");

    expect(titles).toEqual([
      "In progress, tomorrow",
      "In progress, undated",
      "Testing, tomorrow",
      "Testing, undated",
      "Today at nine",
      "Today, all day",
      "Undated",
    ]);
  });

  it("Sorts by status alone, keeping the incoming order for ties", () => {
    const titles = titlesIn("Status");

    expect(titles).toEqual([
      "In progress, undated",
      "In progress, tomorrow",
      "Testing, undated",
      "Testing, tomorrow",
      "Undated",
      "Today, all day",
      "Today at nine",
    ]);
  });

  it("Sorts by due date alone, keeping the incoming order for ties", () => {
    const titles = titlesIn("DueDate");

    expect(titles).toEqual([
      "Today at nine",
      "Today, all day",
      "Testing, tomorrow",
      "In progress, tomorrow",
      "Testing, undated",
      "Undated",
      "In progress, undated",
    ]);
  });

  it("Keeps the manual order when set to Manual", () => {
    const titles = titlesIn("Manual");

    expect(titles).toEqual(CARDS.map((node) => node.item.title));
  });
});
