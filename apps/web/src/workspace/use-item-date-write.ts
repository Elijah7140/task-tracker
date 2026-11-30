import type { Exit } from "effect";
import { useRef } from "react";
import { reportFailure } from "../dialogs/report-failure.js";
import type { RpcFailure } from "../rpc/describe-rpc-failure.js";
import { areaKey } from "../rpc/area-queries.js";
import { CALENDAR_KEY } from "../rpc/calendar-queries.js";
import { HISTORY_KEY } from "../rpc/history-queries.js";
import { PROJECTS_KEY } from "../rpc/project-queries.js";
import { useRunReturnGuards } from "../shell/return-guards.js";
import { isPageCovered, runReturnPageWrite } from "../state/return-page-store.js";

/** The item a row-menu date write moves and the area whose list shows it. */
export interface ItemDateTarget {
  readonly id: string;
  readonly projectId: string;
  readonly folderId: string | null;
}

/** Sends one date write with the reactivity keys it should refresh. */
export type ItemDateSend = (
  reactivityKeys: ReadonlyArray<string>,
) => Promise<Exit.Exit<unknown, RpcFailure>>;

/**
 * Runs a row-menu write that moves one item's due date, as Push back one day
 * and Set due date do. In the workspace an unsaved editor draft is resolved
 * first. On a covering page the page behind is marked out of date and Back
 * waits for the write. The item's area, project counts, Calendar and Search
 * (through the history key) refresh after a save; a refusal shows the server's
 * reason under `title`. One write runs at a time, and the result is true once
 * the server applied it.
 */
export function useItemDateWrite(title: string) {
  const resolveDrafts = useRunReturnGuards();
  const running = useRef(false);

  const save = async (target: ItemDateTarget, send: ItemDateSend) => {
    const keys = [
      HISTORY_KEY,
      areaKey(target.projectId, target.folderId),
      PROJECTS_KEY,
      CALENDAR_KEY,
    ];
    return reportFailure(title, await send(keys));
  };

  return async (target: ItemDateTarget, send: ItemDateSend): Promise<boolean> => {
    if (running.current) {
      return false;
    }
    running.current = true;
    try {
      if (isPageCovered()) {
        return await runReturnPageWrite(() => save(target, send));
      }
      return (await resolveDrafts()) && (await save(target, send));
    } finally {
      running.current = false;
    }
  };
}
