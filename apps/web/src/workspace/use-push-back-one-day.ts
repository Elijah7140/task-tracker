import { useAtomSet } from "@effect/atom-react";
import { pushBackOneDayAtom } from "../rpc/item-mutations.js";
import { type ItemDateTarget, useItemDateWrite } from "./use-item-date-write.js";

/** The item a push back moves and the area whose list shows it. */
export type PushBackTarget = ItemDateTarget;

/**
 * Push back one day (§7.14), shared by the workspace, Search, Calendar, Today
 * and Tickets. See {@link useItemDateWrite} for draft handling, refreshes and
 * refusals. The result is true once the server applied it.
 */
export function usePushBackOneDay() {
  const pushBack = useAtomSet(pushBackOneDayAtom, { mode: "promiseExit" });
  const run = useItemDateWrite("Push back one day");
  return (target: PushBackTarget): Promise<boolean> =>
    run(target, (reactivityKeys) => pushBack({ payload: { itemId: target.id }, reactivityKeys }));
}
