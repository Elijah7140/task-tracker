import { useAtomSet } from "@effect/atom-react";
import type { GlobalSettings } from "@task-tracker/contracts";
import { useCallback, useEffect, useState } from "react";
import { applyStartWithSystem } from "../native/desktop-installation.js";
import { describeRpcFailure } from "../rpc/describe-rpc-failure.js";
import { HISTORY_KEY } from "../rpc/history-queries.js";
import { PROJECTS_KEY } from "../rpc/project-queries.js";
import {
  invalidateSettingsKeysAtom,
  previewGlobalAutoCompleteAtom,
  saveGlobalSettingsAtom,
  SETTINGS_KEY,
} from "../rpc/settings-queries.js";
import { Button } from "../ui/button.js";
import { Checkbox } from "../ui/checkbox.js";
import { SectionCard } from "../ui/section-card.js";
import { Select } from "../ui/select.js";
import { confirmSettingsSave } from "./confirm-reconciliation.js";
import {
  createDurationDraft,
  DURATION_UNITS,
  type DurationFieldDraft,
  type DurationUnit,
  resolveDurationFieldTicks,
  validateThresholdTicks,
} from "./duration-input.js";
import { ReminderDefaultsFields } from "./reminder-defaults-fields.js";
import {
  REMINDER_TIME_ERROR,
  reminderDefaultsFrom,
  reminderDefaultsOf,
  reminderDraftFrom,
  type ReminderDefaultsDraft,
  sameReminderDefaults,
} from "./reminder-settings-draft.js";
import { THEME_URGENCY_COLORS } from "../state/urgency-color-style.js";
import { DEFAULT_WORKSPACE_LAYOUT } from "../workspace/use-workspace-layout.js";
import { ThresholdInput } from "./threshold-input.js";
import { DEFAULT_TRAY_CARD, sameTrayCard, TrayCardChoices } from "./tray-card-choices.js";
import { UrgencyColorFields } from "./urgency-color-fields.js";
import { useExternalReset } from "./use-external-reset.js";
import {
  sameWorkSchedule,
  type WorkDayDraft,
  workDayDraftFrom,
  workDayError,
  workScheduleFrom,
  workScheduleOf,
} from "./work-day-draft.js";
import { WorkDayFields } from "./work-day-fields.js";

type Global = typeof GlobalSettings.Type;

/** Props for {@link GlobalDefaultsCard}. */
export interface GlobalDefaultsCardProps {
  readonly initial: Global;
  readonly onDirtyChange: (dirty: boolean) => void;
  /** Whether this installed build offers start with system (§7.13). */
  readonly startWithSystemAvailable?: boolean | undefined;
}

/** Shown when the settings saved but the OS refused the start-with-system entry. */
export const STARTUP_ENTRY_FAILED_MESSAGE =
  "Settings were saved, but the system refused to update the start-with-system entry.";

const CARD_COLUMN_OPTIONS = [
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
  { value: "4", label: "4" },
  { value: "5", label: "5" },
  { value: "6", label: "6" },
  { value: "7", label: "7" },
  { value: "8", label: "8" },
] as const;

/** The editable form values. Thresholds keep their typed text and unit. */
interface GlobalDraft {
  readonly autoComplete: boolean;
  readonly yellow: DurationFieldDraft;
  readonly red: DurationFieldDraft;
  readonly cardColumns: number;
  readonly reminders: ReminderDefaultsDraft;
  readonly keepRunningInTray: boolean;
  readonly startWithSystem: boolean;
  /** Whether Add ToDo and Add Ticket open the detailed add view (§7.19). */
  readonly addOpensDetails: AddViewDefaults;
  /** Whether a completed ToDo leaves the open list at once (§6.2). */
  readonly autoHideCompleted: boolean;
  /** The chosen urgency colors; null keeps the theme's (§6.3). */
  readonly urgencyColors: UrgencyColors;
  /** Whether open cards tint their header with the urgency color (§6.3, §7.17). */
  readonly cardUrgencyTint: boolean;
  /** Whether open cards in Testing tint their header green (§7.17). */
  readonly cardTestingTint: boolean;
  /** The work day urgency counts in (§6.3). */
  readonly workDay: WorkDayDraft;
  /** The tray card's size and whether its cards show their items (§7.18). */
  readonly trayCard: TrayCard;
  /** Whether a ticket's card shows its Detail unless the ticket says otherwise (§7.17). */
  readonly showTicketDetailOnCards: boolean;
  /** Card scaling and where add lines and item details sit (§7.17, §7.19). */
  readonly workspaceLayout: WorkspaceLayoutDraft;
}

