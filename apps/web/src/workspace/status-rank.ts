import type { StatusProjection } from "@task-tracker/contracts";
import type { ItemNode } from "./item-outline.js";

/** A held card keeps its open-status rank while displaying its completed status. */
export function cardStatusId(node: ItemNode): string | null {
  return node.heldCompleted ? node.item.reopenStatusId : node.item.statusId;
}

/**
 * A status's position in the Statuses list (App Settings), where a smaller rank sorts first.
 * No status, or one the list does not know, ranks after every listed status (§7.17).
 */
export type StatusRank = (statusId: string | null) => number;

/** Ranks statuses by their list order, including archived ones still on items. */
export function statusRankOf(statuses: ReadonlyArray<typeof StatusProjection.Type>): StatusRank {
  const ordered = statuses.toSorted((left, right) => left.sortOrder - right.sortOrder);
  const ranks = new Map(ordered.map((status, index) => [status.id, index]));
  const unlisted = ordered.length;
  return (statusId) => (statusId === null ? unlisted : (ranks.get(statusId) ?? unlisted));
}

/** The status whose cards sort last in their section and get a green badge (owner, 8 Dec 2026). */
const TESTING_STATUS_NAME = "testing";

/**
 * Whether a status is Testing. Statuses are an editable list, so it is matched by name,
 * ignoring case and surrounding spaces.
 */
export function isTestingStatus(
  statuses: ReadonlyArray<typeof StatusProjection.Type>,
  statusId: string | null,
): boolean {
  if (statusId === null) {
    return false;
  }
  const status = statuses.find((candidate) => candidate.id === statusId);
  return status !== undefined && isTestingStatusName(status.name);
}

/** Whether a status name is Testing, ignoring case and surrounding spaces. */
export function isTestingStatusName(name: string): boolean {
  return name.trim().toLowerCase() === TESTING_STATUS_NAME;
}
