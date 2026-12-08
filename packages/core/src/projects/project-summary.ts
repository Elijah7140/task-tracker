import { toFloating } from "../time/floating-time.js";
import {
  type DeadlineFields,
  effectiveDeadline,
  isOverdue,
} from "../urgency/urgency-calculator.js";
import type { WorkSchedule } from "../urgency/work-schedule.js";
import type { Project } from "./project.js";

/**
 * A project's active open counts for its home card: every open ticket, at any
 * depth, and open ToDos at the top level only, so sub-items do not inflate it.
 */
export interface OpenItemCounts {
  readonly openTicketCount: number;
  readonly openTodoCount: number;
}

/** The project, its open counts and its overdue item count for the home screen. */
export interface ProjectSummary extends OpenItemCounts {
  readonly project: Project;
  readonly overdueCount: number;
}

/** The counts of a project with no open items. */
export const NO_OPEN_ITEMS: OpenItemCounts = { openTicketCount: 0, openTodoCount: 0 };

/**
 * The first local date whose deadlines cannot be overdue at `now`. An overdue
 * deadline falls on today's local date or earlier, and the extra day keeps the
 * bound safe across zone transitions. Stored dates below it are the only ones
 * the summary needs to load.
 */
export function overdueDateBound(now: Temporal.Instant, timeZone: string): Temporal.PlainDate {
  return toFloating(now, timeZone).toPlainDate().add({ days: 2 });
}

/**
 * Summarize a project from its open counts and the deadlines of open items
 * that might be overdue. Overdue follows the workspace's urgency rule (§6.3), so a
 * date-only item is overdue once its day's work day ends.
 */
export function summarizeProject(
  project: Project,
  openCounts: OpenItemCounts,
  openDeadlines: readonly DeadlineFields[],
  now: Temporal.Instant,
  timeZone: string,
  schedule: WorkSchedule,
): ProjectSummary {
  const overdue = openDeadlines.filter((fields) =>
    isOverdue(effectiveDeadline(fields, timeZone, schedule), now),
  );
  return {
    project,
    openTicketCount: openCounts.openTicketCount,
    openTodoCount: openCounts.openTodoCount,
    overdueCount: overdue.length,
  };
}