type WorkspaceLayoutDraft = NonNullable<Global["workspaceLayout"]>;

/** The saved workspace layout, the defaults for a server that sent none (§6.5). */
const workspaceLayoutOf = (settings: Global): WorkspaceLayoutDraft =>
  settings.workspaceLayout ?? DEFAULT_WORKSPACE_LAYOUT;

const sameWorkspaceLayout = (left: WorkspaceLayoutDraft, right: WorkspaceLayoutDraft) =>
  left.scaleCardColumnsToWindow === right.scaleCardColumnsToWindow &&
  left.addLinePosition === right.addLinePosition &&
  left.detailsPanelPosition === right.detailsPanelPosition &&
  left.cardSortOrder === right.cardSortOrder &&
  left.projectSortOrder === right.projectSortOrder;

const ADD_LINE_OPTIONS = [
  { value: "Top", label: "Top" },
  { value: "Bottom", label: "Bottom" },
] as const;

/** The Card order choices (§7.17); the first is the default. */
const CARD_SORT_OPTIONS = [
  { value: "DueDateStatusTicket", label: "Due date, status, ticket" },
  { value: "StatusThenDueDate", label: "Status, then due date" },
  { value: "Status", label: "Status only" },
  { value: "DueDate", label: "Due date only" },
  { value: "Manual", label: "Manual order" },
] as const;

/** The Project order choices (§7.19); Custom follows each project's Position. */
const PROJECT_SORT_OPTIONS = [
  { value: "Custom", label: "Custom order" },
  { value: "Alphabetical", label: "Alphabetical" },
] as const;

const DETAILS_POSITION_OPTIONS = [
  { value: "Side", label: "Side" },
  { value: "Top", label: "Top" },
] as const;

type AddViewDefaults = NonNullable<Global["addOpensDetails"]>;

/** The saved add view choices, quick add for a server that sent none (§7.19). */
const addOpensDetailsOf = (settings: Global): AddViewDefaults =>
  settings.addOpensDetails ?? { todo: false, ticket: false };

const sameAddViews = (left: AddViewDefaults, right: AddViewDefaults) =>
  left.todo === right.todo && left.ticket === right.ticket;

type UrgencyColors = NonNullable<Global["urgencyColors"]>;

type TrayCard = NonNullable<Global["trayCard"]>;

/** The saved tray card choices, the defaults for a server that sent none (§7.18). */
const trayCardOf = (settings: Global): TrayCard => settings.trayCard ?? DEFAULT_TRAY_CARD;

/** The saved urgency colors, the theme's for a server that sent none (§6.3). */
const urgencyColorsOf = (settings: Global): UrgencyColors =>
  settings.urgencyColors ?? THEME_URGENCY_COLORS;

const sameUrgencyColors = (left: UrgencyColors, right: UrgencyColors) =>
  left.approaching === right.approaching &&
  left.imminent === right.imminent &&
  left.overdue === right.overdue;

/** The saved card tint choice, off for a server that sent none (§6.3). */
const cardUrgencyTintOf = (settings: Global) => settings.cardUrgencyTint ?? false;

/** The saved Testing tint choice, off for a server that sent none (§7.17). */
const cardTestingTintOf = (settings: Global) => settings.cardTestingTint ?? false;

/** The saved tray choice, off for a server that sent none (§7.12). */
const keepRunningInTrayOf = (settings: Global) => settings.keepRunningInTray ?? false;

/** The saved auto-hide choice, on for a server that sent none (§6.2). */
const autoHideCompletedOf = (settings: Global) => settings.autoHideCompleted ?? true;

/** The saved start-with-system choice, off for a server that sent none (§7.13). */
const startWithSystemOf = (settings: Global) => settings.startWithSystem ?? false;

/** The saved ticket card choice, on for a server that sent none (§7.17). */
const showTicketDetailOf = (settings: Global) => settings.showTicketDetailOnCards ?? true;

