import { ticksPerDay, ticksPerHour } from "../time/duration-ticks.js";
import { booleanCodec } from "./boolean-codec.js";
import { choiceCodec } from "./choice-codec.js";
import { durationCodec } from "./duration-codec.js";
import { localTimeCodec } from "./local-time-codec.js";
import { optionalHexColorCodec } from "./optional-hex-color-codec.js";
import { reminderOffsetCodec } from "./reminder-offset-codec.js";
import { SettingDefinition } from "./setting-definition.js";
import { trayCardSizeCodec } from "./tray-card-size-codec.js";
import { weekdaySetCodec, type IsoWeekday } from "./weekday-set-codec.js";
import { wholeNumberCodec } from "./whole-number-codec.js";
import {
  ADD_LINE_POSITIONS,
  type AddLinePosition,
  CARD_SORT_ORDERS,
  type CardSortOrder,
  PROJECT_SORT_ORDERS,
  type ProjectSortOrder,
  DETAILS_PANEL_POSITIONS,
  type DetailsPanelPosition,
} from "./workspace-layout-choices.js";

/** The typed definitions of the built-in global settings and project overrides. */
export const SettingsCatalogue = {
  autoCompleteParents: new SettingDefinition("autoCompleteParents", true, true, booleanCodec),
  urgencyYellowThreshold: new SettingDefinition(
    "urgencyYellowThreshold",
    3n * ticksPerDay,
    true,
    durationCodec,
  ),
  urgencyRedThreshold: new SettingDefinition(
    "urgencyRedThreshold",
    ticksPerDay,
    true,
    durationCodec,
  ),
  /**
   * The `#rrggbb` color of Approaching urgency (§6.3), or null for the theme's yellow.
   * Global only.
   */
  urgencyApproachingColor: new SettingDefinition(
    "urgencyApproachingColor",
    null,
    false,
    optionalHexColorCodec,
  ),
  /**
   * The `#rrggbb` color of Imminent urgency (§6.3), or null for the theme's orange.
   * Global only.
   */
  urgencyImminentColor: new SettingDefinition(
    "urgencyImminentColor",
    null,
    false,
    optionalHexColorCodec,
  ),
  /**
   * The `#rrggbb` color of Overdue urgency (§6.3), or null for the theme's red.
   * Global only.
   */
  urgencyOverdueColor: new SettingDefinition(
    "urgencyOverdueColor",
    null,
    false,
    optionalHexColorCodec,
  ),
  /**
   * Whether an open card's header takes a tint of its urgency color (§6.3, §7.17). Off
   * leaves only the urgency badge. Global only.
   */
  cardUrgencyTint: new SettingDefinition("cardUrgencyTint", false, false, booleanCodec),
  /**
   * Whether an open card in Testing tints its header with the Testing badge's green when no
   * urgency tint applies (§7.17). Global only.
   */
  cardTestingTint: new SettingDefinition("cardTestingTint", false, false, booleanCodec),
  /** The local time the work day starts (§6.3). Global only. */
  workdayStart: new SettingDefinition(
    "workdayStart",
    Temporal.PlainTime.from("07:00"),
    false,
    localTimeCodec,
  ),
  /**
   * The local time the work day ends, when a date-only item is due (§6.3). Global only.
   */
  workdayEnd: new SettingDefinition(
    "workdayEnd",
    Temporal.PlainTime.from("16:00"),
    false,
    localTimeCodec,
  ),
  /**
   * The ISO weekdays that are work days, Monday to Friday by default. Urgency lead times
   * count only time on them (§6.3). Global only.
   */
  workdays: new SettingDefinition<readonly IsoWeekday[]>(
    "workdays",
    [1, 2, 3, 4, 5],
    false,
    weekdaySetCodec,
  ),
  workspaceCardColumns: new SettingDefinition(
    "workspaceCardColumns",
    4,
    false,
    wholeNumberCodec(1, 8),
  ),
  /**
   * Whether Cards per row means "cards per row when the window fills the screen", so cards
   * keep their width and fewer fit as the window narrows (§7.17). Global only.
   */
  scaleCardColumnsToWindow: new SettingDefinition(
    "scaleCardColumnsToWindow",
    true,
    false,
    booleanCodec,
  ),
  /**
   * Whether a card's "Add a ToDo…" line and the level's add bar sit at the top or the
   * bottom (§7.17). Global only.
   */
  addLinePosition: new SettingDefinition<AddLinePosition>(
    "addLinePosition",
    "Top",
    false,
    choiceCodec(ADD_LINE_POSITIONS),
  ),
  /**
   * How cards sort inside a priority section of the card grid and on the tray card: by due
   * date, then status, then ticket number, unless the user picks another order (§7.17).
   * Global only.
   */
  cardSortOrder: new SettingDefinition<CardSortOrder>(
    "cardSortOrder",
    "DueDateStatusTicket",
    false,
    choiceCodec(CARD_SORT_ORDERS),
  ),
  /**
   * Whether projects list by the position set in Project Settings or by name, in the
   * sidebar, on Home and on the tray card (§7.18, §7.19). Global only.
   */
  projectSortOrder: new SettingDefinition<ProjectSortOrder>(
    "projectSortOrder",
    "Custom",
    false,
    choiceCodec(PROJECT_SORT_ORDERS),
  ),
  /**
   * Whether a drilled-in item's details sit beside or above its child cards (§7.19).
   * Global only.
   */
  detailsPanelPosition: new SettingDefinition<DetailsPanelPosition>(
    "detailsPanelPosition",
    "Side",
    false,
    choiceCodec(DETAILS_PANEL_POSITIONS),
  ),
  /** Whether Add ToDo opens the detailed add view instead of quick add (§7.19). Global only. */
  todoAddOpensDetails: new SettingDefinition("todoAddOpensDetails", false, false, booleanCodec),
  /** Whether Add Ticket opens the detailed add view instead of quick add (§7.19). Global only. */
  ticketAddOpensDetails: new SettingDefinition("ticketAddOpensDetails", false, false, booleanCodec),
  /**
   * Whether a ToDo completed in the current view leaves the open list at once (§6.2).
   * Off keeps it in place, checked, until the view is left or reloaded. Global only.
   */
  autoHideCompleted: new SettingDefinition("autoHideCompleted", true, false, booleanCodec),
  /** How big the tray card draws its item cards, Full or Compact (§7.18). Global only. */
  trayCardSize: new SettingDefinition("trayCardSize", "Full", false, trayCardSizeCodec),
  /** Whether tray cards show each item's outline and add line (§7.18). Global only. */
  trayCardShowsItems: new SettingDefinition("trayCardShowsItems", true, false, booleanCodec),
  /**
   * Whether a ticket's card shows its Detail above its notes (§7.17). A ticket can
   * override it from the card menu. Global only.
   */
  showTicketDetailOnCards: new SettingDefinition(
    "showTicketDetailOnCards",
    true,
    false,
    booleanCodec,
  ),
  /** Whether open dated items remind (§7.12). */
  remindersEnabled: new SettingDefinition("remindersEnabled", true, true, booleanCodec),
  /** How long before the due moment an item on the Default choice reminds. */
  defaultReminderOffset: new SettingDefinition(
    "defaultReminderOffset",
    ticksPerHour,
    true,
    reminderOffsetCodec,
  ),
  /** The local time that stands in for the due moment of a date-only item. */
  dateOnlyReminderTime: new SettingDefinition(
    "dateOnlyReminderTime",
    Temporal.PlainTime.from("09:00"),
    true,
    localTimeCodec,
  ),
  /** Whether closing the window hides the app to the tray so reminders keep firing. Global only. */
  keepRunningInTray: new SettingDefinition("keepRunningInTray", false, false, booleanCodec),
  /**
   * Whether an installed app starts when the user signs in (§7.13). Global only and
   * kept out of undo history, because the OS entry is written outside the transaction.
   */
  startWithSystem: new SettingDefinition("startWithSystem", false, false, booleanCodec),
} as const;
