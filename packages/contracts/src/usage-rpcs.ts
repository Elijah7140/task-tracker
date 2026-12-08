import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { RpcOperationError } from "./rpc-operation-error.js";
import { USAGE_BATCH_MAX_EVENTS, UsageEvent, UsageReport } from "./usage.js";

/**
 * Opt-in local usage tracking. Counts stay in the app's database and are never
 * sent anywhere. `RecordUsage` discards its events while tracking is off and
 * answers whether it is on.
 */
export const UsageRpcs = RpcGroup.make(
  Rpc.make("RecordUsage", {
    payload: {
      events: Schema.Array(UsageEvent).check(Schema.isMaxLength(USAGE_BATCH_MAX_EVENTS)),
    },
    success: Schema.Struct({ enabled: Schema.Boolean }),
    error: RpcOperationError,
  }),
  Rpc.make("GetUsageReport", { success: UsageReport, error: RpcOperationError }),
  Rpc.make("SetUsageTracking", {
    payload: { enabled: Schema.Boolean },
    error: RpcOperationError,
  }),
  Rpc.make("ClearUsage", { error: RpcOperationError }),
);
