import type { UsageEntry } from "@task-tracker/contracts";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import type { FakeProjectStore } from "../support/fake-task-tracker-server.js";
import { renderApp } from "../support/render-app.js";
import { settleTheme, THEMES } from "../support/screenshots.js";

const card = () => page.getByTestId("usage-card");
const trackingBox = () => page.getByRole("checkbox", { name: "Record what I use" });
const rows = () => card().getByTestId("usage-row");
const rowName = (index: number) => rows().nth(index).getByTestId("usage-row-name");

const entry = (
  kind: UsageEntry["kind"],
  name: string,
  uses: number,
  surface: UsageEntry["surface"] = "main",
): UsageEntry => ({
  kind,
  name,
  surface,
  uses,
  firstSeenAtUtc: "2026-12-01T09:00:00Z",
  lastUsedAtUtc: uses > 0 ? "2026-12-07T15:30:00Z" : null,
});

function seedUsage(store: FakeProjectStore) {
  store.usage.enable();
  store.usage.fixedReport = true;
  store.usage.entries.push(
    entry("shortcut", "Ctrl+Shift+K", 42),
    entry("control", "history-undo", 17),
    entry("view", "/projects/$projectId", 12),
    entry("contextMenu", "item-row", 6),
    entry("control", "tray-pop-out", 3, "trayCard"),
    entry("control", "transfer-export-project-csv", 0),
    entry("control", "calendar-today", 0),
  );
}

async function openUsageCard(configure?: (store: FakeProjectStore) => void) {
  const app = await renderApp({ path: "/settings", configure: (store) => configure?.(store) });
  await expect.element(card()).toBeVisible();
  return app;
}

async function chooseList(label: string) {
  await card().getByTestId("usage-filter").click();
  await page.getByRole("option", { name: label, exact: true }).click();
}

describe("UsageCard", () => {
  it("Starts off and turning it on starts recording", async () => {
    const { store } = await openUsageCard();
    await expect.element(trackingBox()).not.toBeChecked();

    await trackingBox().click();

    await expect.element(trackingBox()).toBeChecked();
    await expect.element(card().getByTestId("usage-since")).toBeVisible();
    expect(store.usage.enabled).toBe(true);
  });

  it("Lists the most used first and the controls shown but never used", async () => {
    await openUsageCard(seedUsage);

    await expect.element(rowName(0)).toHaveTextContent("Ctrl+Shift+K");
    await chooseList("Shown but never used");

    await expect.element(rowName(0)).toHaveTextContent("calendar-today");
    await expect.element(rowName(1)).toHaveTextContent("transfer-export-project-csv");
    expect(rows().nth(1).element().textContent).toContain("Never");
  });

  it("Clearing asks first and then empties the report", async () => {
    const { store } = await openUsageCard(seedUsage);

    await card().getByTestId("usage-clear").click();
    await page.getByRole("button", { name: "Clear", exact: true }).click();

    await expect.element(card().getByTestId("usage-empty")).toBeVisible();
    expect(store.usage.entries).toEqual([]);
  });

  it("Turning it off keeps the counts and stops recording", async () => {
    const { store } = await openUsageCard(seedUsage);

    await trackingBox().click();

    await expect.element(trackingBox()).not.toBeChecked();
    await expect.element(card().getByTestId("usage-since")).not.toBeInTheDocument();
    expect(store.usage.enabled).toBe(false);
    expect(store.usage.entries).toHaveLength(7);
  });

  describe.each(THEMES)("in the %s theme", (theme) => {
    it("Matches the reviewed usage report baseline", async () => {
      await openUsageCard(seedUsage);
      await expect.element(rows().first()).toBeVisible();

      await settleTheme(theme);

      await expect.element(card()).toMatchScreenshot(`usage-card-${theme}`);
    });
  });
});
