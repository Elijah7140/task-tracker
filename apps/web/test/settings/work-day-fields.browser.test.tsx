import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { renderApp } from "../support/render-app.js";

const saveButton = () => page.getByTestId("save-global-settings");
const errorText = () => page.getByTestId("global-settings-error");

async function openSettings() {
  const app = await renderApp({ path: "/settings" });
  await expect.element(page.getByTestId("global-workday-end")).toBeVisible();
  return app;
}

describe("Work day settings", () => {
  it("Shows the default work day of 7:00 to 16:00, Monday to Friday", async () => {
    await openSettings();

    await expect.element(page.getByTestId("global-workday-start")).toHaveValue("07:00");
    await expect.element(page.getByTestId("global-workday-end")).toHaveValue("16:00");
    await expect.element(page.getByRole("checkbox", { name: "Friday" })).toBeChecked();
    await expect.element(page.getByRole("checkbox", { name: "Saturday" })).not.toBeChecked();
  });

  it("Saves a changed end time and work days together", async () => {
    const { store } = await openSettings();

    await page.getByTestId("global-workday-end").fill("17:30");
    await page.getByRole("checkbox", { name: "Friday" }).click();
    await page.getByRole("checkbox", { name: "Saturday" }).click();
    await saveButton().click();

    await expect.element(saveButton()).toBeDisabled();
    expect(store.settingsAndLookups.globalSettings.workSchedule).toEqual({
      start: "07:00:00",
      end: "17:30:00",
      days: [1, 2, 3, 4, 6],
    });
  });

  it("Refuses a work day that ends before it starts", async () => {
    await openSettings();

    await page.getByTestId("global-workday-end").fill("06:00");

    await expect.element(errorText()).toHaveTextContent("The work day must end after it starts.");
    await expect.element(saveButton()).toBeDisabled();
  });

  it("Refuses a work week with no work days", async () => {
    await openSettings();

    for (const name of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) {
      await page.getByRole("checkbox", { name }).click();
    }

    await expect.element(errorText()).toHaveTextContent("Choose at least one work day.");
    await expect.element(saveButton()).toBeDisabled();
  });
});
