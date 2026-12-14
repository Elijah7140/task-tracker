import type { Ref } from "react";
import {
  DraftArea,
  DraftDate,
  DraftReminder,
  DraftSelect,
  DraftText,
  type DraftProps,
  FieldColumn,
} from "./add-fields.js";
import type { AddItemDraft } from "./add-item-draft.js";
import type { AddLookups } from "./add-lookups.js";
import { entryOptions, interfaceOptions, moduleOptions, parentOf } from "./ticket-list-options.js";

/** Props for {@link TicketAddFields}. */
export interface TicketAddFieldsProps extends DraftProps {
  readonly detailed: boolean;
  readonly lookups: AddLookups;
  readonly firstFieldRef: Ref<HTMLInputElement>;
  /** Converting a ToDo keeps its status and reminder, so neither is offered (§7.19). */
  readonly converting?: boolean;
}

type LevelProps = DraftProps & { readonly lookups: AddLookups };

/**
 * The application whose modules the Module box offers: the chosen one, or in quick add, which
 * has no Application box, the one named like the project the ticket is added in (§7.19).
 */
function levelScope(draft: AddItemDraft, lookups: AddLookups, withApplication: boolean): string {
  if (withApplication || draft.applicationId !== "") {
    return draft.applicationId;
  }
  return lookups.projectApplicationId;
}

/**
 * Module then Interface. Choosing a module fills in its application and clears an interface
 * from another module; choosing an interface fills in its module (§7.19).
 */
function LevelFields({
  draft,
  onChange,
  lookups,
  withApplication,
}: LevelProps & { readonly withApplication: boolean }) {
  const entries = lookups.ticketLists;
  const onModule = (moduleId: string): Partial<AddItemDraft> => ({
    applicationId: moduleId === "" ? draft.applicationId : parentOf(entries, moduleId),
    interfaceId: parentOf(entries, draft.interfaceId) === moduleId ? draft.interfaceId : "",
  });
  const onApplication = (applicationId: string): Partial<AddItemDraft> =>
    parentOf(entries, draft.moduleId) === applicationId ? {} : { moduleId: "", interfaceId: "" };
  const onInterface = (interfaceId: string): Partial<AddItemDraft> => {
    if (interfaceId === "") {
      return {};
    }
    const moduleId = parentOf(entries, interfaceId);
    return { moduleId, applicationId: parentOf(entries, moduleId) };
  };
  const shared = { draft, onChange };
  const scopeId = levelScope(draft, lookups, withApplication);
  return (
    <>
      {withApplication ? (
        <DraftSelect
          {...shared}
          field="applicationId"
          label="Application"
          testId="add-application"
          options={entryOptions(entries, "Application", draft.applicationId)}
          onSelected={onApplication}
        />
      ) : null}
      <DraftSelect
        {...shared}
        field="moduleId"
        label="Module"
        testId="add-module"
        options={moduleOptions(entries, draft.moduleId, scopeId)}
        onSelected={onModule}
      />
      <DraftSelect
        {...shared}
        field="interfaceId"
        label="Interface"
        testId="add-interface"
        options={interfaceOptions(entries, draft.interfaceId, draft.moduleId, scopeId)}
        onSelected={onInterface}
      />
    </>
  );
}

const personOptions = (lookups: AddLookups, selected: string) =>
  entryOptions(lookups.ticketLists, "Person", selected);

/** The parent ticket's number, typed freely; Task Tracker may not hold that ticket (§7.19). */
function ParentTicketField(draft: DraftProps) {
  return (
    <DraftText {...draft} field="parentTicketNumber" label="Parent ticket" testId="add-parent" />
  );
}

/** Quick add's ticket fields, in the owner's order (§7.19). */
function QuickTicketFields({
  lookups,
  firstFieldRef,
  converting: _converting,
  ...draft
}: Omit<TicketAddFieldsProps, "detailed">) {
  return (
    <div className="flex flex-col gap-1.5">
      <DraftText
        {...draft}
        field="ticketNumber"
        label="Ticket #"
        testId="add-ticket-number"
        inputRef={firstFieldRef}
      />
      <DraftText {...draft} field="title" label="Summary" testId="add-title" />
      <DraftArea {...draft} field="description" label="Detail" testId="add-description" />
      <LevelFields {...draft} lookups={lookups} withApplication={false} />
      <DraftSelect
        {...draft}
        field="dispatchedToId"
        label="Dispatched to"
        testId="add-dispatched-to"
        options={personOptions(lookups, draft.draft.dispatchedToId)}
      />
      <ParentTicketField {...draft} />
      <DraftSelect
        {...draft}
        field="priorityLevelId"
        label="Priority"
        testId="add-priority"
        options={lookups.priorityOptions}
      />
    </div>
  );
}

/** Every fixed ticket field. */
function DetailedTicketFields({
  lookups,
  firstFieldRef,
  converting = false,
  ...draft
}: Omit<TicketAddFieldsProps, "detailed">) {
  const people = (selected: string) => personOptions(lookups, selected);
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
      <FieldColumn title="Ticket">
        <DraftText
          {...draft}
          field="ticketNumber"
          label="Ticket #"
          testId="add-ticket-number"
          inputRef={firstFieldRef}
        />
        <DraftText {...draft} field="title" label="Summary" testId="add-title" />
        <DraftArea {...draft} field="description" label="Detail" testId="add-description" />
        <DraftArea {...draft} field="notes" label="Notes" testId="add-notes" />
        <DraftSelect
          {...draft}
          field="requestorId"
          label="Requestor"
          testId="add-requestor"
          options={people(draft.draft.requestorId)}
        />
        <ParentTicketField {...draft} />
        <DraftSelect
          {...draft}
          field="ticketTypeId"
          label="Ticket type"
          testId="add-ticket-type"
          options={entryOptions(lookups.ticketLists, "TicketType", draft.draft.ticketTypeId)}
        />
      </FieldColumn>
      <FieldColumn title="Levels">
        <LevelFields {...draft} lookups={lookups} withApplication />
      </FieldColumn>
      <FieldColumn title="Completion">
        <DraftSelect
          {...draft}
          field="dispatchedToId"
          label="Dispatched to"
          testId="add-dispatched-to"
          options={people(draft.draft.dispatchedToId)}
        />
        <DraftDate
          {...draft}
          field="dueDate"
          label="Est. comp. date"
          type="date"
          testId="add-due-date"
        />
        <DraftSelect
          {...draft}
          field="priorityLevelId"
          label="Priority"
          testId="add-priority"
          options={lookups.priorityOptions}
        />
        {converting ? null : (
          <DraftSelect
            {...draft}
            field="statusId"
            label="Status"
            testId="add-status"
            options={lookups.statusOptions}
          />
        )}
        <DraftSelect
          {...draft}
          field="pendingPersonId"
          label="Pending user"
          testId="add-pending-user"
          options={people(draft.draft.pendingPersonId)}
        />
        {converting ? null : <DraftReminder {...draft} />}
      </FieldColumn>
    </div>
  );
}

/** The ticket's fields in quick add or the detailed add view. */
export function TicketAddFields({ detailed, ...props }: TicketAddFieldsProps) {
  return detailed ? <DetailedTicketFields {...props} /> : <QuickTicketFields {...props} />;
}
