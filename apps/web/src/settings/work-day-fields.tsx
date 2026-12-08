import { Checkbox } from "../ui/checkbox.js";
import { ReminderTimeInput } from "./reminder-defaults-fields.js";
import { toggleWorkday, WEEKDAYS, type WorkDayDraft } from "./work-day-draft.js";

/** Props for {@link WorkDayFields}. */
export interface WorkDayFieldsProps {
  readonly draft: WorkDayDraft;
  readonly onChange: (draft: WorkDayDraft) => void;
}

/**
 * The work day (§6.3): when it starts and ends and which weekdays are work days. A
 * date-only item is due when the work day ends, and urgency lead times count only work days.
 */
export function WorkDayFields({ draft, onChange }: WorkDayFieldsProps) {
  return (
    <section aria-labelledby="global-work-day-heading" className="flex flex-col gap-2.5">
      <h3 id="global-work-day-heading" className="text-sm font-semibold text-fg">
        Work day
      </h3>
      <p className="text-[13px] text-fg-muted">
        Items with a date but no time are due when the work day ends. Urgency lead times count only
        work days.
      </p>
      <div className="grid grid-cols-1 items-center gap-x-3 gap-y-2.5 sm:grid-cols-[13rem_8rem]">
        <label htmlFor="global-workday-start" className="text-sm text-fg">
          Starts at
        </label>
        <ReminderTimeInput
          id="global-workday-start"
          value={draft.start}
          onValueChange={(start) => onChange({ ...draft, start })}
          testId="global-workday-start"
        />
        <label htmlFor="global-workday-end" className="text-sm text-fg">
          Ends at
        </label>
        <ReminderTimeInput
          id="global-workday-end"
          value={draft.end}
          onValueChange={(end) => onChange({ ...draft, end })}
          testId="global-workday-end"
        />
      </div>
      <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
        <legend className="mb-1 text-[13px] font-medium text-fg-muted">Work days</legend>
        {WEEKDAYS.map(({ day, label, name }) => (
          <Checkbox
            key={day}
            checked={draft.days.includes(day)}
            onCheckedChange={(on) =>
              onChange({ ...draft, days: toggleWorkday(draft.days, day, on) })
            }
            ariaLabel={name}
            testId={`global-workday-${day}`}
          >
            {label}
          </Checkbox>
        ))}
      </fieldset>
    </section>
  );
}
