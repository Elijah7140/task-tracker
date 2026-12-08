import { describe, expect, it } from "vitest";
import { UsageBuffer } from "../../src/usage/usage-buffer.js";

describe("UsageBuffer", () => {
  it("Adds up repeated uses of one name", () => {
    const buffer = new UsageBuffer("main");

    buffer.use("control", "history-undo");
    buffer.use("control", "history-undo");
    buffer.use("shortcut", "Ctrl+Z");

    expect(buffer.drain()).toEqual([
      { kind: "control", name: "history-undo", surface: "main", uses: 2 },
      { kind: "shortcut", name: "Ctrl+Z", surface: "main", uses: 1 },
    ]);
  });

  it("Reports a shown control once per session", () => {
    const buffer = new UsageBuffer("trayCard");

    buffer.show(["tray-pop-out"]);
    const first = buffer.drain();
    buffer.show(["tray-pop-out"]);

    expect(first).toEqual([
      { kind: "control", name: "tray-pop-out", surface: "trayCard", uses: 0 },
    ]);
    expect(buffer.drain()).toEqual([]);
  });

  it("Does not report a used control again as shown", () => {
    const buffer = new UsageBuffer("main");
    buffer.use("control", "new-project-button");
    buffer.drain();

    buffer.show(["new-project-button"]);

    expect(buffer.size).toBe(0);
  });

  it("Clearing forgets what was already reported as shown", () => {
    const buffer = new UsageBuffer("main");
    buffer.show(["a"]);
    buffer.drain();

    buffer.clear();
    buffer.show(["a"]);

    expect(buffer.drain()).toHaveLength(1);
  });

  it("Drains at most one batch at a time", () => {
    const buffer = new UsageBuffer("main");
    buffer.show(Array.from({ length: 501 }, (_, index) => `control-${index}`));

    const first = buffer.drain();

    expect(first).toHaveLength(500);
    expect(buffer.drain()).toHaveLength(1);
  });
});
