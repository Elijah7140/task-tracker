import type { TextComparator } from "../ordering/card-order.js";
import type { ProjectSortOrder } from "../settings/workspace-layout-choices.js";

/** What listing projects in order needs from each. */
export interface OrderableProject {
  readonly name: string;
  readonly sortOrder: number;
}

/**
 * Lists projects by the position set in Project Settings, or by name with `compareNames`
 * when the order is `Alphabetical`; equal names keep their position order (§7.18, §7.19).
 */
export function orderProjects<T extends OrderableProject>(
  projects: readonly T[],
  order: ProjectSortOrder,
  compareNames: TextComparator,
): T[] {
  const byPosition = (left: T, right: T) => left.sortOrder - right.sortOrder;
  if (order === "Custom") {
    return projects.toSorted(byPosition);
  }
  return projects.toSorted(
    (left, right) => compareNames(left.name, right.name) || byPosition(left, right),
  );
}
