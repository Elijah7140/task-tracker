import {
  convertToTicket,
  validateTicketDetail,
  type ItemEdit,
  type TicketDetailInput,
  type TodoItem,
} from "@task-tracker/core";
import { Effect, Schema } from "effect";
import type { SqlClient } from "effect/sql";
import { itemFieldValueRepository } from "../db/repositories/item-field-value-repository.js";
import { itemRepository } from "../db/repositories/item-repository.js";
import { ticketDetailRepository } from "../db/repositories/ticket-detail-repository.js";
import { ticketListRepository } from "../db/repositories/ticket-list-repository.js";
import { Guid } from "../db/storage-codecs.js";
import { checkRules } from "./check-rules.js";
import { activePriorityCheck } from "./item-custom-values.js";
import { operationTime } from "./operation-time.js";
import { appendNewTickets, ticketUndoSource } from "./ticket-ranks.js";
import { type UndoService, undoLabel } from "./undo-service.js";

const decodeNullableId = Schema.decodeEffect(Schema.NullOr(Guid));

/** What the convert dialog saves: the ticket's shared fields and its fixed fields. */
export interface ItemConvertInput {
  readonly itemId: string;
  readonly fields: Omit<ItemEdit, "recurrence" | "statusId">;
  readonly ticket: TicketDetailInput;
}

/**
 * Whether the ticket needs a place in the Tickets view: it gained a number, or its
 * priority changed, which clears its rank (§7.16).
 */
const needsRank = (item: TodoItem, ticket: TodoItem) =>
  item.ticketNumber === null || item.priorityLevelId !== ticket.priorityLevelId;

/**
 * "Convert to ticket" (§7.19) as one undoable transaction. The ToDo keeps its place,
 * children, completion, status, reminder and links. It stops repeating and loses its
 * custom field values, which tickets do not have, and gains the ticket's fixed fields.
 */
export function itemConvertOperation(sql: SqlClient.SqlClient, undo: UndoService["Service"]) {
  const items = itemRepository(sql);
  const values = itemFieldValueRepository(sql);
  const details = ticketDetailRepository(sql);
  const lists = ticketListRepository(sql);
  const requireActivePriority = activePriorityCheck(sql);

  const plan = Effect.fnUntraced(function* (item: TodoItem, input: ItemConvertInput) {
    const now = yield* operationTime;
    const priorityLevelId = yield* decodeNullableId(input.fields.priorityLevelId);
    if (priorityLevelId !== item.priorityLevelId) {
      yield* requireActivePriority(priorityLevelId);
    }
    const fields = { ...input.fields, priorityLevelId };
    const ticket = yield* checkRules(() => convertToTicket(item, fields, now));
    const entries = yield* lists.list();
    const detail = yield* checkRules(() =>
      validateTicketDetail(item.id, input.ticket, entries, null),
    );
    return { ticket, detail };
  });

  const convert = Effect.fnUntraced(function* (input: ItemConvertInput) {
    const item = yield* items.requireActive(input.itemId);
    const { ticket, detail } = yield* plan(item, input);
    const ranks = needsRank(item, ticket);
    const own = [
      { table: "TodoItem", where: sql`Id = ${item.id}` },
      { table: "ItemFieldValue", where: sql`ItemId = ${item.id}` },
      { table: "TicketDetail", where: sql`ItemId = ${item.id}` },
    ] as const;
    yield* undo.capture(
      undoLabel("Convert to ticket", item.title),
      ranks ? [...own, ticketUndoSource(sql)] : own,
    );
    // The edit writes the ticket number first, which a ticket row must have.
    yield* items.updateEdit(ticket);
    yield* items.convertToTicket(item.id);
    yield* items.saveRecurrence(ticket);
    yield* values.removeAll(item.id);
    yield* details.upsert(detail);
    if (ranks) {
      yield* appendNewTickets(sql, [item.id]);
    }
    return ticket;
  }, undo.record);

  return { convertToTicket: convert };
}
