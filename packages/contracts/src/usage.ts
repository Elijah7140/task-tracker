import { Schema } from "effect";
import { IsoUtcInstant } from "./iso-date-time.js";

/**
 * What the usage recorder counts: a pressed control, a keyboard shortcut the app
 * handled, a context menu opened on something, or a page shown.
 */
export const UsageKind = Schema.Literals(["control", "shortcut", "contextMenu", "view"]);
export type UsageKind = typeof UsageKind.Type;

/** The window a use happened in: the main window, the tray card, its pop-out or Add tickets. */
export const UsageSurface = Schema.Literals(["main", "trayCard", "inProgressWindow", "addTickets"]);
export type UsageSurface = typeof UsageSurface.Type;

/** The longest recorded name. Longer names are cut by the recorder. */
export const USAGE_NAME_MAX_LENGTH = 120;

/** The most events one `RecordUsage` call accepts. */
export const USAGE_BATCH_MAX_EVENTS = 500;

/**
 * One counted name in a batch. `uses` 0 records that a control was shown,
 * so the report can list controls that were seen but never used.
 */
export const UsageEvent = Schema.Struct({
  kind: UsageKind,
  name: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(USAGE_NAME_MAX_LENGTH)),
  surface: UsageSurface,
  uses: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100_000 })),
});
export type UsageEvent = typeof UsageEvent.Type;

/** One stored count with when it was first seen and last used. */
export const UsageEntry = Schema.Struct({
  kind: UsageKind,
  name: Schema.String,
  surface: UsageSurface,
  uses: Schema.Number,
  firstSeenAtUtc: IsoUtcInstant,
  lastUsedAtUtc: Schema.NullOr(IsoUtcInstant),
});
export type UsageEntry = typeof UsageEntry.Type;

/** Whether recording is on, since when, and every count recorded so far. */
export const UsageReport = Schema.Struct({
  enabled: Schema.Boolean,
  enabledSinceUtc: Schema.NullOr(IsoUtcInstant),
  entries: Schema.Array(UsageEntry),
});
export type UsageReport = typeof UsageReport.Type;