function sameGlobal(left: Global, right: Global) {
  return (
    left.autoCompleteParents === right.autoCompleteParents &&
    left.urgencyYellowThreshold === right.urgencyYellowThreshold &&
    left.urgencyRedThreshold === right.urgencyRedThreshold &&
    left.workspaceCardColumns === right.workspaceCardColumns &&
    sameReminderDefaults(reminderDefaultsOf(left), reminderDefaultsOf(right)) &&
    keepRunningInTrayOf(left) === keepRunningInTrayOf(right) &&
    startWithSystemOf(left) === startWithSystemOf(right) &&
    sameAddViews(addOpensDetailsOf(left), addOpensDetailsOf(right)) &&
    autoHideCompletedOf(left) === autoHideCompletedOf(right) &&
    sameUrgencyColors(urgencyColorsOf(left), urgencyColorsOf(right)) &&
    cardUrgencyTintOf(left) === cardUrgencyTintOf(right) &&
    cardTestingTintOf(left) === cardTestingTintOf(right) &&
    sameWorkSchedule(workScheduleOf(left), workScheduleOf(right)) &&
    sameTrayCard(trayCardOf(left), trayCardOf(right)) &&
    showTicketDetailOf(left) === showTicketDetailOf(right) &&
    sameWorkspaceLayout(workspaceLayoutOf(left), workspaceLayoutOf(right))
  );
}

function draftFrom(settings: Global): GlobalDraft {
  return {
    autoComplete: settings.autoCompleteParents,
    yellow: createDurationDraft(settings.urgencyYellowThreshold, "days"),
    red: createDurationDraft(settings.urgencyRedThreshold, "hours"),
    cardColumns: settings.workspaceCardColumns,
    reminders: reminderDraftFrom(reminderDefaultsOf(settings)),
    keepRunningInTray: keepRunningInTrayOf(settings),
    startWithSystem: startWithSystemOf(settings),
    addOpensDetails: addOpensDetailsOf(settings),
    autoHideCompleted: autoHideCompletedOf(settings),
    urgencyColors: urgencyColorsOf(settings),
    cardUrgencyTint: cardUrgencyTintOf(settings),
    cardTestingTint: cardTestingTintOf(settings),
    workDay: workDayDraftFrom(workScheduleOf(settings)),
    trayCard: trayCardOf(settings),
    showTicketDetailOnCards: showTicketDetailOf(settings),
    workspaceLayout: workspaceLayoutOf(settings),
  };
}

/** Draft, saved values and validation for the global defaults form. */
function useGlobalDraft(initial: Global) {
  const [saved, setSaved] = useState<Global>(initial);
  const [draft, setDraft] = useState(() => draftFrom(initial));
  const [serverError, setServerError] = useState<string | null>(null);
  const reset = useCallback(() => {
    setSaved(initial);
    setDraft(draftFrom(initial));
    setServerError(null);
  }, [initial]);
  useExternalReset(initial, saved, sameGlobal, reset);

  const edit = (change: Partial<GlobalDraft>) => {
    setDraft((current) => ({ ...current, ...change }));
    setServerError(null);
  };
  const yellowTicks = resolveDurationFieldTicks(draft.yellow);
  const redTicks = resolveDurationFieldTicks(draft.red);
  const reminders = reminderDefaultsFrom(draft.reminders);
  const workSchedule = workScheduleFrom(draft.workDay);
  const isDirty =
    draft.autoComplete !== saved.autoCompleteParents ||
    yellowTicks !== saved.urgencyYellowThreshold ||
    redTicks !== saved.urgencyRedThreshold ||
    draft.cardColumns !== saved.workspaceCardColumns ||
    draft.keepRunningInTray !== keepRunningInTrayOf(saved) ||
    draft.startWithSystem !== startWithSystemOf(saved) ||
    !sameAddViews(draft.addOpensDetails, addOpensDetailsOf(saved)) ||
    draft.autoHideCompleted !== autoHideCompletedOf(saved) ||
    !sameUrgencyColors(draft.urgencyColors, urgencyColorsOf(saved)) ||
    draft.cardUrgencyTint !== cardUrgencyTintOf(saved) ||
    draft.cardTestingTint !== cardTestingTintOf(saved) ||
    workSchedule === null ||
    !sameWorkSchedule(workSchedule, workScheduleOf(saved)) ||
    !sameTrayCard(draft.trayCard, trayCardOf(saved)) ||
    draft.showTicketDetailOnCards !== showTicketDetailOf(saved) ||
    !sameWorkspaceLayout(draft.workspaceLayout, workspaceLayoutOf(saved)) ||
    reminders === null ||
    !sameReminderDefaults(reminders, reminderDefaultsOf(saved));
  const validationError =
    validateThresholdTicks(yellowTicks, redTicks) ??
    workDayError(draft.workDay) ??
    (reminders === null ? REMINDER_TIME_ERROR : null);
  return {
    saved,
    setSaved,
    draft,
    edit,
    serverError,
    setServerError,
    yellowTicks,
    redTicks,
    reminders,
    workSchedule,
    isDirty,
    validationError,
  };
}

