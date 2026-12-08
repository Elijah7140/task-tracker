import { expect, it } from "@effect/vitest";
import { cardComparator, type CardSortKey, isTestingStatusName } from "../../src/index.js";
import type { CardSortOrder } from "../../src/settings/workspace-layout-choices.js";

const compareTickets = new Intl.Collator("en", { numeric: true, sensitivity: "accent" }).compare;

type Card = CardSortKey & { readonly name: string };

function card(name: string, overrides: Partial<CardSortKey> = {}): Card {
  const base = {
    dueDate: null,
    dueTime: null,
    statusRank: 0,
    ticketNumber: null,
    inTesting: false,
  };
  return { name, ...base, ...overrides };
}

const CARDS: readonly Card[] = [
  card("queued undated", { statusRank: 1 }),
  card("undated INC-10", { ticketNumber: "INC-10" }),
  card("queued tomorrow", { dueDate: "2026-12-01", statusRank: 1 }),
  card("undated INC-9", { ticketNumber: "INC-9" }),
  card("today all day", { dueDate: "2026-11-30" }),
  card("tomorrow", { dueDate: "2026-12-01" }),
  card("today at nine", { dueDate: "2026-11-30", dueTime: "09:00:00" }),
  card("undated"),
];

const sorted = (order: CardSortOrder) =>
  CARDS.toSorted(cardComparator(order, compareTickets)).map((entry) => entry.name);

it("Sorts by due date, then status, then ticket number by default", () => {
  const names = sorted("DueDateStatusTicket");

  expect(names).toEqual([
    "today at nine",
    "today all day",
    "tomorrow",
    "queued tomorrow",
    "undated INC-9",
    "undated INC-10",
    "undated",
    "queued undated",
  ]);
});

it("Sorts by status first, then due date, keeping the incoming order for ties", () => {
  const names = sorted("StatusThenDueDate");

  expect(names).toEqual([
    "today at nine",
    "today all day",
    "tomorrow",
    "undated INC-10",
    "undated INC-9",
    "undated",
    "queued tomorrow",
    "queued undated",
  ]);
});

it("Ties every card for Manual", () => {
  const names = sorted("Manual");

  expect(names).toEqual(CARDS.map((entry) => entry.name));
});

it("Puts cards in Testing last in every order, keeping the chosen order among them", () => {
  const cards = [
    card("testing today", { dueDate: "2026-11-30", inTesting: true }),
    card("undated"),
    card("testing undated", { inTesting: true }),
    card("tomorrow", { dueDate: "2026-12-01" }),
  ];

  const byDefault = cards.toSorted(cardComparator("DueDateStatusTicket", compareTickets));
  const manual = cards.toSorted(cardComparator("Manual", compareTickets));

  expect(byDefault.map((entry) => entry.name)).toEqual([
    "tomorrow",
    "undated",
    "testing today",
    "testing undated",
  ]);
  expect(manual.map((entry) => entry.name)).toEqual([
    "undated",
    "tomorrow",
    "testing today",
    "testing undated",
  ]);
});

it("Matches the Testing status by name, ignoring case and spaces", () => {
  const names = [" Testing ", "TESTING", "In testing", null];

  const matches = names.map((name) => isTestingStatusName(name));

  expect(matches).toEqual([true, true, false, false]);
});
