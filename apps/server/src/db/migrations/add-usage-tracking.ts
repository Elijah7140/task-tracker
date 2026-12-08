import { applyDdl } from "./apply-ddl.js";

/**
 * Opt-in local usage counts. `UsageTracking` holds at most one row, present
 * while tracking is on. `UsageCount` keeps one count per kind, name and window;
 * a count of 0 means the control was shown but never used. Neither table takes
 * part in undo, export or import.
 */
export const usageTrackingSchema = [
  `CREATE TABLE "UsageTracking" (
    "Id" INTEGER NOT NULL CONSTRAINT "PK_UsageTracking" PRIMARY KEY CHECK ("Id" = 1),
    "EnabledSinceUtc" TEXT NOT NULL
)`,
  `CREATE TABLE "UsageCount" (
    "Kind" TEXT NOT NULL,
    "Name" TEXT NOT NULL,
    "Surface" TEXT NOT NULL,
    "Uses" INTEGER NOT NULL CHECK ("Uses" >= 0),
    "FirstSeenAtUtc" TEXT NOT NULL,
    "LastUsedAtUtc" TEXT NULL,
    CONSTRAINT "PK_UsageCount" PRIMARY KEY ("Kind", "Name", "Surface")
)`,
];

export default applyDdl(usageTrackingSchema);
