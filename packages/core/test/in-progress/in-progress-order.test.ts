import { expect, it } from "@effect/vitest";
import {
  cardComparator,
  compareInProgress,
  type CardSortKey,
  type InProgressSortKey,
} from "../../src/index.js";

const compareText = (left: string, right: string) => left.localeCompare(right);
const compareCards = cardComparator("DueDateStatusTicket", compareText);

function key(
  title: string,
  overrides: Partial<Omit<InProgressSortKey, "card">> & { card?: Partial<CardSortKey> } = {},
): InProgressSortKey {
  const card = {
    dueDate: null,
    dueTime: null,
    statusRank: 0,
    ticketNumber: null,
    inTesting: false,
  };
  return {
    title,
    projectRank: 0,
    priorityRank: null,
    ...overrides,
    card: { ...card, ...overrides.card },
  };
}

function order(keys: readonly InProgressSortKey[]): string[] {
  return keys
    .toSorted((left, right) => compareInProgress(left, right, compareCards, compareText))
    .map((k) => k.title);
}

it("Groups items by project order before anything else", () => {
  const keys = [
    key("second project, due today", { projectRank: 1, card: { dueDate: "2026-11-30" } }),
    key("first project, undated", { projectRank: 0 }),
  ];

  const titles = order(keys);

  expect(titles).toEqual(["first project, undated", "second project, due today"]);
});

it("Orders a project's items by priority with no priority first, like the card grid", () => {
  const keys = [
    key("low", { priorityRank: 2 }),
    key("no priority"),
    key("high", { priorityRank: 0 }),
  ];

  const titles = order(keys);

  expect(titles).toEqual(["no priority", "high", "low"]);
});

it("Breaks priority ties by the card order and then by title", () => {
  const keys = [
    key("b undated", { priorityRank: 1 }),
    key("next week", { priorityRank: 1, card: { dueDate: "2026-12-07" } }),
    key("a undated", { priorityRank: 1 }),
    key("today", { priorityRank: 1, card: { dueDate: "2026-11-30" } }),
  ];

  const titles = order(keys);

  expect(titles).toEqual(["today", "next week", "a undated", "b undated"]);
});
