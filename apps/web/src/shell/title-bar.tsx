import { RemindersPopover } from "../reminders/reminders-popover.js";
import { MenuBar, type MenuBarProps } from "./menu-bar.js";
import { UpdateTag } from "./update-tag.js";
import { usePeriodicUpdateCheck } from "./use-periodic-update-check.js";

/**
 * The bar across the top of the window, below the system title bar that
 * names the app (§8). It holds the menu bar, and the
 * Reminders panel drops down from its right end, where the update tag sits
 * below the window controls.
 */
export function TitleBar(props: MenuBarProps) {
  usePeriodicUpdateCheck();
  return (
    <header
      data-testid="title-bar"
      className="flex h-10 shrink-0 items-center gap-2 border-b border-line bg-sidebar pr-3 pl-3.5"
    >
      <MenuBar {...props} />
      <RemindersPopover runGuards={props.runGuards} />
      <UpdateTag runGuards={props.runGuards} goBack={props.goBack} />
    </header>
  );
}
