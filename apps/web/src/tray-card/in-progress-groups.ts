import type { InProgressItem } from "@task-tracker/contracts";

type Item = typeof InProgressItem.Type;

/** One project's in-progress items on the tray card, under the project's name (§7.18). */
export interface InProgressGroup {
  readonly projectId: string;
  readonly projectName: string;
  readonly items: ReadonlyArray<Item>;
}

/**
 * Groups the stack by project. The server lists items grouped in the chosen project order, so
 * groups keep the order of each project's first item and items keep the stack's order.
 */
export function groupInProgressByProject(
  items: ReadonlyArray<Item>,
): ReadonlyArray<InProgressGroup> {
  const byProject = Map.groupBy(items, (item) => item.projectId);
  return [...byProject].map(([projectId, projectItems]) => ({
    projectId,
    projectName: projectItems[0]!.projectName,
    items: projectItems,
  }));
}
