import { MetadataRuleError } from "../metadata/metadata-rule-error.js";
import { editItem, type ItemEdit } from "./item-edit.js";
import type { TodoItem } from "./todo-item.js";

/**
 * Turns a ToDo into a ticket with the fields the convert dialog saves (§7.19). The ticket
 * keeps its place, completion, status and reminder. It stops repeating, because tickets do
 * not repeat, and it needs a ticket number like any other ticket.
 */
export function convertToTicket(
  item: TodoItem,
  edit: Omit<ItemEdit, "recurrence" | "statusId">,
  now: Temporal.Instant,
): TodoItem {
  if (item.kind !== "Todo") {
    throw new MetadataRuleError("Only a ToDo can be converted to a ticket.");
  }
  return editItem({ ...item, kind: "Ticket" }, { ...edit, recurrence: null }, now);
}
