import { UsageRpcs } from "@task-tracker/contracts";
import { Effect, Layer } from "effect";
import type { UsageCountRow } from "../db/repositories/usage-repository.js";
import { UsageService } from "../services/usage-service.js";
import { mapOperationError } from "./map-operation-error.js";

function entryProjection(count: UsageCountRow) {
  return {
    ...count,
    firstSeenAtUtc: count.firstSeenAtUtc.toString(),
    lastUsedAtUtc: count.lastUsedAtUtc?.toString() ?? null,
  };
}

/** Binds the usage-tracking RPCs to the usage service. */
export const usageRpcHandlers = UsageRpcs.toLayer(
  Effect.gen(function* () {
    const usage = yield* UsageService;
    return {
      RecordUsage: ({ events }) => usage.record(events).pipe(mapOperationError),
      GetUsageReport: () =>
        usage.report().pipe(
          Effect.map(({ enabledSince, counts }) => ({
            enabled: enabledSince !== null,
            enabledSinceUtc: enabledSince?.toString() ?? null,
            entries: counts.map(entryProjection),
          })),
          mapOperationError,
        ),
      SetUsageTracking: ({ enabled }) => usage.setEnabled(enabled).pipe(mapOperationError),
      ClearUsage: () => usage.clear().pipe(mapOperationError),
    };
  }),
).pipe(Layer.provide(UsageService.layer));
