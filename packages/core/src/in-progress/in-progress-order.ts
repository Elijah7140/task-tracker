import type { CardSortKey, TextComparator } from "../ordering/card-order.js";

/** What decides an in-progress item's place on the tray card (§7.18). */
export interface InProgressSortKey {
  /** The project's position in the project order; the tray groups items by project. */
  readonly projectRank: number;
  /** The priority level's position in its list; lower is more important. Null without one. */
  readonly priorityRank: number | null;
  readonly card: CardSortKey;
  readonly title: string;
}

/** Like the card grid's sections: no priority first, then levels in list order (§7.17). */
function comparePriorities(left: number | null, right: number | null): number {
  if (left === null || right === null) {
    return left === right ? 0 : left === null ? -1 : 1;
  }
  return left - right;
}

/**
 * Orders the tray card's in-progress items (§7.18) the way the workspace grid would show them
 * side by side: by project order, then by priority with no priority first, then by
 * `compareCards` (the Card order), then by title with `compareTitles`.
 */
export function compareInProgress(
  left: InProgressSortKey,
  right: InProgressSortKey,
  compareCards: (left: CardSortKey, right: CardSortKey) => number,
  compareTitles: TextComparator,
): number {
  return (
    left.projectRank - right.projectRank ||
    comparePriorities(left.priorityRank, right.priorityRank) ||
    compareCards(left.card, right.card) ||
    compareTitles(left.title, right.title)
  );
}
