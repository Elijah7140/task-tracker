import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { UPDATE_CHECK_INTERVAL_MS } from "../../src/shell/use-periodic-update-check.js";
import { FakeDesktopInstallation } from "../support/fake-desktop-installation.js";
import { renderApp } from "../support/render-app.js";
import { settleTheme, THEMES } from "../support/screenshots.js";

const updateTag = () => page.getByTestId("update-tag");
const aboutCard = () => page.getByRole("group", { name: "About" });
const settingsHeading = () => page.getByRole("heading", { level: 1, name: "App Settings" });
const downloadButton = () => page.getByRole("button", { name: "Download", exact: true });

function offerUpdate() {
  const desktop = new FakeDesktopInstallation().install();
  desktop.checkResult = { outcome: "available", version: "0.2.0" };
  return desktop;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("UpdateTag", () => {
  it("An installed build checks at launch and tags a newer release in the title bar", async () => {
    const desktop = offerUpdate();

    await renderApp();

    await expect.element(updateTag()).toHaveTextContent("Update available");
    expect(desktop.checkCount).toBe(1);
  });

  it("Shows no tag when the build is up to date", async () => {
    const desktop = new FakeDesktopInstallation().install();

    await renderApp();

    await expect.poll(() => desktop.checkCount).toBe(1);
    await expect.element(updateTag()).not.toBeInTheDocument();
  });

  it("A build that cannot update itself makes no check", async () => {
    const desktop = offerUpdate();
    desktop.installation = { ...desktop.installation, canUpdate: false };

    await renderApp();

    await expect.element(page.getByTestId("title-bar")).toBeVisible();
    await expect.element(updateTag()).not.toBeInTheDocument();
    expect(desktop.checkCount).toBe(0);
  });

  it("Checks again every hour", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const desktop = new FakeDesktopInstallation().install();
    await renderApp();
    await expect.poll(() => desktop.checkCount).toBe(1);
    desktop.checkResult = { outcome: "available", version: "0.2.0" };

    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS);

    await expect.element(updateTag()).toHaveTextContent("Update available");
    expect(desktop.checkCount).toBe(2);
  });

  it("Tags a download main already verified as ready", async () => {
    const desktop = new FakeDesktopInstallation().install();
    desktop.installation = { ...desktop.installation, readyVersion: "0.2.0" };

    await renderApp();

    await expect.element(updateTag()).toHaveTextContent("Update ready");
  });

  it("Clicking the tag opens App Settings with the About card focused", async () => {
    offerUpdate();
    await renderApp();

    await updateTag().click();

    await expect.element(settingsHeading()).toBeVisible();
    await expect.element(aboutCard()).toHaveFocus();
    await expect.element(downloadButton()).toBeVisible();
  });

  it("Pressing Enter on the tag in App Settings focuses the About card", async () => {
    offerUpdate();
    await renderApp();
    await updateTag().click();
    await expect.element(aboutCard()).toHaveFocus();
    downloadButton().element().focus();

    updateTag().element().focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(aboutCard()).toHaveFocus();
  });

  describe.each(THEMES)("in the %s theme", (theme) => {
    it("Matches the reviewed title bar baseline", async () => {
      offerUpdate();
      await renderApp();
      await expect.element(updateTag()).toBeVisible();

      await settleTheme(theme);

      await expect
        .element(page.getByTestId("title-bar"))
        .toMatchScreenshot(`title-bar-update-tag-${theme}`);
    });
  });
});
