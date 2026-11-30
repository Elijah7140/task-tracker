import { useAtomSet } from "@effect/atom-react";
import { setDueDateAtom } from "../rpc/item-mutations.js";
import { type ItemDateTarget, useItemDateWrite } from "./use-item-date-write.js";

/**
 * Set due date from a row menu, shared by every item row menu. It resolves
 * drafts and refreshes the same views as Push back one day; the result is true
 * once the server applied it.
 */
export function useSetDueDate() {
  const setDueDate = useAtomSet(setDueDateAtom, { mode: "promiseExit" });
  const run = useItemDateWrite("Set due date");
  return (target: ItemDateTarget, dueDate: string): Promise<boolean> =>
    run(target, (reactivityKeys) =>
      setDueDate({ payload: { itemId: target.id, dueDate }, reactivityKeys }),
    );
}