type GlobalForm = ReturnType<typeof useGlobalDraft>;

/** Whether the add buttons open quick add or the detailed add view, per kind (§7.19). */
function AddViewChoices({ form }: { readonly form: GlobalForm }) {
  const views = form.draft.addOpensDetails;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-[13px] font-medium text-fg-muted">Adding items</legend>
      <Checkbox
        checked={views.todo}
        onCheckedChange={(todo) => form.edit({ addOpensDetails: { ...views, todo } })}
        testId="global-todo-add-details"
      >
        Add ToDo opens the detailed view with all fields
      </Checkbox>
      <Checkbox
        checked={views.ticket}
        onCheckedChange={(ticket) => form.edit({ addOpensDetails: { ...views, ticket } })}
        testId="global-ticket-add-details"
      >
        Add Ticket opens the detailed view with all fields
      </Checkbox>
    </fieldset>
  );
}

/**
 * Whether ticket cards show their Detail (§7.17). A ticket's own Show or Hide description
 * from its card menu wins over this default.
 */
function TicketCardChoice({ form }: { readonly form: GlobalForm }) {
  return (
    <Checkbox
      checked={form.draft.showTicketDetailOnCards}
      onCheckedChange={(showTicketDetailOnCards) => form.edit({ showTicketDetailOnCards })}
      testId="global-ticket-card-detail"
    >
      Show description on ticket cards
    </Checkbox>
  );
}

/**
 * How cards scale with the window and sort inside a section, and where the add line and a
 * drilled-in item's details sit (§7.17, §7.19).
 */
function WorkspaceLayoutChoices({ form }: { readonly form: GlobalForm }) {
  const layout = form.draft.workspaceLayout;
  const edit = (change: Partial<WorkspaceLayoutDraft>) =>
    form.edit({ workspaceLayout: { ...layout, ...change } });
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-1 text-[13px] font-medium text-fg-muted">Layout</legend>
      <Checkbox
        checked={layout.scaleCardColumnsToWindow}
        onCheckedChange={(scaleCardColumnsToWindow) => edit({ scaleCardColumnsToWindow })}
        testId="global-scale-card-columns"
      >
        Scale cards per row with window width
      </Checkbox>
      <div className="grid grid-cols-1 items-center gap-x-3 gap-y-2.5 sm:grid-cols-[13rem_12rem]">
        <span aria-hidden="true" className="text-sm text-fg">
          Cards per row
        </span>
        <Select
          value={String(form.draft.cardColumns)}
          onValueChange={(value) => form.edit({ cardColumns: Number(value) })}
          options={CARD_COLUMN_OPTIONS}
          ariaLabel="Cards per row"
          testId="global-card-columns"
        />
        <span aria-hidden="true" className="text-sm text-fg">
          Card order
        </span>
        <Select
          value={layout.cardSortOrder}
          onValueChange={(cardSortOrder) => edit({ cardSortOrder })}
          options={CARD_SORT_OPTIONS}
          ariaLabel="Card order"
          testId="global-card-sort-order"
        />
        <span aria-hidden="true" className="text-sm text-fg">
          Project order
        </span>
        <Select
          value={layout.projectSortOrder}
          onValueChange={(projectSortOrder) => edit({ projectSortOrder })}
          options={PROJECT_SORT_OPTIONS}
          ariaLabel="Project order"
          testId="global-project-sort-order"
        />
        <span aria-hidden="true" className="text-sm text-fg">
          Add-item line position
        </span>
        <Select
          value={layout.addLinePosition}
          onValueChange={(addLinePosition) => edit({ addLinePosition })}
          options={ADD_LINE_OPTIONS}
          ariaLabel="Add-item line position"
          testId="global-add-line-position"
        />
        <span aria-hidden="true" className="text-sm text-fg">
          Item details position
        </span>
        <Select
          value={layout.detailsPanelPosition}
          onValueChange={(detailsPanelPosition) => edit({ detailsPanelPosition })}
          options={DETAILS_POSITION_OPTIONS}
          ariaLabel="Item details position"
          testId="global-details-position"
        />
      </div>
    </fieldset>
  );
}

