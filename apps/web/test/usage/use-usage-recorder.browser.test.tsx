import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushUsage } from "../../src/usage/usage-recorder.js";
import type { FakeProjectStore } from "../support/fake-task-tracker-server.js";
import { chooseMenuCommand } from "../support/menu-bar.js";
import { renderApp } from "../support/render-app.js";

/** Sends what the recorder collected and reports whether `name` was counted as used. */
async function recorded(
  store: FakeProjectStore,
  kind: "control" | "shortcut" | "view",
  name: string,
) {
  await flushUsage();
  return store.usage.used(kind, name);
}

const tracking = { configure: (store: FakeProjectStore) => store.usage.enable() };

describe("useUsageRecorder", () => {
  it("Counts clicked menus and commands and the page they open", async () => {
    const { store } = await renderApp(tracking);

    await chooseMenuCommand("file", "menu-app-settings");
    await expect
      .element(page.getByRole("heading", { level: 1, name: "App Settings" }))
      .toBeVisible();

    await expect.poll(() => recorded(store, "control", "menu-file")).toBe(true);
    expect(store.usage.used("control", "menu-app-settings")).toBe(true);
    await expect.poll(() => recorded(store, "view", "/settings")).toBe(true);
    expect(store.usage.entries.every((entry) => entry.surface === "main")).toBe(true);
  });

  it("Counts a shortcut the app handled and the covering page it opened", async () => {
    const { store } = await renderApp(tracking);
    await expect.element(page.getByTestId("app-shell")).toBeVisible();

    await userEvent.keyboard("{Control>}{Shift>}k{/Shift}{/Control}");

    await expect.poll(() => recorded(store, "shortcut", "Ctrl+Shift+K")).toBe(true);
    await expect.poll(() => recorded(store, "view", "/tickets")).toBe(true);
  });

  it("Notes visible controls as shown without counting a use", async () => {
    const { store } = await renderApp(tracking);
    await page.getByTestId("menu-view").click();

    await expect
      .poll(
        async () => {
          await flushUsage();
          return store.usage.entries.find((entry) => entry.name === "menu-edit")?.uses;
        },
        { timeout: 5000 },
      )
      .toBe(0);
  });

  it("Keeps nothing while tracking is off", async () => {
    const { store } = await renderApp();

    await chooseMenuCommand("file", "menu-app-settings");
    await expect
      .element(page.getByRole("heading", { level: 1, name: "App Settings" }))
      .toBeVisible();
    await flushUsage();

    expect(store.usage.entries).toEqual([]);
  });
});
