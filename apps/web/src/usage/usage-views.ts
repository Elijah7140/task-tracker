import type { UsageEntry, UsageKind, UsageSurface } from "@task-tracker/contracts";

/** The report's lists. */
export type UsageFilter = "used" | "neverUsed" | "shortcut" | "contextMenu" | "view";

/** Filter choices in the order the report offers them. */
export const USAGE_FILTERS: ReadonlyArray<{ readonly value: UsageFilter; readonly label: string }> =
  [
    { value: "used", label: "Most used" },
    { value: "neverUsed", label: "Shown but never used" },
    { value: "shortcut", label: "Keyboard shortcuts" },
    { value: "contextMenu", label: "Context menus" },
    { value: "view", label: "Pages and windows" },
  ];

/** How the report names each kind. */
export const USAGE_KIND_LABELS: Readonly<Record<UsageKind, string>> = {
  control: "Control",
  shortcut: "Shortcut",
  contextMenu: "Context menu",
  view: "Page",
};

/** How the report names each window. */
export const USAGE_SURFACE_LABELS: Readonly<Record<UsageSurface, string>> = {
  main: "Main window",
  trayCard: "Tray card",
  inProgressWindow: "In-progress window",
  addTickets: "Add tickets",
};

function matches(entry: UsageEntry, filter: UsageFilter): boolean {
  switch (filter) {
    case "used":
      return entry.uses > 0;
    case "neverUsed":
      return entry.uses === 0;
    default:
      return entry.kind === filter && entry.uses > 0;
  }
}

/**
 * The entries one list shows. Used lists sort by uses, most first; the
 * never-used list sorts by name so related controls sit together.
 */
export function filterUsage(
  entries: ReadonlyArray<UsageEntry>,
  filter: UsageFilter,
): ReadonlyArray<UsageEntry> {
  const shown = entries.filter((entry) => matches(entry, filter));
  return filter === "neverUsed"
    ? shown.toSorted((left, right) => left.name.localeCompare(right.name))
    : shown.toSorted(
        (left, right) => right.uses - left.uses || left.name.localeCompare(right.name),
      );
}
