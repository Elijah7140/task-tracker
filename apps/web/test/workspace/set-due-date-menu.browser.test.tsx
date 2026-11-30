import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { SeedItem } from "../support/fake-area-items.js";
import { menuTrigger } from "../support/menu-bar.js";
import { renderApp } from "../support/render-app.js";
import { settleTheme, THEMES } from "../support/screenshots.js";
import { createTestClock } from "../support/test-clock.js";

const ITEMS: ReadonlyArray<SeedItem> = [
  {
    title: "Overdue report",
    dueDate: "2026-11-10",
    dueTime: "15:30:00",
    children: [{ title: "Gather figures", dueDate: "2026-11-10" }],
  },
  { title: "Someday" },
  { title: "Shipped", dueDate: "2026-11-10", completedAtUtc: "2026-11-12T10:00:00Z" },
];

const item = (title: string) => page.getByRole("treeitem", { name: title, exact: true });
const setDueDateRow = () => page.getByTestId("item-menu-set-due-date");
const choice = (name: string) => page.getByRole("menuitemradio", { name });

async function openWorkspace(now = "2026-12-02T12:00:00Z") {
  const testClock = createTestClock();
  await testClock.setTime(now);
  const app = await renderApp({
    projects: [{ name: "Ops", items: ITEMS }],
    clock: testClock.clock,
  });
  const projectId = app.store.summaries[0]!.project.id;
  app.history.push(`/projects/${projectId}`);
  await expect.element(item("Overdue report")).toBeVisible();
  const stored = (title: string) => app.store.findItemByTitle(projectId, null, title)?.item;
  const writes = () => app.store.calls.filter((call) => call === "SetDueDate").length;
  return { ...app, stored, writes };
}

async function openSubmenu(title: string) {
  await item(title).getByTestId("item-title").first().click({ button: "right" });
  await setDueDateRow().click();
}

describe("Set due date in the workspace", () => {
  it("Offers the next four Fridays", async () => {
    await openWorkspace();

    await openSubmenu("Overdue report");

    const choices = page.getByTestId("item-menu-set-due-date-choice");
    await expect.element(choices.nth(3)).toBeVisible();
    expect(choices.elements().map((element) => element.textContent)).toEqual([
      "Fri, Dec 4",
      "Fri, Dec 11",
      "Fri, Dec 18",
      "Fri, Dec 25",
    ]);
  });

  it("Includes today when today is a Friday", async () => {
    await openWorkspace("2026-12-04T12:00:00Z");

    await openSubmenu("Overdue report");

    await expect.element(choice("Fri, Dec 4 (today)")).toBeVisible();
    await expect.element(choice("Fri, Dec 25")).toBeVisible();
  });

  it("Moves the due date, keeps its time and leaves its sub-item", async () => {
    const { stored, writes } = await openWorkspace();

    await openSubmenu("Overdue report");
    await choice("Fri, Dec 11").click();

    await expect.poll(() => stored("Overdue report")?.dueDate).toBe("2026-12-11");
    expect(stored("Overdue report")).toMatchObject({ dueTime: "15:30:00" });
    expect(stored("Gather figures")?.dueDate).toBe("2026-11-10");
    expect(writes()).toBe(1);
  });

  it("Checks the current Friday and gives an undated item a date", async () => {
    const { stored } = await openWorkspace();
    await openSubmenu("Someday");
    await choice("Fri, Dec 4").click();
    await expect.poll(() => stored("Someday")?.dueDate).toBe("2026-12-04");

    await openSubmenu("Someday");

    await expect.element(choice("Fri, Dec 4")).toHaveAttribute("aria-checked", "true");
  });

  it("Chooses a Friday from the keyboard menu", async () => {
    const { stored } = await openWorkspace();
    await item("Overdue report").getByTestId("item-title").first().click();

    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    await expect.element(setDueDateRow()).toBeVisible();
    (setDueDateRow().element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(choice("Fri, Dec 4")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");

    await expect.poll(() => stored("Overdue report")?.dueDate).toBe("2026-12-11");
  });

  it("Records one undo step named after the item", async () => {
    const { stored } = await openWorkspace();
    await openSubmenu("Overdue report");
    await choice("Fri, Dec 18").click();
    await expect.poll(() => stored("Overdue report")?.dueDate).toBe("2026-12-18");

    await menuTrigger("edit").click();
    await page.getByRole("menuitem", { name: "Undo: Set due date of 'Overdue report'" }).click();

    await expect.poll(() => stored("Overdue report")?.dueDate).toBe("2026-11-10");
  });

  it("Shows the row disabled with the reason for a completed item", async () => {
    const { writes } = await openWorkspace();
    await page.getByTestId("completed-section-toggle").click();

    await item("Shipped").getByTestId("item-title").first().click({ button: "right" });

    await expect.element(setDueDateRow()).toHaveAttribute("aria-disabled", "true");
    await expect
      .element(setDueDateRow())
      .toHaveAccessibleDescription("Completed items cannot be rescheduled.");
    expect(writes()).toBe(0);
  });
});

describe("baselines", () => {
  describe.each(THEMES)("in the %s theme", (theme) => {
    it("Matches the reviewed Set due date submenu baseline", async () => {
      await openWorkspace();
      await settleTheme(theme);

      await openSubmenu("Overdue report");

      await expect.element(choice("Fri, Dec 25")).toBeVisible();
      await expect
        .element(page.getByTestId("app-shell"))
        .toMatchScreenshot(`set-due-date-menu-${theme}`);
    });
  });
});
