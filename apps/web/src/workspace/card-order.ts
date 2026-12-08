import type { CardSortOrder, StatusProjection } from "@task-tracker/contracts";
import type { ItemNode } from "./item-outline.js";
import { cardStatusId, isTestingStatus, statusRankOf } from "./status-rank.js";

/**
 * Compares two cards of one priority section (§7.17): negative when `left` sorts first, zero
 * when they tie. Cards that tie keep their sibling order, and a move keeps a card among them.
 */
export type CardComparator = (left: ItemNode, right: ItemNode) => number;

/** The card order App Settings starts with: due date, then status, then ticket number (§6.5). */
export const DEFAULT_CARD_SORT_ORDER: typeof CardSortOrder.Type = "DueDateStatusTicket";

/** Ticket numbers in natural order, so INC-9 comes before INC-10. */
const compareTicketText = new Intl.Collator(undefined, { numeric: true, sensitivity: "accent" })
  .compare;

const compareIsoText = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0);

/** Orders values ascending with `null` after every value. */
function compareNullsLast(
  left: string | null,
  right: string | null,
  compare: (left: string, right: string) => number = compareIsoText,
): number {
  if (left === null || right === null) {
    return left === right ? 0 : left === null ? 1 : -1;
  }
  return compare(left, right);
}

/** Cards with a ticket number first, in natural order. */
const compareTickets: CardComparator = (left, right) =>
  compareNullsLast(left.item.ticketNumber, right.item.ticketNumber, compareTicketText);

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

/** Puts cards in Testing after every other card of their section, whatever the Card order. */
function testingLast(statuses: ReadonlyArray<typeof StatusProjection.Type>): CardComparator {
  const rank = (node: ItemNode) => (isTestingStatus(statuses, cardStatusId(node)) ? 1 : 0);
  return (left, right) => rank(left) - rank(right);
}

/** Applies each comparator in turn, each only to break the ties of those before it. */
function thenBy(...comparators: ReadonlyArray<CardComparator>): CardComparator {
  return (left, right) => {
    for (const compare of comparators) {
      const result = compare(left, right);
      if (result !== 0) {
        return result;
      }
    }
    return 0;
  };
}

/**
 * The card grid's order inside a section for the chosen Card order (§7.17). Cards in Testing
 * always come last; the order then applies within them and within the rest. By default cards
 * sort by due date, soonest first and undated last, then by status, then by ticket number with
 * cards without one last. `Manual` ties every card, so the sibling order alone decides. The
 * server orders the tray card's stack by Card order too (§7.18).
 */
export function cardOrderOf(
  statuses: ReadonlyArray<typeof StatusProjection.Type>,
  sortOrder: typeof CardSortOrder.Type = DEFAULT_CARD_SORT_ORDER,
): CardComparator {
  return thenBy(testingLast(statuses), chosenOrder(statuses, sortOrder));
}

/** The comparator of the chosen Card order alone. */
function chosenOrder(
  statuses: ReadonlyArray<typeof StatusProjection.Type>,
  sortOrder: typeof CardSortOrder.Type,
): CardComparator {
  const byStatus = statusComparator(statuses);
  switch (sortOrder) {
    case "DueDateStatusTicket":
      return thenBy(compareDeadlines, byStatus, compareTickets);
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
