import type { StatusProjection } from "@task-tracker/contracts";
import { describe, expect, it } from "vitest";
import { pluckChoice } from "../../src/workspace/pluck-status.js";

type Status = typeof StatusProjection.Type;

const status = (id: string, overrides: Partial<Status> = {}): Status => ({
  id,
  name: id,
  kind: "Open",
  isArchived: false,
  sortOrder: 0,
  isInProgress: false,
  ...overrides,
});

const STATUSES: ReadonlyArray<Status> = [
  status("done", { kind: "Done", sortOrder: 0 }),
  status("working", { isInProgress: true, sortOrder: 3 }),
  status("old-working", { isInProgress: true, isArchived: true, sortOrder: 1 }),
  status("testing", { sortOrder: 4 }),
  status("queued", { sortOrder: 2 }),
];

describe("pluckChoice", () => {
  it("Plucks an item that is not In progress into the first active In progress status", () => {
    const choices = [pluckChoice(STATUSES, null), pluckChoice(STATUSES, "testing")];

    expect(choices).toEqual([
      { kind: "pluck", statusId: "working" },
      { kind: "pluck", statusId: "working" },
    ]);
  });

  it("Drops an In progress item to the first active Open status that is not In progress", () => {
    const choices = [pluckChoice(STATUSES, "working"), pluckChoice(STATUSES, "old-working")];

    expect(choices).toEqual([
      { kind: "drop", statusId: "queued" },
      { kind: "drop", statusId: "queued" },
    ]);
  });

  it("Drops to no status when every Open status is In progress", () => {
    const statuses = [status("working", { isInProgress: true })];

    const choice = pluckChoice(statuses, "working");

    expect(choice).toEqual({ kind: "drop", statusId: null });
  });

  it("Offers nothing when no active status is In progress", () => {
    const statuses = [status("queued"), status("old", { isInProgress: true, isArchived: true })];

    const choice = pluckChoice(statuses, "queued");

    expect(choice).toBeNull();
  });
});
