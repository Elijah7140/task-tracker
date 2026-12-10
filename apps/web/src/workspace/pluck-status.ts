import type { StatusProjection } from "@task-tracker/contracts";

type Status = typeof StatusProjection.Type;

/** Active Open statuses in list order. */
function activeOpenStatuses(statuses: ReadonlyArray<Status>): ReadonlyArray<Status> {
  return statuses
    .filter((status) => status.kind === "Open" && !status.isArchived)
    .toSorted((left, right) => left.sortOrder - right.sortOrder);
}

/** What Pluck or Drop would do to an open item, or null when neither applies. */
export type PluckChoice =
  | { readonly kind: "pluck"; readonly statusId: string }
  | { readonly kind: "drop"; readonly statusId: string | null };

/**
 * The item menu's Pluck or Drop (§7.18). An item whose status is marked In progress offers
 * Drop, which sets the first active Open status that is not, or no status. Any other open
 * item offers Pluck, which sets the first active In progress status. Without one, neither.
 */
export function pluckChoice(
  statuses: ReadonlyArray<Status>,
  statusId: string | null,
): PluckChoice | null {
  const current = statuses.find((status) => status.id === statusId);
  const open = activeOpenStatuses(statuses);
  if (current?.isInProgress === true) {
    const resting = open.find((status) => !status.isInProgress);
    return { kind: "drop", statusId: resting?.id ?? null };
  }
  const working = open.find((status) => status.isInProgress);
  return working === undefined ? null : { kind: "pluck", statusId: working.id };
}
