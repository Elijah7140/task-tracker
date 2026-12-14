import { Field } from "@base-ui/react/field";
import { Input } from "@base-ui/react/input";
import type { AreaSnapshot, Item } from "@task-tracker/contracts";
import type { KeyboardEvent, Ref } from "react";
import { fieldStyles } from "../ui/field-styles.js";
import { Select } from "../ui/select.js";
import { ClearableInput } from "./clearable-input.js";
import { useWorkdayEndSuggestion } from "./use-workday-end.js";
import { MarkdownTextField } from "./markdown-text-field.js";
import { EditorField } from "./editor-field.js";
import { EditorGroup } from "./editor-group.js";
import { lookupOptions, NONE_VALUE } from "./editor-options.js";
import type { BuiltInKey, BuiltInTexts } from "./item-draft.js";

type Snapshot = typeof AreaSnapshot.Type;

/** Props for {@link TitleFields} and {@link PropertyFields}. */
export interface BuiltInFieldsProps {
  readonly item: typeof Item.Type;
  readonly texts: BuiltInTexts;
  readonly priorityLevels: Snapshot["priorityLevels"];
  readonly statuses: Snapshot["statuses"];
  readonly titleRef: Ref<HTMLTextAreaElement>;
  readonly onChange: (key: BuiltInKey, value: string) => void;
}

/** True for a ticket, whose fields are fixed: a ticket number and only one date (§7.19). */
const isTicket = (item: typeof Item.Type) => item.kind === "Ticket";

/**
 * The title box grows with its text from three lines up to about ten, then scrolls,
 * so a long ToDo title stays readable while it is edited.
 */
const TITLE_CLASS =
  "field-sizing-content min-h-[6.5rem] max-h-[18rem] resize-none overflow-y-auto rounded-control border border-transparent bg-transparent px-2 py-1.5 -mx-2 text-xl leading-snug font-semibold tracking-tight text-fg outline-none placeholder:text-fg-subtle hover:bg-hover focus-visible:border-accent focus-visible:bg-canvas focus-visible:ring-3 focus-visible:ring-focus";

/** A title is one line: pasted line breaks become spaces. The box only wraps it. */
const singleLineTitle = (value: string) => value.replace(/\r\n|\r|\n/g, " ");

/** Enter does not start a new line in the title. */
function blockLineBreak(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key === "Enter") {
    event.preventDefault();
  }
}

type ChangeProps = Pick<BuiltInFieldsProps, "texts" | "onChange">;

/**
 * The item's title, edited in place as the panel's heading, then a ticket's Detail
 * and the notes every item has (§7.19).
 */
export function TitleFields({
  item,
  texts,
  onChange,
  titleRef,
  placeholder = "Untitled",
}: ChangeProps &
  Pick<BuiltInFieldsProps, "item" | "titleRef"> & { readonly placeholder?: string | undefined }) {
  return (
    <div className="flex flex-col gap-3">
      <Field.Root className="flex flex-col">
        <Field.Label className="sr-only">Title</Field.Label>
        <Field.Control
          render={<textarea rows={3} onKeyDown={blockLineBreak} />}
          ref={titleRef}
          value={texts.title}
          onValueChange={(value: string) => onChange("title", singleLineTitle(value))}
          placeholder={placeholder}
          data-testid="item-editor-title"
          autoComplete="off"
          className={TITLE_CLASS}
        />
      </Field.Root>
      {isTicket(item) ? (
        <MarkdownTextField
          label="Detail"
          testId="item-editor-description"
          value={texts.description}
          onChange={(value) => onChange("description", value)}
        />
      ) : null}
      <MarkdownTextField
        label="Notes"
        testId="item-editor-notes"
        value={texts.notes}
        onChange={(value) => onChange("notes", value)}
      />
    </div>
  );
}

function LookupSelect({
  label,
  value,
  options,
  testId,
  onValueChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly options: ReturnType<typeof lookupOptions>;
  readonly testId: string;
  readonly onValueChange: (value: string) => void;
}) {
  return (
    <EditorField label={label}>
      <Select
        value={value === "" ? NONE_VALUE : value}
        onValueChange={(next) => onValueChange(next === NONE_VALUE ? "" : next)}
        options={options}
        ariaLabel={label}
        testId={testId}
        size="sm"
        className="w-full"
      />
    </EditorField>
  );
}

function DetailsGroup({
  item,
  texts,
  priorityLevels,
  statuses,
  onChange,
}: Omit<BuiltInFieldsProps, "titleRef">) {
  return (
    <EditorGroup title="Details" testId="item-editor-details">
      <div className="flex flex-col gap-1.5">
        <LookupSelect
          label="Priority"
          value={texts.priorityLevelId}
          options={lookupOptions(priorityLevels, item.priorityLevelId)}
          testId="item-editor-priority"
          onValueChange={(value) => onChange("priorityLevelId", value)}
        />
        <LookupSelect
          label="Status"
          value={texts.statusId}
          options={lookupOptions(statuses, item.statusId)}
          testId="item-editor-status"
          onValueChange={(value) => onChange("statusId", value)}
        />
        {isTicket(item) ? (
          <EditorField label="Ticket number">
            <Input
              value={texts.ticketNumber}
              onValueChange={(value: string) => onChange("ticketNumber", value)}
              data-testid="item-editor-ticket"
              autoComplete="off"
              spellCheck={false}
              className={fieldStyles.compactControl}
            />
          </EditorField>
        ) : null}
      </div>
    </EditorGroup>
  );
}

interface DateInput {
  readonly key: BuiltInKey;
  readonly label: string;
  readonly type: "date" | "time";
  readonly testId: string;
}

/** A ToDo has a due date and an optional due time (§7.4). */
const TODO_DATE_INPUTS: ReadonlyArray<DateInput> = [
  { key: "dueDate", label: "Due date", type: "date", testId: "due-date" },
  { key: "dueTime", label: "Due time", type: "time", testId: "due-time" },
];

/** A ticket's only date is its estimated completion date, stored as the due date (§7.19). */
const TICKET_DATE_INPUTS: ReadonlyArray<DateInput> = [
  { key: "dueDate", label: "Est. comp. date", type: "date", testId: "due-date" },
];

function ScheduleGroup({ texts, onChange, ticket }: ChangeProps & { readonly ticket: boolean }) {
  const suggestion = useWorkdayEndSuggestion();
  return (
    <EditorGroup title="Schedule" testId="item-editor-schedule">
      <div className="flex flex-col gap-1.5">
        {(ticket ? TICKET_DATE_INPUTS : TODO_DATE_INPUTS).map((input) => (
          <EditorField key={input.key} label={input.label}>
            <ClearableInput
              type={input.type}
              value={texts[input.key]}
              onValueChange={(value) => onChange(input.key, value)}
              clearLabel={`Clear ${input.label.toLowerCase()}`}
              testId={`item-editor-${input.testId}`}
              clearTestId={`item-editor-clear-${input.testId}`}
              suggestedTime={input.type === "time" ? suggestion : undefined}
            />
          </EditorField>
        ))}
      </div>
    </EditorGroup>
  );
}

/**
 * The item's built-in metadata as compact property rows: Details (priority, status and a
 * ticket's number; a ToDo never shows ticket fields, §7.19) and Schedule (due date and time).
 */
export function PropertyFields(props: Omit<BuiltInFieldsProps, "titleRef">) {
  return (
    <>
      <DetailsGroup {...props} />
      <ScheduleGroup texts={props.texts} onChange={props.onChange} ticket={isTicket(props.item)} />
    </>
  );
}
