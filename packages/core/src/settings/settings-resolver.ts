import { parseOrDefault } from "../reminders/reminder-settings.js";
import { UrgencyThresholds } from "../urgency/urgency-thresholds.js";
import { DEFAULT_WORK_SCHEDULE, WorkSchedule } from "../urgency/work-schedule.js";
import type { EffectiveSettings, EffectiveValue } from "./effective-settings.js";
import type { SettingDefinition } from "./setting-definition.js";
import { SettingsCatalogue } from "./settings-catalogue.js";

/** Read a permitted project override, then global text, then the built-in default. */
export function resolveValue<T>(
  definition: SettingDefinition<T>,
  global: ReadonlyMap<string, string>,
  project: ReadonlyMap<string, string>,
): EffectiveValue<T> {
  const projectText = definition.projectOverridable ? project.get(definition.key) : undefined;
  if (projectText !== undefined) {
    return { value: definition.parse(projectText), source: "Project" };
  }

  const globalText = global.get(definition.key);
  const value = globalText === undefined ? definition.defaultValue : definition.parse(globalText);
  return { value, source: "Global" };
}

/**
 * Read the global work schedule (§6.3). Malformed text falls back to that value's
 * default, and a day that does not end after it starts falls back to the default
 * schedule, so a bad stored value never stops urgency from showing.
 */
export function resolveWorkSchedule(global: ReadonlyMap<string, string>): WorkSchedule {
  const { workdayStart, workdayEnd, workdays } = SettingsCatalogue;
  const start = parseOrDefault(workdayStart, global.get(workdayStart.key));
  const end = parseOrDefault(workdayEnd, global.get(workdayEnd.key));
  const days = parseOrDefault(workdays, global.get(workdays.key));
  if (Temporal.PlainTime.compare(end, start) <= 0) {
    return DEFAULT_WORK_SCHEDULE;
  }
  return new WorkSchedule(start, end, days);
}

/** A project's effective urgency windows in the global work schedule (§6.3). */
export function urgencyThresholdsOf(settings: EffectiveSettings): UrgencyThresholds {
  return new UrgencyThresholds(
    settings.urgencyYellowThreshold.value,
    settings.urgencyRedThreshold.value,
    settings.workSchedule,
  );
}

/** Resolve all built-in settings for one project. */
export function resolve(
  global: ReadonlyMap<string, string>,
  project: ReadonlyMap<string, string>,
): EffectiveSettings {
  return {
    autoCompleteParents: resolveValue(SettingsCatalogue.autoCompleteParents, global, project),
    urgencyYellowThreshold: resolveValue(SettingsCatalogue.urgencyYellowThreshold, global, project),
    urgencyRedThreshold: resolveValue(SettingsCatalogue.urgencyRedThreshold, global, project),
    workspaceCardColumns: resolveValue(SettingsCatalogue.workspaceCardColumns, global, project),
    workSchedule: resolveWorkSchedule(global),
  };
}

/** Check whether a project's effective thresholds satisfy zero ≤ red ≤ yellow. */
export function hasValidThresholds(settings: EffectiveSettings): boolean {
  const red = settings.urgencyRedThreshold.value;
  return red >= 0n && red <= settings.urgencyYellowThreshold.value;
}
