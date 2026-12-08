import { USAGE_NAME_MAX_LENGTH } from "@task-tracker/contracts";

/** Elements a person presses or types into: what the recorder counts as controls. */
export const CONTROL_SELECTOR = [
  "button",
  "a[href]",
  "input:not([type=hidden])",
  "select",
  "textarea",
  "summary",
  "[role=button]",
  "[role=link]",
  "[role=menuitem]",
  "[role=menuitemcheckbox]",
  "[role=menuitemradio]",
  "[role=tab]",
  "[role=option]",
  "[role=switch]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=treeitem]",
  "[role=row]",
].join(", ");

/** Controls whose own click or typing handles Space, so Space on them is not a shortcut. */
const SPACE_HANDLED_SELECTOR =
  "button, a[href], input, select, textarea, summary, [role=button], [role=link], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=tab], [role=option], [role=switch], [role=checkbox], [role=radio], [contenteditable=true]";

const GUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const LONG_NUMBER_PATTERN = /\d{3,}/g;
const MODIFIER_KEYS = new Set(["Control", "Shift", "Alt", "AltGraph", "Meta", "CapsLock"]);
const PLAIN_SHORTCUT_KEYS = new Set(["F2", "F10", "Delete", "Tab", "ContextMenu", " "]);
const FUNCTION_KEY_PATTERN = /^F\d{1,2}$/;

/**
 * Makes a name safe to count: IDs and long numbers become placeholders, so one
 * control counts once however many rows show it, and no user data is stored.
 */
export function normalizeUsageName(raw: string): string {
  return raw
    .replace(GUID_PATTERN, "*")
    .replace(LONG_NUMBER_PATTERN, "#")
    .trim()
    .slice(0, USAGE_NAME_MAX_LENGTH);
}

function testIdOf(element: Element): string | undefined {
  const testId = element.getAttribute("data-testid")?.trim();
  return testId === undefined || testId === "" ? undefined : testId;
}

/**
 * The name a control is counted under: its `data-testid`, else its nearest
 * named ancestor's with the control's role, such as `edit-menu › menuitem`.
 * A control with neither is not counted, since its text could be user data.
 */
export function controlName(control: Element): string | undefined {
  const own = testIdOf(control);
  if (own !== undefined) {
    return normalizeUsageName(own);
  }
  const owner = control.parentElement?.closest("[data-testid]");
  const ownerId = owner === null || owner === undefined ? undefined : testIdOf(owner);
  if (ownerId === undefined) {
    return undefined;
  }
  const role = control.getAttribute("role") ?? control.tagName.toLowerCase();
  return normalizeUsageName(`${ownerId} › ${role}`);
}

/**
 * The control a click landed on. A click on a label's text is skipped: the
 * browser passes it on to the labelled control, which is counted instead.
 */
export function clickedControl(target: EventTarget | null): Element | undefined {
  if (!(target instanceof Element)) {
    return undefined;
  }
  return target.closest(CONTROL_SELECTOR) ?? undefined;
}

/** The nearest named element, for a context menu opened on something that is not a control. */
export function contextMenuName(target: EventTarget | null): string | undefined {
  if (!(target instanceof Element)) {
    return undefined;
  }
  const control = target.closest(CONTROL_SELECTOR) ?? target.closest("[data-testid]");
  return control === null ? undefined : controlName(control);
}

function keyLabel(key: string): string {
  if (key === " ") {
    return "Space";
  }
  return key.length === 1 ? key.toUpperCase() : key;
}

function keyCombo(event: KeyboardEvent): string {
  const modifiers = [
    event.ctrlKey ? "Ctrl" : undefined,
    event.altKey ? "Alt" : undefined,
    event.shiftKey ? "Shift" : undefined,
    event.metaKey ? "Meta" : undefined,
  ].filter((modifier) => modifier !== undefined);
  return [...modifiers, keyLabel(event.key)].join("+");
}

/** Whether a key press can be a shortcut: a modified key, a function key or a few named keys. */
function isShortcutKey(event: KeyboardEvent): boolean {
  if (MODIFIER_KEYS.has(event.key) || event.isComposing) {
    return false;
  }
  if (event.ctrlKey || event.altKey || event.metaKey || FUNCTION_KEY_PATTERN.test(event.key)) {
    return true;
  }
  if (event.key === " ") {
    return !(event.target instanceof Element && event.target.closest(SPACE_HANDLED_SELECTOR));
  }
  return PLAIN_SHORTCUT_KEYS.has(event.key);
}

/**
 * The name a handled shortcut is counted under, such as `Ctrl+Shift+K`. A key
 * without Ctrl, Alt or Meta, such as F2 or Delete, also names the control it
 * acted on: `F2 on item-row`. Call it only for a key press the app handled.
 */
export function shortcutName(event: KeyboardEvent): string | undefined {
  if (!isShortcutKey(event)) {
    return undefined;
  }
  const combo = keyCombo(event);
  if (event.ctrlKey || event.altKey || event.metaKey) {
    return combo;
  }
  const target = event.target instanceof Element ? event.target : null;
  const context = target === null ? undefined : contextMenuName(target);
  return normalizeUsageName(context === undefined ? combo : `${combo} on ${context}`);
}

/** The names of the visible controls under `root`, for the report's never-used list. */
export function shownControlNames(root: ParentNode): Set<string> {
  const names = new Set<string>();
  for (const control of root.querySelectorAll(CONTROL_SELECTOR)) {
    if (control.checkVisibility?.() === false) {
      continue;
    }
    const name = controlName(control);
    if (name !== undefined) {
      names.add(name);
    }
  }
  return names;
}
