import type { Item, ReminderChoice } from "@task-tracker/contracts";
import { EditorGroup } from "./editor-group.js";
import { reminderFromValue, reminderValue, storedReminder } from "./reminder-draft.js";
import { ReminderPicker } from "./reminder-picker.js";

type Choice = typeof ReminderChoice.Type;

/** Props for {@link ReminderSection}. */
export interface ReminderSectionProps {
  readonly item: typeof Item.Type;
  /** The user's choice, or null to show the stored one. */
  readonly draft: Choice | null;
  /** Whether the draft has a due date, which a reminder needs. */
  readonly hasDueDate: boolean;
  readonly onChange: (choice: Choice) => void;
}

/**
 * The editor's Reminder choice (§7.12): the effective default, none, or an
 * offset before the due moment. It saves with the item.
 */
export function ReminderSection({ item, draft, hasDueDate, onChange }: ReminderSectionProps) {
  const shown = draft ?? storedReminder(item);
  return (
    <EditorGroup title="Reminder" testId="item-editor-reminder">
      <div className="flex flex-col gap-1.5">
        <ReminderPicker
          value={reminderValue(shown)}
          onChange={(value) => onChange(reminderFromValue(value))}
          testId="item-editor-reminder-choice"
        />
        {hasDueDate || shown.kind === "none" ? null : (
          <p data-testid="item-editor-reminder-hint" className="text-[13px] text-fg-muted">
            Reminders need a due date.
          </p>
        )}
      </div>
    </EditorGroup>
  );
}
