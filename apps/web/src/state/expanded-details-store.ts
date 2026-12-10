import { create } from "zustand";

const STORAGE_KEY = "task-tracker.expanded-card-details";
const WORKSPACE_STORAGE_KEY = "task-tracker.expanded-workspace-card-details";

type ExpandedIds = { readonly ids: ReadonlySet<string> };

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function readStoredIds(key: string): ReadonlySet<string> {
  try {
    const parsed: unknown = JSON.parse(globalThis.localStorage?.getItem(key) ?? "[]");
    return new Set(Array.isArray(parsed) ? parsed.filter(isString) : []);
  } catch {
    return new Set();
  }
}

function storeIds(key: string, ids: ReadonlySet<string>) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify([...ids]));
  } catch {
    // Storage can be unavailable. The choice then lasts while the window is open.
  }
}

/** The set with the item added or removed, or null when it already says so. */
function toggledIds(ids: ReadonlySet<string>, itemId: string, expanded: boolean) {
  if (ids.has(itemId) === expanded) {
    return null;
  }
  const next = new Set(ids);
  if (expanded) {
    next.add(itemId);
  } else {
    next.delete(itemId);
  }
  return next;
}

/**
 * The in-progress cards whose ticket Detail the user expanded past two lines (§7.18).
 * A card stays expanded until the user collapses it. The set lives in local storage, so
 * the tray card and its popped-out window share it and it outlasts hiding either one.
 */
export const useExpandedDetailsStore = create<ExpandedIds>()(() => ({
  ids: readStoredIds(STORAGE_KEY),
}));

/**
 * The workspace cards whose ticket Detail the user expanded past two lines (§7.17). It is
 * kept apart from the in-progress set, which forgets items that leave the stack.
 */
export const useWorkspaceExpandedDetailsStore = create<ExpandedIds>()(() => ({
  ids: readStoredIds(WORKSPACE_STORAGE_KEY),
}));

function replaceIds(ids: ReadonlySet<string>) {
  useExpandedDetailsStore.setState({ ids });
  storeIds(STORAGE_KEY, ids);
}

/** Expands or collapses an item's Detail on its in-progress card. */
export function setDetailExpanded(itemId: string, expanded: boolean) {
  const next = toggledIds(useExpandedDetailsStore.getState().ids, itemId, expanded);
  if (next !== null) {
    replaceIds(next);
  }
}

/** Expands or collapses an item's Detail on its workspace card. */
export function setWorkspaceDetailExpanded(itemId: string, expanded: boolean) {
  const next = toggledIds(useWorkspaceExpandedDetailsStore.getState().ids, itemId, expanded);
  if (next !== null) {
    useWorkspaceExpandedDetailsStore.setState({ ids: next });
    storeIds(WORKSPACE_STORAGE_KEY, next);
  }
}

/** Forgets expanded items that are no longer in progress, so the stored set stays small. */
export function keepExpandedDetails(itemIds: Iterable<string>) {
  const { ids } = useExpandedDetailsStore.getState();
  const kept = new Set([...itemIds].filter((id) => ids.has(id)));
  if (kept.size !== ids.size) {
    replaceIds(kept);
  }
}

/**
 * Follows changes the other in-progress window stores, so expanding a card in the
 * pop-out also shows it expanded in the tray card. Returns the unsubscribe.
 */
export function followExpandedDetails(): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      useExpandedDetailsStore.setState({ ids: readStoredIds(STORAGE_KEY) });
    }
  };
  globalThis.addEventListener("storage", onStorage);
  return () => globalThis.removeEventListener("storage", onStorage);
}
