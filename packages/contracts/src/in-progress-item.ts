import { Schema } from "effect";
import { CalendarUrgency } from "./calendar-entry.js";
import { Guid } from "./guid.js";
import { IsoDate, IsoTime } from "./iso-date-time.js";
import { ItemKind } from "./ticket-fields.js";

/**
 * One row of the tray card's in-progress stack (§7.18): an open item whose
 * status is marked In progress. The stack lists items grouped by project, so
 * the card shows the project name once over its items and each item's folder
 * path, its folder names joined by " › ", or null at the project's root. The
 * project and folder identify the area for completion and for opening the item
 * in the main window. The urgency is the item's own,
 * from its project's thresholds.
 */
export const InProgressItem = Schema.Struct({
  itemId: Guid,
  projectId: Guid,
  folderId: Schema.NullOr(Guid),
  itemKind: ItemKind,
  ticketNumber: Schema.NullOr(Schema.String),
  title: Schema.String,
  projectName: Schema.String,
  folderPath: Schema.NullOr(Schema.String),
  statusName: Schema.String,
  priorityName: Schema.NullOr(Schema.String),
  dueDate: Schema.NullOr(IsoDate),
  dueTime: Schema.NullOr(IsoTime),
  urgency: CalendarUrgency,
});
