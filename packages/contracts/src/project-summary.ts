import { Schema } from "effect";
import { ProjectProjection } from "./project-projection.js";

/**
 * A home entry with the server's active open counts and overdue item count:
 * every open ticket, and open ToDos at the top level only.
 */
export const ProjectSummary = Schema.Struct({
  project: ProjectProjection,
  openTicketCount: Schema.Int,
  openTodoCount: Schema.Int,
  overdueCount: Schema.Int,
});
