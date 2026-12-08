import { useAtomSet } from "@effect/atom-react";
import {
  pushBackOneDayAtom,
  setDueDateAtom,
  setItemPriorityAtom,
  setItemStatusAtom,
  skipRepeatAtom,
  stopRepeatingAtom,
} from "../rpc/item-mutations.js";
import { markCompletedHere } from "../state/completed-here-store.js";
import { LAST_REPEAT_MESSAGE } from "../state/status-notice-store.js";
import type { ItemNode } from "../workspace/item-outline.js";
import { useSingleRunPerItem } from "../workspace/use-single-run-per-item.js";
import type { Exited, FeedbackState } from "./tray-card-feedback.js";
import type { TrayCardCompletion } from "./use-tray-card-completion.js";

/** Sends one write with the card's reactivity keys. */
type Send<Value> = (reactivityKeys: Array<string>) => Promise<Exited<Value>>;

/** Runs a plain write of the card, showing a refusal under it. Resolves the value, if any. */
function useCardWrite(keys: ReadonlyArray<string>, state: FeedbackState) {
  return async <Value>(send: Send<Value>): Promise<Value | undefined> => {
    state.setMessage(null);
    const exit = await send([...keys]);
    return state.settle(exit) ? exit.value : undefined;
  };
}

/**
 * Set status from the card's menu. A Done status completes the item, so it asks about open
 * sub-items under the card as the circle does (§6.1).
 */
function useSetStatus(keys: ReadonlyArray<string>, run: TrayCardCompletion) {
  const setStatus = useAtomSet(setItemStatusAtom, { mode: "promiseExit" });
  return async (node: ItemNode, statusId: string | null) => {
    if (statusId === node.item.statusId) {
      return;
    }
    markCompletedHere([node.item.id]);
    const payload = { itemId: node.item.id, statusId };
    await run(node, (approval) =>
      setStatus({
        payload: approval === undefined ? payload : { ...payload, confirmedOpenItemIds: approval },
        reactivityKeys: [...keys],
      }),
    );
  };
}

/** Skip this one (§7.11), explaining under the card when there is no next date. */
function useSkipRepeat(keys: ReadonlyArray<string>, state: FeedbackState) {
  const skip = useAtomSet(skipRepeatAtom, { mode: "promiseExit" });
  const write = useCardWrite(keys, state);
  return async (node: ItemNode) => {
    const skipped = await write((reactivityKeys) =>
      skip({ payload: { itemId: node.item.id }, reactivityKeys }),
    );
    if (skipped === false) {
      state.setMessage(`${LAST_REPEAT_MESSAGE} There is no next date to skip to.`);
    }
  };
}

/**
 * The tray card's item menu writes (§7.18): status, priority, push back, due date and
 * repeats. They send the workspace's requests, so each
 * is the same undo step, and report a refusal under the card instead of in a dialog.
 */
export function useTrayCardMenuActions(
  keys: ReadonlyArray<string>,
  state: FeedbackState,
  run: TrayCardCompletion,
) {
  const once = useSingleRunPerItem();
  const write = useCardWrite(keys, state);
  const setPriority = useAtomSet(setItemPriorityAtom, { mode: "promiseExit" });
  const pushBack = useAtomSet(pushBackOneDayAtom, { mode: "promiseExit" });
  const setDueDate = useAtomSet(setDueDateAtom, { mode: "promiseExit" });
  const stop = useAtomSet(stopRepeatingAtom, { mode: "promiseExit" });
  const itemId = (node: ItemNode) => ({ itemId: node.item.id });
  return {
    setStatus: once("setStatus", useSetStatus(keys, run)),
    setPriority: once("setPriority", async (node: ItemNode, priorityLevelId: string | null) => {
      if (priorityLevelId !== node.item.priorityLevelId) {
        const payload = { ...itemId(node), priorityLevelId };
        await write((reactivityKeys) => setPriority({ payload, reactivityKeys }));
      }
    }),
    pushBack: once("pushBack", async (node: ItemNode) => {
      await write((reactivityKeys) => pushBack({ payload: itemId(node), reactivityKeys }));
    }),
    setDueDate: once("setDueDate", async (node: ItemNode, dueDate: string) => {
      const payload = { ...itemId(node), dueDate };
      await write((reactivityKeys) => setDueDate({ payload, reactivityKeys }));
    }),
    skipRepeat: once("skipRepeat", useSkipRepeat(keys, state)),
    stopRepeating: once("stopRepeating", async (node: ItemNode) => {
      await write((reactivityKeys) => stop({ payload: itemId(node), reactivityKeys }));
    }),
  };
}
