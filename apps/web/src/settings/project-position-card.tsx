import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { AsyncResult } from "effect/reactivity";
import { reportFailure } from "../dialogs/report-failure.js";
import { HISTORY_KEY } from "../rpc/history-queries.js";
import { IN_PROGRESS_KEY } from "../rpc/in-progress-queries.js";
import { PROJECTS_KEY, projectSummariesAtom, reorderProjectsAtom } from "../rpc/project-queries.js";
import { SectionCard } from "../ui/section-card.js";
import { Select } from "../ui/select.js";
import { useWorkspaceLayout } from "../workspace/use-workspace-layout.js";
import { idsByPosition, moveToPosition } from "./project-position.js";

function useMoveProject(ids: ReadonlyArray<string>) {
  const reorder = useAtomSet(reorderProjectsAtom, { mode: "promiseExit" });
  return async (projectId: string, position: number) =>
    reportFailure(
      "Project action failed",
      await reorder({
        payload: { projectIds: moveToPosition(ids, projectId, position) },
        reactivityKeys: [PROJECTS_KEY, HISTORY_KEY, IN_PROGRESS_KEY],
      }),
    );
}

function describePosition(alphabetical: boolean) {
  return alphabetical
    ? "Projects are listed alphabetically. Choose Custom order under App Settings › Project order to use positions."
    : "Where this project is listed in the sidebar, on Home and on the tray card. 1 comes first.";
}

/**
 * The project's place in the project order (§7.19). A change saves at once as one undo step,
 * "Reorder projects", and moves the project in the sidebar, on Home and on the tray card.
 * While App Settings lists projects alphabetically the position is kept but unused.
 */
export function ProjectPositionCard({ projectId }: { readonly projectId: string }) {
  const summaries = useAtomValue(projectSummariesAtom);
  const alphabetical = useWorkspaceLayout().projectSortOrder === "Alphabetical";
  const ids = AsyncResult.isSuccess(summaries) ? idsByPosition(summaries.value) : [];
  const move = useMoveProject(ids);
  const index = ids.indexOf(projectId);
  if (index === -1) {
    return null;
  }
  const options = ids.map((_, position) => ({
    value: String(position),
    label: `${position + 1} of ${ids.length}`,
  }));
  return (
    <SectionCard
      title="Position"
      description={describePosition(alphabetical)}
      testId="project-position-card"
    >
      <Select
        value={String(index)}
        onValueChange={(next) => void move(projectId, Number(next))}
        options={options}
        disabled={alphabetical}
        ariaLabel="Project position"
        testId="project-position"
        className="w-40"
      />
    </SectionCard>
  );
}
