import { describe, expect, it } from "vitest";
import {
  STARTED_WITH_SYSTEM_ARG,
  startedWithSystem,
  startsInTray,
  type StartupWindowState,
  withoutStartupArgument,
} from "../src/startup-launch.js";

const atSignIn: StartupWindowState = {
  startedWithSystem: true,
  keepRunningInTray: true,
  trayIconShown: true,
};

describe("startedWithSystem", () => {
  it("Recognises the argument the start-with-system entry passes", () => {
    const args = ["--user-data-dir=/tmp/profile", STARTED_WITH_SYSTEM_ARG];

    const started = startedWithSystem(args);

    expect(started).toBe(true);
  });

  it("A launch without the argument is the user's", () => {
    const args = ["--user-data-dir=/tmp/profile"];

    const started = startedWithSystem(args);

    expect(started).toBe(false);
  });
});

describe("withoutStartupArgument", () => {
  it("Removes only the start-with-system argument", () => {
    const args = ["app", STARTED_WITH_SYSTEM_ARG, "--flag"];

    const kept = withoutStartupArgument(args);

    expect(kept).toEqual(["app", "--flag"]);
  });
});

describe("startsInTray", () => {
  it("A launch at sign-in with the tray setting on and an icon shown opens into the tray", () => {
    const state = atSignIn;

    const hidden = startsInTray(state);

    expect(hidden).toBe(true);
  });

  it.each<[string, Partial<StartupWindowState>]>([
    ["a launch by the user", { startedWithSystem: false }],
    ["the tray setting off", { keepRunningInTray: false }],
    ["no tray icon shown", { trayIconShown: false }],
  ])("The window shows for %s", (_name, change) => {
    const state = { ...atSignIn, ...change };

    const hidden = startsInTray(state);

    expect(hidden).toBe(false);
  });
});
