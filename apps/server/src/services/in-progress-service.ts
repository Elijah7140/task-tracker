import {
  cardComparator,
  compareInProgress,
  effectiveDeadline,
  isTestingStatusName,
  orderProjects,
  parseOrDefault,
  priorityLabel,
  SettingsCatalogue,
  urgencyForDeadline,
  UrgencyThresholds,
  type InProgressSortKey,
  type Urgency,
} from "@task-tracker/core";
import { Context, Effect, Layer } from "effect";
import { SqlClient } from "effect/sql";
import {
  type InProgressItemRow,
  inProgressRepository,
} from "../db/repositories/in-progress-repository.js";
import { settingsRepository } from "../db/repositories/settings-repository.js";
import { readEffectiveSettings } from "./effective-settings-service.js";
import { operationTime } from "./operation-time.js";

type Row = typeof InProgressItemRow.Type;

/** What the tray card shows about one in-progress item, with dates as ISO text (§7.18). */
export interface InProgressItemCard {
  readonly itemId: string;
  readonly projectId: string;
  readonly folderId: string | null;
  readonly itemKind: "Todo" | "Ticket";
  readonly ticketNumber: string | null;
  readonly title: string;
  readonly projectName: string;
  readonly folderPath: string | null;
  readonly statusName: string;
  readonly priorityName: string | null;
  readonly dueDate: string | null;
  readonly dueTime: string | null;
  readonly urgency: Urgency;
}

/** A loaded row with its urgency from its project's thresholds and its place in the stack. */
interface RankedRow {
  readonly row: Row;
  readonly urgency: Urgency;
  readonly key: InProgressSortKey;
}

/** Culture-aware and case-insensitive, like the legacy project and breadcrumb ordering. */
const compareTitles = new Intl.Collator(undefined, { sensitivity: "accent" }).compare;

/** Ticket numbers in natural order, so INC-9 comes before INC-10. */
const compareTickets = new Intl.Collator(undefined, { numeric: true, sensitivity: "accent" })
  .compare;

const { cardSortOrder, projectSortOrder } = SettingsCatalogue;

/** Each listed project's position in the chosen project order (§7.18). */
function projectRanks(rows: readonly Row[], globals: ReadonlyMap<string, string>) {
  const projects = new Map(
    rows.map((row) => [
      row.projectId,
      { id: row.projectId, name: row.projectName, sortOrder: row.projectSortOrder },
    ]),
  );
  const order = parseOrDefault(projectSortOrder, globals.get(projectSortOrder.key));
  const ordered = orderProjects([...projects.values()], order, compareTitles);
  return new Map(ordered.map((project, index) => [project.id, index]));
}

function sortKey(row: Row, projectRank: number): InProgressSortKey {
  return {
    projectRank,
    priorityRank: row.priorityRank,
    card: {
      dueDate: row.dueDate?.toString() ?? null,
      dueTime: row.dueTime?.toString() ?? null,
      statusRank: row.statusRank,
      ticketNumber: row.ticketNumber,
      inTesting: isTestingStatusName(row.statusName),
    },
    title: row.title,
  };
}

function toCard({ row, urgency }: RankedRow): InProgressItemCard {
  const priority =
    row.priorityName === null ? null : { name: row.priorityName, number: row.priorityNumber };
  return {
    itemId: row.itemId,
    projectId: row.projectId,
    folderId: row.folderId,
    itemKind: row.itemKind,
    ticketNumber: row.ticketNumber,
    title: row.title,
    projectName: row.projectName,
    folderPath: row.folderPath,
    statusName: row.statusName,
    priorityName: priority === null ? null : priorityLabel(priority),
    dueDate: row.dueDate?.toString() ?? null,
    dueTime: row.dueTime?.toString() ?? null,
    urgency,
  };
}

const make = Effect.fnUntraced(function* (timeZone: string) {
  const sql = yield* SqlClient.SqlClient;
  const items = inProgressRepository(sql);
  const settings = settingsRepository(sql);

  /** Each project's urgency thresholds, which a project may override (§6.3). */
  const thresholdsFor = Effect.fnUntraced(function* (
    rows: readonly Row[],
    globals: Map<string, string>,
  ) {
    const thresholds = new Map<string, UrgencyThresholds>();
    for (const projectId of new Set(rows.map((row) => row.projectId))) {
      const effective = yield* readEffectiveSettings(settings, projectId, Effect.succeed(globals));
      const { urgencyYellowThreshold, urgencyRedThreshold } = effective;
      thresholds.set(
        projectId,
        new UrgencyThresholds(urgencyYellowThreshold.value, urgencyRedThreshold.value),
      );
    }
    return thresholds;
  });

  /** Reads the stack in one transaction, judging urgency at the operation's time. */
  const load = sql.withTransaction(
    Effect.gen(function* () {
      const rows = yield* items.list();
      const now = yield* operationTime;
      const globals = yield* settings.global();
      const thresholds = yield* thresholdsFor(rows, globals);
      const ranks = projectRanks(rows, globals);
      const compareCards = cardComparator(
        parseOrDefault(cardSortOrder, globals.get(cardSortOrder.key)),
        compareTickets,
      );
      const rank = (row: Row): RankedRow => {
        const deadline = effectiveDeadline(row, timeZone);
        const urgency = urgencyForDeadline(deadline, now, thresholds.get(row.projectId)!);
        return { row, urgency, key: sortKey(row, ranks.get(row.projectId)!) };
      };
      const compareRanked = (left: RankedRow, right: RankedRow) =>
        compareInProgress(left.key, right.key, compareCards, compareTitles);
      return rows.map(rank).toSorted(compareRanked).map(toCard);
    }),
  );

  return { load };
});

/**
 * Lists the tray card's stack (§7.18): every open, available item whose status
 * is marked In progress, grouped by project in the chosen project order, then
 * by priority (none first) and the Card order, as the workspace grid sorts its
 * cards, then by title. Urgency uses each project's thresholds, the server's
 * zone and the operation's time from Effect Clock.
 */
export class InProgressService extends Context.Service<InProgressService>()(
  "@task-tracker/server/InProgressService",
  { make },
) {
  static readonly layer = (timeZone: string) => Layer.effect(this, make(timeZone));
}
