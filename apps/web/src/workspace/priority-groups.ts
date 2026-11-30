import type { PriorityLevelProjection } from "@task-tracker/contracts";
import type { ItemNode } from "./item-outline.js";
import type { CardComparator } from "./card-order.js";

/** Heading for open top-level items with no priority or an unknown priority ID. */
export const NO_PRIORITY_TITLE = "No priority";

/** One priority section of the workspace card grid and the open top-level cards in it (§7.17). */
export interface PriorityGroup {
  /** The priority level this section represents, or `null` for "No priority". */
  readonly priorityLevelId: string | null;
  readonly title: string;
  readonly isArchived: boolean;
  /** The section's cards in the chosen Card order, then in sibling order. */
  readonly cards: ReadonlyArray<ItemNode>;
  readonly countLabel: string;
  /** Orders the cards; a move keeps a card among the cards it ties with (§7.17). */
  readonly compareCards: CardComparator;
}

function makeGroup(
  priorityLevelId: string | null,
  title: string,
  isArchived: boolean,
  cards: ReadonlyArray<ItemNode>,
  compareCards: CardComparator,
): PriorityGroup {
  return {
    priorityLevelId,
    title,
    isArchived,
    cards: cards.toSorted(compareCards),
    countLabel: cards.length === 1 ? "1 item" : `${cards.length} items`,
    compareCards,
  };
}

/**
 * Sorts open top-level items into the card grid's priority sections: "No priority" first, then
 * one section per priority level in level `sortOrder` (never by level number, §7.15). Archived
 * levels appear while open items still use them. Empty sections are omitted (§7.17). Inside a
 * section, cards sort by `compareCards` (the chosen Card order); the stable sort keeps cards
 * that tie in the order they arrive in, the sibling order.
 */
export function buildPriorityGroups(
  openItems: ReadonlyArray<ItemNode>,
  priorityLevels: ReadonlyArray<typeof PriorityLevelProjection.Type>,
  compareCards: CardComparator,
): ReadonlyArray<PriorityGroup> {
  const knownIds = new Set(priorityLevels.map((level) => level.id));
  const groups: Array<PriorityGroup> = [];

  const plain = openItems.filter(
    (node) => node.item.priorityLevelId === null || !knownIds.has(node.item.priorityLevelId),
  );
  if (plain.length > 0) {
    groups.push(makeGroup(null, NO_PRIORITY_TITLE, false, plain, compareCards));
  }

  const orderedLevels = priorityLevels.toSorted((left, right) => left.sortOrder - right.sortOrder);
  for (const level of orderedLevels) {
    const cards = openItems.filter((node) => node.item.priorityLevelId === level.id);
    if (cards.length > 0) {
      groups.push(makeGroup(level.id, level.label, level.isArchived, cards, compareCards));
    }
  }

  return groups;
}
