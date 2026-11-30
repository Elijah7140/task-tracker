import {
  buildTodayTree,
  currentLocalDay,
  localDayWindow,
  orderProjects,
  parseOrDefault,
  SettingsCatalogue,
  type TodayItem,
} from "@task-tracker/core";
import { Context, Effect, Layer } from "effect";
import { SqlClient } from "effect/sql";
import { settingsRepository } from "../db/repositories/settings-repository.js";
import { todayRepository } from "../db/repositories/today-repository.js";
import { operationTime } from "./operation-time.js";

/** Culture-aware and case-insensitive, like the legacy project and breadcrumb ordering. */
const compareNames = new Intl.Collator(undefined, { sensitivity: "accent" }).compare;

const { projectSortOrder } = SettingsCatalogue;

/** Renumbers each item's project order by the chosen Project order (§7.14, §7.18). */
function inProjectOrder(
  items: readonly TodayItem[],
  order: typeof projectSortOrder.defaultValue,
): TodayItem[] {
  const projects = new Map(
    items.map((item) => [
      item.projectId,
      { id: item.projectId, name: item.projectName, sortOrder: item.projectOrder },
    ]),
  );
  const ordered = orderProjects([...projects.values()], order, compareNames);
  const ranks = new Map(ordered.map((project, index) => [project.id, index]));
  return items.map((item) => ({ ...item, projectOrder: ranks.get(item.projectId)! }));
}

const make = Effect.fnUntraced(function* (timeZone: string) {
  const sql = yield* SqlClient.SqlClient;
  const today = todayRepository(sql);
  const settings = settingsRepository(sql);

  /** Reads today's tree in one transaction, for the local day of the operation's time. */
  const load = sql.withTransaction(
    Effect.gen(function* () {
      const day = currentLocalDay(yield* operationTime, timeZone);
      const items = yield* today.load(localDayWindow(day, timeZone));
      const globals = yield* settings.global();
      const order = parseOrDefault(projectSortOrder, globals.get(projectSortOrder.key));
      return { day, ...buildTodayTree(inProjectOrder(items, order), compareNames) };
    }),
  );

  return { load };
});

/**
 * Loads the Today view (§7.14): items completed during the current local day
 * in the server's zone that are still complete, across all projects, with
 * their ancestors as context, grouped by project in the chosen Project order.
 * The day comes from Effect Clock.
 */
export class TodayService extends Context.Service<TodayService>()(
  "@task-tracker/server/TodayService",
  { make },
) {
  static readonly layer = (timeZone: string) => Layer.effect(this, make(timeZone));
}
