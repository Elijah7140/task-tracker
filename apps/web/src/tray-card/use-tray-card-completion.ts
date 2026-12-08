import { Exit } from "effect";
import { rememberCompletion } from "../state/completed-here-store.js";
import type { ItemNode } from "../workspace/item-outline.js";
import type { CompletionSend, FeedbackState } from "./tray-card-feedback.js";

/**
 * Runs a write that may complete items: completing from the circle or setting a Done status.
 * The tray card shows no dialogs, so the open sub-items question and any refusal appear under
 * the card. Approval is a new request with the approved IDs, which the server revalidates (§4).
 */
export function useTrayCardCompletion(state: FeedbackState) {
  return async (node: ItemNode, send: CompletionSend, approval?: ReadonlyArray<string>) => {
    state.setBusy(true);
    state.setPending(null);
    state.setMessage(null);
    const exit = await send(approval);
    state.setBusy(false);
    rememberCompletion(node.item.id, Exit.isSuccess(exit) ? exit.value : undefined);
    if (!state.settle(exit)) {
      return;
    }
    const result = exit.value;
    if (result.kind === "needs-confirmation") {
      const { openSubItemCount: count, openSubItemIds: itemIds } = result;
      state.setPending({ node, count, itemIds, changed: approval !== undefined, send });
    } else if (result.kind === "blocked") {
      state.setMessage(result.reason);
    }
  };
}

/** Runs a completing write and asks about open sub-items under the card. */
export type TrayCardCompletion = ReturnType<typeof useTrayCardCompletion>;
