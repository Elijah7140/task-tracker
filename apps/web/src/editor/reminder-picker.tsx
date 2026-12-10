import { fieldStyles } from "../ui/field-styles.js";
import { Select, type SelectOption } from "../ui/select.js";
import { EditorField } from "./editor-field.js";
import {
  MAX_REMINDER_AMOUNT,
  offsetMinutes,
  offsetParts,
  type ReminderOffsetParts,
  type ReminderUnit,
} from "./reminder-offset-parts.js";

/** The picker's first choice: how the item reminds. */
type ReminderMode = "default" | "none" | "due" | "before";

/** The offset "Before the due moment" starts with: 1 hour. */
const FIRST_BEFORE_VALUE = "60";

const MODE_OPTIONS: ReadonlyArray<SelectOption<ReminderMode>> = [
  { value: "default", label: "Default" },
  { value: "none", label: "None" },
  { value: "due", label: "At the due moment" },
  { value: "before", label: "Before the due moment" },
];

const UNIT_OPTIONS: ReadonlyArray<SelectOption<ReminderUnit>> = [
  { value: "minutes", label: "Minutes" },
  { value: "hours", label: "Hours" },
  { value: "days", label: "Days" },
  { value: "weeks", label: "Weeks" },
];

/** 1 to 60, plus a stored amount past the list so it still shows. */
function amountOptions(current: number): ReadonlyArray<SelectOption<string>> {
  const amounts = Array.from({ length: MAX_REMINDER_AMOUNT }, (_, index) => index + 1);
  const listed = current > MAX_REMINDER_AMOUNT ? [...amounts, current] : amounts;
  return listed.map((amount) => ({ value: String(amount), label: String(amount) }));
}

function modeOf(value: string): ReminderMode {
  if (value === "default" || value === "none") {
    return value;
  }
  return value === "0" ? "due" : "before";
}

function valueOfMode(mode: ReminderMode): string {
  if (mode === "due") {
    return "0";
  }
  return mode === "before" ? FIRST_BEFORE_VALUE : mode;
}

/** Props for {@link ReminderPicker}. */
export interface ReminderPickerProps {
  /** `default`, `none` or an offset in minutes before the due moment. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** The mode Select's test id; the amount and unit add `-amount` and `-unit`. */
  readonly testId: string;
}

function OffsetSelects({
  parts,
  onChange,
  testId,
}: {
  readonly parts: ReminderOffsetParts;
  readonly onChange: (value: string) => void;
  readonly testId: string;
}) {
  const change = (next: ReminderOffsetParts) => onChange(String(offsetMinutes(next)));
  return (
    <div className={fieldStyles.row}>
      <span aria-hidden="true" />
      <div className="flex gap-1.5" data-testid={`${testId}-offset`}>
        <Select
          value={String(parts.amount)}
          onValueChange={(amount) => change({ ...parts, amount: Number(amount) })}
          options={amountOptions(parts.amount)}
          ariaLabel="Reminder amount"
          testId={`${testId}-amount`}
          size="sm"
          className="w-20"
        />
        <Select
          value={parts.unit}
          onValueChange={(unit) => change({ ...parts, unit })}
          options={UNIT_OPTIONS}
          ariaLabel="Reminder unit"
          testId={`${testId}-unit`}
          size="sm"
          className="min-w-0 flex-1"
        />
      </div>
    </div>
  );
}

/**
 * An item's reminder choice (§7.12): Default, None, at the due moment, or an amount of
 * minutes, hours, days or weeks before it, picked from two lists. The two lists sit under
 * the labelled field, outside it, so each keeps its own accessible name.
 */
export function ReminderPicker({ value, onChange, testId }: ReminderPickerProps) {
  const mode = modeOf(value);
  return (
    <div className="flex flex-col gap-1.5">
      <EditorField label="Reminder">
        <Select
          value={mode}
          onValueChange={(next) => onChange(next === mode ? value : valueOfMode(next))}
          options={MODE_OPTIONS}
          ariaLabel="Reminder"
          testId={testId}
          size="sm"
          className="w-full"
        />
      </EditorField>
      {mode === "before" ? (
        <OffsetSelects parts={offsetParts(Number(value))} onChange={onChange} testId={testId} />
      ) : null}
    </div>
  );
}
