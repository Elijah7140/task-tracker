import { useAtomValue } from "@effect/atom-react";
import { AsyncResult } from "effect/reactivity";
import { globalSettingsAtom } from "../rpc/settings-queries.js";

/**
 * Whether open cards tint their header with the urgency color (§6.3, §7.17). Off, the
 * default, leaves only the urgency badge, also while the settings load.
 */
export function useCardUrgencyTint(): boolean {
  const settings = useAtomValue(globalSettingsAtom);
  return AsyncResult.isSuccess(settings) ? (settings.value.cardUrgencyTint ?? false) : false;
}
