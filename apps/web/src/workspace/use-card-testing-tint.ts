import { useAtomValue } from "@effect/atom-react";
import { AsyncResult } from "effect/reactivity";
import { globalSettingsAtom } from "../rpc/settings-queries.js";

/**
 * Whether an open card in Testing tints its header green (§7.17). Off, the default, leaves
 * only the green status badge, also while the settings load.
 */
export function useCardTestingTint(): boolean {
  const settings = useAtomValue(globalSettingsAtom);
  return AsyncResult.isSuccess(settings) ? (settings.value.cardTestingTint ?? false) : false;
}
