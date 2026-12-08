import type { CardSortOrder } from "../settings/workspace-layout-choices.js";

/** Compares two strings, such as a culture-aware collator's `compare`. */
export type TextComparator = (left: string, right: string) => number;

/** What a card's place depends on inside a priority section (§7.17, §7.18). */
export interface CardSortKey {
  /** The item's own due date as ISO `yyyy-MM-dd`, or null without one. */
  readonly dueDate: string | null;
  /** The due time as ISO `HH:mm:ss`, or null for a date-only item. */
  readonly dueTime: string | null;
  /** The status's position in the Statuses list; lower sorts first. */
  readonly statusRank: number;
  readonly ticketNumber: string | null;
  /** Whether the card's status is Testing, which sorts after every other card. */
  readonly inTesting: boolean;
}

/** The status whose cards sort last in their section and show dark green (owner, 8 Dec 2026). */
const TESTING_STATUS_NAME = "testing";

/**
 * Whether a status name is Testing. Statuses are an editable list, so the rule matches the
 * name, ignoring case and surrounding spaces.
 */
export function isTestingStatusName(name: string | null): boolean {
  return name?.trim().toLowerCase() === TESTING_STATUS_NAME;
}

type Comparator = (left: CardSortKey, right: CardSortKey) => number;

/** Orders values ascending with `null` after every value. */
function compareNullsLast<T>(
  left: T | null,
  right: T | null,
  compare: (left: T, right: T) => number,
): number {
  if (left === null || right === null) {
    return left === right ? 0 : left === null ? 1 : -1;
  }
  return compare(left, right);
}

const compareIsoText = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0);

/**
 * Soonest due date first and undated last. On one date a timed card comes before a date-only
 * one, which is due at the end of the day (§6.3). ISO dates and times compare as text.
 */
const compareDeadlines: Comparator = (left, right) =>
  compareNullsLast(left.dueDate, right.dueDate, compareIsoText) ||
  (left.dueDate === null ? 0 : compareNullsLast(left.dueTime, right.dueTime, compareIsoText));

const testingLast: Comparator = (left, right) => Number(left.inTesting) - Number(right.inTesting);

const compareStatuses: Comparator = (left, right) => left.statusRank - right.statusRank;

function thenBy(...comparators: readonly Comparator[]): Comparator {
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
 * The order of cards inside a priority section for the chosen Card order (§7.17). Cards in
 * Testing always come last, and the chosen order applies within them and within the rest.
 * The default sorts by due date, then status, then ticket number with `compareTickets` (cards
 * without one last). `Manual` ties every card, so the caller's own tie-break decides.
 */
export function cardComparator(order: CardSortOrder, compareTickets: TextComparator): Comparator {
  return thenBy(testingLast, chosenOrder(order, compareTickets));
}

/** The comparator of the chosen Card order alone. */
function chosenOrder(order: CardSortOrder, compareTickets: TextComparator): Comparator {
  const byTicket: Comparator = (left, right) =>
    compareNullsLast(left.ticketNumber, right.ticketNumber, compareTickets);
  switch (order) {
    case "DueDateStatusTicket":
      return thenBy(compareDeadlines, compareStatuses, byTicket);
    case "StatusThenDueDate":
      return thenBy(compareStatuses, compareDeadlines);
    case "Status":
      return compareStatuses;
    case "DueDate":
      return compareDeadlines;
    case "Manual":
      return () => 0;
  }
}