/** The settings the draft would save, or null while a threshold is invalid. */
function nextGlobal(form: GlobalForm): Global | null {
  if (
    form.yellowTicks === null ||
    form.redTicks === null ||
    form.reminders === null ||
    form.workSchedule === null
  ) {
    return null;
  }
  return {
    autoCompleteParents: form.draft.autoComplete,
    urgencyYellowThreshold: form.yellowTicks,
    urgencyRedThreshold: form.redTicks,
    workspaceCardColumns: form.draft.cardColumns,
    reminders: form.reminders,
    keepRunningInTray: form.draft.keepRunningInTray,
    startWithSystem: form.draft.startWithSystem,
    addOpensDetails: form.draft.addOpensDetails,
    autoHideCompleted: form.draft.autoHideCompleted,
    urgencyColors: form.draft.urgencyColors,
    cardUrgencyTint: form.draft.cardUrgencyTint,
    cardTestingTint: form.draft.cardTestingTint,
    workSchedule: form.workSchedule,
    trayCard: form.draft.trayCard,
    showTicketDetailOnCards: form.draft.showTicketDetailOnCards,
    workspaceLayout: form.draft.workspaceLayout,
  };
}

/**
 * The settings to send. Where start with system is unavailable the choice is
 * left out, so the server keeps the stored preference (§7.13).
 */
function payloadFor(next: Global, startWithSystemAvailable: boolean): Global {
  if (startWithSystemAvailable) {
    return next;
  }
  const { startWithSystem: _kept, ...rest } = next;
  return rest;
}

/**
 * Saves the draft, confirming parent reconciliation when auto-complete turns on.
 * After each save where the option is offered, the start-with-system entry is
 * set or cleared to match, outside the database transaction.
 */
function useSaveGlobalDefaults(form: GlobalForm, startWithSystemAvailable: boolean) {
  const [saving, setSaving] = useState(false);
  const previewAutoComplete = useAtomSet(previewGlobalAutoCompleteAtom, { mode: "promiseExit" });
  const saveGlobal = useAtomSet(saveGlobalSettingsAtom, { mode: "promiseExit" });
  const invalidateKeys = useAtomSet(invalidateSettingsKeysAtom, { mode: "promise" });
  const canSave = !saving && form.isDirty && form.validationError === null;

  const save = async () => {
    const next = nextGlobal(form);
    if (!canSave || next === null) {
      return;
    }
    setSaving(true);
    form.setServerError(null);
    const outcome = await confirmSettingsSave({
      turnsAutoCompleteOn: !form.saved.autoCompleteParents && next.autoCompleteParents,
      preview: () => previewAutoComplete({ payload: undefined }),
      save: (approval) =>
        saveGlobal({
          payload: {
            settings: payloadFor(next, startWithSystemAvailable),
            ...(approval === undefined ? {} : { approval }),
          },
        }),
    });
    setSaving(false);
    if (outcome.kind === "failed") {
      form.setServerError(describeRpcFailure(outcome.cause));
    } else if (outcome.kind === "applied") {
      form.setSaved(next);
      await invalidateKeys([HISTORY_KEY, SETTINGS_KEY, PROJECTS_KEY]);
      if (
        startWithSystemAvailable &&
        !(await applyStartWithSystem(next.startWithSystem ?? false))
      ) {
        form.setServerError(STARTUP_ENTRY_FAILED_MESSAGE);
      }
    }
  };

  return { save, saving, canSave };
}

interface ThresholdFieldRowProps {
  readonly id: string;
  readonly label: string;
  readonly dotClass: string;
  readonly draft: DurationFieldDraft;
  readonly onChange: (draft: DurationFieldDraft) => void;
  readonly amountTestId: string;
  readonly unitTestId: string;
}

