import { TaskTrackerClient } from "./task-tracker-client.js";

/** Invalidated by every usage-tracking change. */
export const USAGE_KEY = "usage";

/** Whether usage tracking is on and every count recorded so far. */
export const usageReportAtom = TaskTrackerClient.query("GetUsageReport", undefined, {
  reactivityKeys: [USAGE_KEY],
});

/** Sends one batch of counts. The server discards it while tracking is off. */
export const recordUsageAtom = TaskTrackerClient.mutation("RecordUsage");

/** Turns usage tracking on or off. */
export const setUsageTrackingAtom = TaskTrackerClient.mutation("SetUsageTracking");

/** Deletes every recorded count. */
export const clearUsageAtom = TaskTrackerClient.mutation("ClearUsage");
