import { useAtomValue } from "@effect/atom-react";
import { AsyncResult } from "effect/reactivity";
import { globalSettingsAtom } from "../rpc/settings-queries.js";

const DEFAULT_WORKDAY_END = "16:00";

/**
 * The work day's end as time box text (`HH:mm`), the time a new due time starts at and
 * the moment a date-only item is due (§6.3). 4:00 PM until the settings load.
 */
export function useWorkdayEnd(): string {
  const settings = useAtomValue(globalSettingsAtom);
  const end = AsyncResult.isSuccess(settings) ? settings.value.workSchedule?.end : undefined;
  return end === undefined ? DEFAULT_WORKDAY_END : end.slice(0, 5);
}

/** A time box value as a short time on the locale's clock, such as "4:00 PM" or "16:00". */
export function describeTime(time: string, locale?: string): string {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const clock = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
  const minuteText = String(minutes).padStart(2, "0");
  if (clock !== "h11" && clock !== "h12") {
    return `${String(hours).padStart(2, "0")}:${minuteText}`;
  }
  const period = hours < 12 ? "AM" : "PM";
  return `${hours % 12 === 0 ? 12 : hours % 12}:${minuteText} ${period}`;
}

/** The work day end as a time box suggestion with its button label. */
export function useWorkdayEndSuggestion(): { readonly value: string; readonly label: string } {
  const end = useWorkdayEnd();
  return { value: end, label: `Use end of work day (${describeTime(end)})` };
}
