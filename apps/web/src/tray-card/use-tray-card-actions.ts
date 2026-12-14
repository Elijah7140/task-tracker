import { useAtomSet } from "@effect/atom-react";
import { isBlankText } from "@task-tracker/contracts";
import { openItemFromTrayCard } from "../native/open-item-from-tray-card.js";
import { areaKey } from "../rpc/area-queries.js";
import { CALENDAR_KEY } from "../rpc/calendar-queries.js";
import { HISTORY_KEY } from "../rpc/history-queries.js";
import { IN_PROGRESS_KEY } from "../rpc/in-progress-queries.js";
import { createItemAtom, editItemAtom, setItemCompletedAtom } from "../rpc/item-mutations.js";
import { PROJECTS_KEY } from "../rpc/project-queries.js";
import { markCompletedHere } from "../state/completed-here-store.js";
import type { ItemNode } from "../workspace/item-outline.js";
import { editedFields, type ItemActions } from "../workspace/use-item-actions.js";
import { useSingleRunPerItem } from "../workspace/use-single-run-per-item.js";
import {
  type FeedbackState,
  type TrayCardArea,
  type TrayCardFeedback,
  useFeedbackState,
} from "./tray-card-feedback.js";
import { type TrayCardCompletion, useTrayCardCompletion } from "./use-tray-card-completion.js";
import { useTrayCardMenuActions } from "./use-tray-card-menu-actions.js";

/**
 * Completing or reopening an item of the card. As in the workspace, a completed item is
 * remembered first, so with Auto-hide completed off it stays in place (§6.2).
 */
function useCompletion(area: TrayCardArea, keys: ReadonlyArray<string>, run: TrayCardCompletion) {
  const setCompleted = useAtomSet(setItemCompletedAtom, { mode: "promiseExit" });
  return async (node: ItemNode) => {
    const completed = node.item.completedAtUtc === null;
    const { projectId, folderId } = area;
    const base = { projectId, folderId, itemId: node.item.id, completed };
    if (completed) {
      markCompletedHere([node.item.id]);
    }
    await run(node, (approval) =>
      setCompleted({
        payload: approval === undefined ? base : { ...base, confirmedOpenItemIds: approval },
        reactivityKeys: [...keys],
      }),
    );
  };
}

/** Adds a titled ToDo from the card's add line or an outline row's inline add (§7.17). */
function useAddOutlineItem(area: TrayCardArea, keys: ReadonlyArray<string>, state: FeedbackState) {
  const create = useAtomSet(createItemAtom, { mode: "promiseExit" });
  return async (parentItemId: string, title: string, afterItemId?: string) => {
    if (isBlankText(title)) {
      return null;
    }
    state.setMessage(null);
    const { projectId, folderId } = area;
    const placement = afterItemId === undefined ? {} : { afterItemId };
    const exit = await create({
      payload: { projectId, folderId, parentItemId, title, ...placement },
      reactivityKeys: [...keys],
    });
    return state.settle(exit) ? exit.value.id : null;
  };
}

/** Saves the card's inline notes as one undoable edit; blank notes clear them (§7.17). */
function useSaveNotes(keys: ReadonlyArray<string>, state: FeedbackState) {
  const edit = useAtomSet(editItemAtom, { mode: "promiseExit" });
  return async (node: ItemNode, notes: string) => {
    const saved = isBlankText(notes) ? null : notes;
    if (saved === (node.item.notes ?? null)) {
      return true;
    }
    state.setMessage(null);
    const fields = editedFields(node.item, { notes: saved });
    const exit = await edit({
      payload: { itemId: node.item.id, fields },
      reactivityKeys: [...keys],
    });
    return state.settle(exit);
  };
}

/** Brings the main window forward with the item opened, as clicking a tray row did. */
const openInMainWindow = (node: ItemNode) => void openItemFromTrayCard(node.item.id);

const nothing = async () => undefined;

/**
 * Card controls the tray card does not offer (§7.18): drags, add and convert dialogs, renames, deletes,
 * moves and the Detail toggle, since a tray card always shows the Detail. Its cards and
 * menus never call them.
 */
const UNOFFERED = {
  addItem: () => undefined,
  convertToTicket: () => undefined,
  quickAdd: async () => false,
  addSubItem: nothing,
  renameItem: nothing,
  deleteItem: nothing,
  restoreBatch: nothing,
  indentItem: nothing,
  outdentItem: nothing,
  moveItemToArea: nothing,
  reorderByOffset: nothing,
  dropItem: nothing,
  setDetailOnCard: nothing,
} satisfies Partial<ItemActions>;

/** The question's answers: Complete resends the asked write with the approved IDs. */
function feedbackOf(state: FeedbackState, run: TrayCardCompletion): TrayCardFeedback {
  const { pending } = state;
  return {
    busy: state.busy,
    pending,
    message: state.message,
    confirm: () =>
      pending === null ? nothing() : run(pending.node, pending.send, pending.itemIds),
    cancel: () => state.setPending(null),
  };
}

/**
 * The item actions of one tray card (§7.18): complete and reopen, add from the add lines,
 * save notes, the item menu's status, priority, date and repeat changes, and open in the
 * main window. Writes use the workspace's requests, so each is the same undo step, and every
 * applied write tells the app's other windows to reload.
 */
export function useTrayCardActions(area: TrayCardArea): {
  readonly actions: ItemActions;
  readonly feedback: TrayCardFeedback;
} {
  const keys = [
    HISTORY_KEY,
    IN_PROGRESS_KEY,
    areaKey(area.projectId, area.folderId),
    PROJECTS_KEY,
    CALENDAR_KEY,
  ];
  const once = useSingleRunPerItem();
  const state = useFeedbackState();
  const run = useTrayCardCompletion(state);
  const complete = useCompletion(area, keys, run);
  const actions: ItemActions = {
    ...UNOFFERED,
    ...useTrayCardMenuActions(keys, state, run),
    editItem: openInMainWindow,
    openItem: openInMainWindow,
    addOutlineItem: useAddOutlineItem(area, keys, state),
    saveNotes: useSaveNotes(keys, state),
    toggleComplete: once("toggleComplete", complete),
  };
  return { actions, feedback: feedbackOf(state, run) };
}
