import { useAtomSet } from "@effect/atom-react";
import { Exit } from "effect";
import { areaKey } from "../rpc/area-queries.js";
import { describeRpcFailure } from "../rpc/describe-rpc-failure.js";
import { itemFieldValuesKey } from "../rpc/field-queries.js";
import { HISTORY_KEY } from "../rpc/history-queries.js";
import { convertToTicketAtom } from "../rpc/item-mutations.js";
import { PROJECTS_KEY } from "../rpc/project-queries.js";
import { ticketKey } from "../rpc/ticket-field-queries.js";
import { TICKETS_KEY } from "../rpc/ticket-queries.js";
import { TODAY_KEY } from "../rpc/today-queries.js";
import { type AddItemDraft, buildConvertPayload } from "./add-item-draft.js";
import type { SaveNewItemResult } from "./use-save-new-item.js";

/**
 * Sends the convert dialog's ticket fields as one ConvertToTicket call (§7.19) and refreshes
 * every view that can show the item: the area, project counts, Tickets, Today, its ticket
 * fields and custom values, and the Edit menu's undo label.
 */
export function useConvertToTicket(projectId: string, folderId: string | null) {
  const convert = useAtomSet(convertToTicketAtom, { mode: "promiseExit" });

  return async (itemId: string, draft: AddItemDraft): Promise<SaveNewItemResult> => {
    const built = buildConvertPayload(draft);
    if (!built.ok) {
      return built;
    }
    const payload = { itemId, fields: built.fields, ticket: built.ticket };
    const reactivityKeys = [
      HISTORY_KEY,
      areaKey(projectId, folderId),
      PROJECTS_KEY,
      TICKETS_KEY,
      TODAY_KEY,
      ticketKey(itemId),
      itemFieldValuesKey(itemId),
    ];
    const exit = await convert({ payload, reactivityKeys });
    return Exit.isSuccess(exit)
      ? { ok: true, item: exit.value }
      : { ok: false, message: describeRpcFailure(exit.cause) };
  };
}