/** A threshold label, amount and unit. Editing either drops the exact server ticks. */
function ThresholdFieldRow({
  id,
  label,
  dotClass,
  draft,
  onChange,
  amountTestId,
  unitTestId,
}: ThresholdFieldRowProps) {
  return (
    <>
      <label htmlFor={id} className="flex items-center gap-2 text-sm text-fg">
        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dotClass}`} />
        {label}
      </label>
      <ThresholdInput
        id={id}
        value={draft.text}
        onValueChange={(text) => onChange({ ...draft, text, exactTicks: null })}
        testId={amountTestId}
        widthClass="w-full"
      />
      <Select
        value={draft.unit}
        onValueChange={(unit: DurationUnit) => onChange({ ...draft, unit, exactTicks: null })}
        options={DURATION_UNITS}
        ariaLabel={`${label} unit`}
        testId={unitTestId}
      />
    </>
  );
}

function GlobalThresholdRows({ form }: { readonly form: GlobalForm }) {
  return (
    <div className="grid grid-cols-1 items-center gap-x-3 gap-y-2.5 sm:grid-cols-[13rem_6.5rem_6.5rem]">
      <ThresholdFieldRow
        id="global-yellow-amount"
        label="Yellow urgency threshold"
        dotClass="bg-urgency-approaching"
        draft={form.draft.yellow}
        onChange={(yellow) => form.edit({ yellow })}
        amountTestId="global-yellow-amount"
        unitTestId="global-yellow-unit"
      />
      <ThresholdFieldRow
        id="global-red-amount"
        label="Orange urgency threshold"
        dotClass="bg-urgency-imminent"
        draft={form.draft.red}
        onChange={(red) => form.edit({ red })}
        amountTestId="global-red-amount"
        unitTestId="global-red-unit"
      />
    </div>
  );
}

/** Auto-complete, auto-hide and start with system. */
function GeneralCard({
  form,
  startWithSystemAvailable,
}: {
  readonly form: GlobalForm;
  readonly startWithSystemAvailable: boolean;
}) {
  return (
    <SectionCard title="General" testId="global-general-card">
      <div className="flex flex-col gap-3">
        <Checkbox
          checked={form.draft.autoComplete}
          onCheckedChange={(autoComplete) => form.edit({ autoComplete })}
          testId="global-auto-complete"
        >
          Automatically complete parents when all sub-items are complete
        </Checkbox>
        <Checkbox
          checked={form.draft.autoHideCompleted}
          onCheckedChange={(autoHideCompleted) => form.edit({ autoHideCompleted })}
          testId="global-auto-hide-completed"
        >
          Auto-hide completed ToDos right away
        </Checkbox>
        {startWithSystemAvailable ? (
          <Checkbox
            checked={form.draft.startWithSystem}
            onCheckedChange={(startWithSystem) => form.edit({ startWithSystem })}
            testId="global-start-with-system"
          >
            Start Task Tracker when I sign in
          </Checkbox>
        ) : null}
      </div>
    </SectionCard>
  );
}

/** How the workspace lays out cards and what the add buttons open (§7.17, §7.19). */
function WorkspaceCard({ form }: { readonly form: GlobalForm }) {
  return (
    <SectionCard title="Workspace" testId="global-workspace-card">
      <div className="flex flex-col gap-4">
        <WorkspaceLayoutChoices form={form} />
        <TicketCardChoice form={form} />
        <AddViewChoices form={form} />
      </div>
    </SectionCard>
  );
}

/** When items turn yellow and orange, and the work day those lead times count in (§6.3). */
function UrgencyCards({ form }: { readonly form: GlobalForm }) {
  return (
    <>
      <SectionCard
        title="Urgency"
        description="How long before the due date an item turns yellow, then orange."
        testId="global-urgency-card"
      >
        <GlobalThresholdRows form={form} />
      </SectionCard>
      <SectionCard
        title="Work day"
        description="Items with a date but no time are due when the work day ends. Urgency lead times count only work days."
        testId="global-work-day-card"
      >
        <WorkDayFields draft={form.draft.workDay} onChange={(workDay) => form.edit({ workDay })} />
      </SectionCard>
    </>
  );
}

/** The urgency colors and which card headers take a tint (§6.3, §7.17). */
function ColorsCard({ form }: { readonly form: GlobalForm }) {
  return (
    <SectionCard title="Colors" testId="global-colors-card">
      <div className="flex flex-col gap-4">
        <UrgencyColorFields
          colors={form.draft.urgencyColors}
          onChange={(urgencyColors) => form.edit({ urgencyColors })}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-[13px] font-medium text-fg-muted">Card headers</legend>
          <Checkbox
            checked={form.draft.cardUrgencyTint}
            onCheckedChange={(cardUrgencyTint) => form.edit({ cardUrgencyTint })}
            testId="global-card-urgency-tint"
          >
            Tint card headers with their urgency color
          </Checkbox>
          <Checkbox
            checked={form.draft.cardTestingTint}
            onCheckedChange={(cardTestingTint) => form.edit({ cardTestingTint })}
            testId="global-card-testing-tint"
          >
            Tint the headers of cards in Testing green
          </Checkbox>
        </fieldset>
      </div>
    </SectionCard>
  );
}

/** The global reminder defaults (§7.12). */
function RemindersCard({ form }: { readonly form: GlobalForm }) {
  return (
    <SectionCard title="Reminders" testId="global-reminders-card">
      <ReminderDefaultsFields
        draft={form.draft.reminders}
        onChange={(change) => form.edit({ reminders: { ...form.draft.reminders, ...change } })}
      />
    </SectionCard>
  );
}

/** Running in the tray and how the tray card draws its cards (§7.12, §7.18). */
function TraySettingsCard({ form }: { readonly form: GlobalForm }) {
  return (
    <SectionCard title="Tray" testId="global-tray-settings-card">
      <div className="flex flex-col gap-4">
        <Checkbox
          checked={form.draft.keepRunningInTray}
          onCheckedChange={(keepRunningInTray) => form.edit({ keepRunningInTray })}
          testId="global-keep-running-in-tray"
        >
          Keep running in the tray when the window closes
        </Checkbox>
        <TrayCardChoices
          value={form.draft.trayCard}
          onChange={(trayCard) => form.edit({ trayCard })}
        />
      </div>
    </SectionCard>
  );
}

/**
 * The bar under the global settings cards: any error and the one Save button. It sticks to
 * the bottom of the window while the cards scroll, so a change never hides its save.
 */
function SaveDefaultsBar({
  error,
  canSave,
  saving,
  onSave,
}: {
  readonly error: string | null;
  readonly canSave: boolean;
  readonly saving: boolean;
  readonly onSave: () => void;
}) {
  return (
    <div className="sticky bottom-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-line bg-surface px-5 py-3 shadow-card">
      <Button
        variant="primary"
        disabled={!canSave}
        aria-busy={saving || undefined}
        onClick={onSave}
        data-testid="save-global-settings"
      >
        Save defaults
      </Button>
      {error === null ? (
        <p className="text-[13px] text-fg-muted">The settings above save together.</p>
      ) : (
        <p role="alert" data-testid="global-settings-error" className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The global defaults as a stack of cards: General, Workspace, Urgency, Work day, Colors,
 * Reminders and Tray. They share one draft and save together from the bar beneath them,
 * which prompts when enabling auto-complete changes parent completion states.
 */
export function GlobalDefaultsCard({
  initial,
  onDirtyChange,
  startWithSystemAvailable = false,
}: GlobalDefaultsCardProps) {
  const form = useGlobalDraft(initial);
  const { save, saving, canSave } = useSaveGlobalDefaults(form, startWithSystemAvailable);
  const error = form.validationError ?? form.serverError;

  useEffect(() => {
    onDirtyChange(form.isDirty);
  }, [form.isDirty, onDirtyChange]);

  return (
    <div data-testid="global-defaults-card" className="flex flex-col gap-6">
      <GeneralCard form={form} startWithSystemAvailable={startWithSystemAvailable} />
      <WorkspaceCard form={form} />
      <UrgencyCards form={form} />
      <ColorsCard form={form} />
      <RemindersCard form={form} />
      <TraySettingsCard form={form} />
      <SaveDefaultsBar error={error} canSave={canSave} saving={saving} onSave={() => void save()} />
    </div>
  );
}
