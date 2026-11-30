import { CalendarClock } from "lucide-react";
import { useReadToday } from "../date-picker/use-read-today.js";
import { MenuItem, MenuRadioGroup, MenuRadioItem, MenuSubmenu } from "../ui/menu.js";
import { fridayChoiceLabel, nextFridays } from "./next-fridays.js";

/** Why Set due date is unavailable on a completed item; the server gives the same reason. */
export const SET_DUE_DATE_COMPLETED = "Completed items cannot be rescheduled.";

/** Props for {@link SetDueDateMenu}. */
export interface SetDueDateMenuProps {
  /** The item's current `YYYY-MM-DD` due date, checked when it is one of the choices. */
  readonly dueDate: string | null;
  readonly isCompleted: boolean;
  readonly onSelect: (dueDate: string) => void;
}

/**
 * "Set due date ▸" in every item row menu: the next four Fridays, starting
 * today when today is a Friday. Choosing one moves the due date there and keeps
 * its time. A completed item shows the row disabled with the reason.
 */
export function SetDueDateMenu({ dueDate, isCompleted, onSelect }: SetDueDateMenuProps) {
  if (isCompleted) {
    return (
      <MenuItem
        icon={<CalendarClock size={14} />}
        disabled
        disabledReason={SET_DUE_DATE_COMPLETED}
        onClick={() => undefined}
        testId="item-menu-set-due-date"
      >
        Set due date
      </MenuItem>
    );
  }
  return (
    <MenuSubmenu
      label="Set due date"
      icon={<CalendarClock size={14} />}
      testId="item-menu-set-due-date"
      popupTestId="item-menu-set-due-date-popup"
    >
      <FridayChoices dueDate={dueDate} onSelect={onSelect} />
    </MenuSubmenu>
  );
}

/** The Friday rows, reading today when the submenu opens so a long-open window stays correct. */
function FridayChoices({ dueDate, onSelect }: Pick<SetDueDateMenuProps, "dueDate" | "onSelect">) {
  const today = useReadToday()();
  return (
    <MenuRadioGroup value={dueDate ?? ""} onValueChange={onSelect}>
      {nextFridays(today).map((friday) => (
        <MenuRadioItem key={friday} value={friday} testId="item-menu-set-due-date-choice">
          {fridayChoiceLabel(friday, today)}
        </MenuRadioItem>
      ))}
    </MenuRadioGroup>
  );
}
