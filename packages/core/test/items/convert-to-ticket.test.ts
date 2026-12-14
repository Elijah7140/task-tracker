import { describe, expect, it } from "@effect/vitest";
import {
  convertToTicket,
  MetadataRuleError,
  RecurrenceWeekday,
  recurrenceRule,
} from "../../src/index.js";
import { item, now } from "../fixtures.js";

const due = Temporal.PlainDate.from("2026-11-13");

const ticketFields = {
  title: "Summary",
  description: "Detail",
  notes: "Notes",
  ticketNumber: " T-42 ",
  priorityLevelId: null,
  dueDate: due,
  dueTime: null,
} as const;

describe("convertToTicket", () => {
  it("Makes a ToDo a ticket with the saved fields", () => {
    const todo = item("Write the report", { completedAtUtc: now, statusId: "status" });

    const ticket = convertToTicket(todo, ticketFields, now);

    expect(ticket).toMatchObject({
      id: todo.id,
      kind: "Ticket",
      title: "Summary",
      description: "Detail",
      notes: "Notes",
      ticketNumber: "T-42",
      dueDate: due,
      completedAtUtc: now,
      statusId: "status",
    });
  });

  it("Stops repeating, because tickets do not repeat", () => {
    const weekly = recurrenceRule("Weekly", { weekdays: RecurrenceWeekday.Friday });
    const todo = item("Weekly", { dueDate: due, recurrence: weekly, recurrenceSeriesId: "series" });

    const ticket = convertToTicket(todo, ticketFields, now);

    expect(ticket.recurrence).toBeNull();
  });

  it("Needs a ticket number", () => {
    const todo = item("Write the report");

    const convert = () => convertToTicket(todo, { ...ticketFields, ticketNumber: "  " }, now);

    expect(convert).toThrow(new MetadataRuleError("A ticket needs a ticket number."));
  });

  it("Refuses an item that is already a ticket", () => {
    const ticket = item("Ticket", { kind: "Ticket", ticketNumber: "T-1" });

    const convert = () => convertToTicket(ticket, ticketFields, now);

    expect(convert).toThrow(new MetadataRuleError("Only a ToDo can be converted to a ticket."));
  });
});
