import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import type { SeedProject } from "../support/fake-task-tracker-server.js";
import { type RenderAppOptions, renderApp } from "../support/render-app.js";

const PROJECT: SeedProject = {
  name: "Billing DB",
  items: [{ title: "Fix the nightly export", dueDate: "2026-11-14", urgency: "Overdue" }],
};

const cardHeader = () =>
  page.getByRole("treeitem", { name: "Fix the nightly export" }).getByTestId("item-card-header");

async function openProject(configure?: RenderAppOptions["configure"]) {
  const app = await renderApp({
    projects: [PROJECT],
    ...(configure === undefined ? {} : { configure }),
  });
  app.history.push(`/projects/${app.store.summaries[0]!.project.id}`);
  await expect.element(cardHeader()).toBeVisible();
  return app;
}

const headerBackground = () => getComputedStyle(cardHeader().element()).backgroundColor;

describe("Card urgency tint", () => {
  it("Shows only the urgency badge by default, with an untinted header", async () => {
    await openProject();

    const badge = cardHeader().getByTestId("item-urgency");

    await expect.element(badge).toHaveTextContent("Overdue");
    expect(headerBackground()).toBe("rgba(0, 0, 0, 0)");
  });

  it("Tints the header when the setting is on", async () => {
    await openProject((store) =>
      store.settingsAndLookups.setGlobalSettings({ cardUrgencyTint: true }),
    );

    const background = headerBackground();

    expect(background).not.toBe("rgba(0, 0, 0, 0)");
  });

  it("Saves the tint choice from App Settings", async () => {
    const { store, history } = await openProject();
    history.push("/settings");
    const tint = page.getByTestId("global-card-urgency-tint");
    await expect.element(tint).not.toBeChecked();

    await tint.click();
    await page.getByTestId("save-global-settings").click();

    await expect.element(page.getByTestId("save-global-settings")).toBeDisabled();
    expect(store.settingsAndLookups.globalSettings.cardUrgencyTint).toBe(true);
  });
});
