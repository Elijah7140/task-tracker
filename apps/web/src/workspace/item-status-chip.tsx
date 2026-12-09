import { cx } from "../ui/class-names.js";
import { isTestingStatusName } from "./status-rank.js";

/**
 * Displays the item's current workflow status, including a stored archived status. A chip
 * that may `wrap` shows the whole name over several lines, as on a card (§7.17); otherwise a
 * long name is cut off to keep a one-line row. A Testing status reads like an urgency badge:
 * a green dot and word on a soft green pill. A `stacked` chip leaves its placement to a
 * column it shares with other badges; otherwise it pushes itself to the row's right end.
 */
export function ItemStatusChip({
  name,
  wrap = false,
  stacked = false,
}: {
  readonly name: string | undefined;
  readonly wrap?: boolean | undefined;
  readonly stacked?: boolean | undefined;
}) {
  if (name === undefined) {
    return null;
  }
  const testing = isTestingStatusName(name);
  return (
    <span
      data-testid="item-status-chip"
      data-status-testing={testing ? "" : undefined}
      title={wrap ? undefined : name}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs",
        stacked ? "max-w-full" : "ml-auto max-w-[45%] shrink-0",
        testing ? "bg-testing-soft font-medium text-testing" : "bg-hover text-fg-muted",
      )}
    >
      {testing ? (
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-testing" />
      ) : null}
      <span className={cx("min-w-0", wrap ? "[overflow-wrap:anywhere]" : "truncate")}>{name}</span>
    </span>
  );
}
