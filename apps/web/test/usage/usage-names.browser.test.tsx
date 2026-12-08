import { afterEach, describe, expect, it } from "vitest";
import {
  clickedControl,
  controlName,
  normalizeUsageName,
  shortcutName,
  shownControlNames,
} from "../../src/usage/usage-names.js";

function mount(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.append(host);
  return host;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("usage names", () => {
  it("Replaces IDs and long numbers so rows count as one control", () => {
    const name = normalizeUsageName("row-019A0000-0000-7000-8000-000000000CCC-ticket-12345");

    expect(name).toBe("row-*-ticket-#");
  });

  it("Names a control by its test ID, else by its named ancestor and role", () => {
    const host = mount(
      `<div data-testid="edit-menu"><button data-testid="history-undo">Undo</button><div role="menuitem">Secret title</div></div>`,
    );

    const [named, unnamed] = [...host.querySelectorAll("button, [role=menuitem]")];

    expect(controlName(named!)).toBe("history-undo");
    expect(controlName(unnamed!)).toBe("edit-menu › menuitem");
  });

  it("Finds the control a click landed on and skips label text", () => {
    const host = mount(
      `<button data-testid="save"><span id="inner">Save</span></button><label><span id="text">Label</span></label>`,
    );

    expect(clickedControl(host.querySelector("#inner"))).toBe(host.querySelector("button"));
    expect(clickedControl(host.querySelector("#text"))).toBeUndefined();
  });

  it("Names modified shortcuts by their keys and plain keys with their control", () => {
    const host = mount(`<div role="treeitem" data-testid="item-row" tabindex="0"></div>`);
    const row = host.querySelector("[role=treeitem]")!;
    const press = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent("keydown", { bubbles: true, ...init });
      let name: string | undefined;
      row.addEventListener("keydown", () => (name = shortcutName(event)), { once: true });
      row.dispatchEvent(event);
      return name;
    };

    expect(press({ key: "k", ctrlKey: true, shiftKey: true })).toBe("Ctrl+Shift+K");
    expect(press({ key: "F2" })).toBe("F2 on item-row");
    expect(press({ key: "a" })).toBeUndefined();
    expect(press({ key: "Control", ctrlKey: true })).toBeUndefined();
  });

  it("Does not count Space on a button as a shortcut", () => {
    const host = mount(`<button data-testid="save">Save</button>`);
    const button = host.querySelector("button")!;
    const event = new KeyboardEvent("keydown", { key: " ", bubbles: true });
    let name: string | undefined = "unset";
    button.addEventListener("keydown", () => (name = shortcutName(event)), { once: true });

    button.dispatchEvent(event);

    expect(name).toBeUndefined();
  });

  it("Lists the visible named controls", () => {
    const host = mount(
      `<button data-testid="shown">A</button><button data-testid="hidden" style="display:none">B</button><button>C</button>`,
    );

    expect([...shownControlNames(host)]).toEqual(["shown"]);
  });
});
