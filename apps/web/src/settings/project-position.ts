import type { ProjectSummary } from "@task-tracker/contracts";

type Summary = typeof ProjectSummary.Type;

/** Active project IDs by their set position, whatever order the list was loaded in. */
export function idsByPosition(summaries: ReadonlyArray<Summary>): ReadonlyArray<string> {
  return summaries
    .toSorted((left, right) => left.project.sortOrder - right.project.sortOrder)
    .map((summary) => summary.project.id);
}

/** The project order with `projectId` moved to the zero-based `position`. */
export function moveToPosition(
  ids: ReadonlyArray<string>,
  projectId: string,
  position: number,
): ReadonlyArray<string> {
  const others = ids.filter((id) => id !== projectId);
  return [...others.slice(0, position), projectId, ...others.slice(position)];
}
