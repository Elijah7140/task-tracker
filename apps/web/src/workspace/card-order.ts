import type { CardSortOrder, StatusProjection } from "@task-tracker/contracts";
import type { ItemNode } from "./item-outline.js";
import { cardStatusId, statusRankOf } from "./status-rank.js";

/**
 * Compares two cards of one priority section (§7.17): negative when `left` sorts first, zero
 * when they tie. Cards that tie keep their sibling order, and a move keeps a card among them.
 */
export type CardComparator = (left: ItemNode, right: ItemNode) => number;

/** The card order App Settings starts with: due date, then status (§6.5). */
export const DEFAULT_CARD_SORT_ORDER: typeof CardSortOrder.Type = "DueDateThenStatus";

/** Orders values ascending with `null` after every value. */
function compareNullsLast(left: string | null, right: string | null): number {
  if (left === right) {
    return 0;
  }
  if (left === null || right === null) {
    return left === null ? 1 : -1;
  }
  return left < right ? -1 : 1;
}

/**
 * Orders cards by their own due date, soonest first, with undated cards after every dated one.
 * On one date a timed card comes before a date-only one, which is due at the end of the day
 * (§6.3). ISO dates and times compare correctly as text.
 */
function compareDeadlines(left: ItemNode, right: ItemNode): number {
  const byDate = compareNullsLast(left.item.dueDate, right.item.dueDate);
  if (byDate !== 0 || left.item.dueDate === null) {
    return byDate;
  }
  return compareNullsLast(left.item.dueTime, right.item.dueTime);
}

/** Orders cards by their status's position in the Statuses list, with no status last. */
function statusComparator(statuses: ReadonlyArray<typeof StatusProjection.Type>): CardComparator {
  const statusRank = statusRankOf(statuses);
  return (left, right) => statusRank(cardStatusId(left)) - statusRank(cardStatusId(right));
}

/** Applies `first`, and `second` only to break its ties. */
function thenBy(first: CardComparator, second: CardComparator): CardComparator {
  return (left, right) => first(left, right) || second(left, right);
}

/**
 * The card grid's order inside a section for the chosen Card order (§7.17). By default cards
 * sort by due date, soonest first and undated last, then by status. `Manual` ties every card,
 * so the sibling order alone decides.
 */
export function cardOrderOf(
  statuses: ReadonlyArray<typeof StatusProjection.Type>,
  sortOrder: typeof CardSortOrder.Type = DEFAULT_CARD_SORT_ORDER,
): CardComparator {
  const byStatus = statusComparator(statuses);
  switch (sortOrder) {
    case "DueDateThenStatus":
      return thenBy(compareDeadlines, byStatus);
    case "StatusThenDueDate":
      return thenBy(byStatus, compareDeadlines);
    case "Status":
      return byStatus;
    case "DueDate":
      return compareDeadlines;
    case "Manual":
      return () => 0;
  }
}
