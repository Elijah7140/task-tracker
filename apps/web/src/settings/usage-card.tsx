import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import type { UsageEntry } from "@task-tracker/contracts";
import { AsyncResult } from "effect/reactivity";
import { useState } from "react";
import { reportFailure } from "../dialogs/report-failure.js";
import { formatInstantDate } from "../format/item-dates.js";
import { describeRpcFailure } from "../rpc/describe-rpc-failure.js";
import { serverInfoAtom } from "../rpc/server-info-query.js";
import {
  clearUsageAtom,
  setUsageTrackingAtom,
  USAGE_KEY,
  usageReportAtom,
} from "../rpc/usage-queries.js";
import { confirm } from "../state/dialog-store.js";
import { Button } from "../ui/button.js";
import { Checkbox } from "../ui/checkbox.js";
import { SectionCard } from "../ui/section-card.js";
import { Select } from "../ui/select.js";
import { flushUsage, setUsageRecording } from "../usage/usage-recorder.js";
import {
  filterUsage,
  USAGE_FILTERS,
  USAGE_KIND_LABELS,
  USAGE_SURFACE_LABELS,
  type UsageFilter,
} from "../usage/usage-views.js";

const DESCRIPTION =
  "Counts which buttons, menus, shortcuts and pages you use, to show what could be cut. The counts stay in this computer's database and are never sent anywhere.";

function useServerTimeZone() {
  const serverInfo = useAtomValue(serverInfoAtom);
  return AsyncResult.isSuccess(serverInfo) ? serverInfo.value.timeZone : "UTC";
}

function useUsageActions() {
  const setTracking = useAtomSet(setUsageTrackingAtom, { mode: "promiseExit" });
  const clear = useAtomSet(clearUsageAtom, { mode: "promiseExit" });
  const refresh = useAtomRefresh(usageReportAtom);
  return {
    setEnabled: async (enabled: boolean) => {
      const exit = await setTracking({ payload: { enabled }, reactivityKeys: [USAGE_KEY] });
      if (await reportFailure("Usage tracking failed", exit)) {
        setUsageRecording(enabled);
      }
    },
    clear: async () => {
      const approved = await confirm({
        title: "Clear usage data",
        message: "Delete every recorded count? This can't be undone.",
        confirmLabel: "Clear",
        tone: "danger",
        cancelIsDefault: true,
      });
      if (approved) {
        await reportFailure(
          "Usage tracking failed",
          await clear({ payload: undefined, reactivityKeys: [USAGE_KEY] }),
        );
      }
    },
    refresh: async () => {
      await flushUsage();
      refresh();
    },
  };
}

function UsageRow({ entry, timeZone }: { readonly entry: UsageEntry; readonly timeZone: string }) {
  return (
    <tr data-testid="usage-row" className="border-t border-line">
      <td
        data-testid="usage-row-name"
        className="max-w-0 truncate py-1.5 pr-3 pl-3 font-mono text-[12px]"
        title={entry.name}
      >
        {entry.name}
      </td>
      <td className="py-1.5 pr-3 whitespace-nowrap text-fg-muted">
        {USAGE_KIND_LABELS[entry.kind]}
      </td>
      <td className="py-1.5 pr-3 whitespace-nowrap text-fg-muted">
        {USAGE_SURFACE_LABELS[entry.surface]}
      </td>
      <td className="py-1.5 pr-3 text-right tabular-nums">{entry.uses}</td>
      <td className="py-1.5 pr-3 whitespace-nowrap text-fg-muted">
        {entry.lastUsedAtUtc === null ? "Never" : formatInstantDate(entry.lastUsedAtUtc, timeZone)}
      </td>
    </tr>
  );
}

function UsageTable({ entries }: { readonly entries: ReadonlyArray<UsageEntry> }) {
  const timeZone = useServerTimeZone();
  if (entries.length === 0) {
    return (
      <p data-testid="usage-empty" className="text-[13px] text-fg-muted">
        Nothing recorded in this list yet.
      </p>
    );
  }
  return (
    <div className="max-h-96 overflow-y-auto rounded-control border border-line">
      <table data-testid="usage-table" className="w-full table-fixed text-[13px]">
        <thead className="sticky top-0 bg-surface text-left text-fg-muted">
          <tr>
            <th className="w-1/2 py-1.5 pr-3 pl-3 font-medium">Name</th>
            <th className="py-1.5 pr-3 font-medium">Kind</th>
            <th className="py-1.5 pr-3 font-medium">Window</th>
            <th className="w-16 py-1.5 pr-3 text-right font-medium">Uses</th>
            <th className="py-1.5 pr-3 font-medium">Last used</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <UsageRow
              key={`${entry.kind}/${entry.surface}/${entry.name}`}
              entry={entry}
              timeZone={timeZone}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UsageReportBody({
  entries,
  actions,
}: {
  readonly entries: ReadonlyArray<UsageEntry>;
  readonly actions: ReturnType<typeof useUsageActions>;
}) {
  const [filter, setFilter] = useState<UsageFilter>("used");
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={filter}
          onValueChange={setFilter}
          options={USAGE_FILTERS}
          ariaLabel="Usage list"
          testId="usage-filter"
          size="sm"
        />
        <Button size="sm" onClick={() => void actions.refresh()} data-testid="usage-refresh">
          Refresh
        </Button>
        <Button
          size="sm"
          variant="danger"
          disabled={entries.length === 0}
          onClick={() => void actions.clear()}
          data-testid="usage-clear"
        >
          Clear data
        </Button>
      </div>
      <UsageTable entries={filterUsage(entries, filter)} />
    </>
  );
}

/**
 * App Settings' opt-in usage tracking: the switch, and a report of what was
 * used, how often and when, including controls shown but never used.
 */
export function UsageCard() {
  const report = useAtomValue(usageReportAtom);
  const actions = useUsageActions();
  const timeZone = useServerTimeZone();
  if (AsyncResult.isFailure(report)) {
    return (
      <SectionCard title="Usage tracking" description={DESCRIPTION} testId="usage-card">
        <p role="alert" className="text-[13px] text-danger">
          {describeRpcFailure(report.cause)}
        </p>
      </SectionCard>
    );
  }
  const loaded = AsyncResult.isSuccess(report) ? report.value : undefined;
  return (
    <SectionCard title="Usage tracking" description={DESCRIPTION} testId="usage-card">
      <div className="flex flex-col gap-1">
        <Checkbox
          checked={loaded?.enabled ?? false}
          disabled={loaded === undefined}
          onCheckedChange={(enabled) => void actions.setEnabled(enabled)}
          testId="usage-tracking-enabled"
        >
          Record what I use
        </Checkbox>
        {loaded?.enabledSinceUtc == null ? null : (
          <p data-testid="usage-since" className="pl-6 text-[13px] text-fg-muted">
            Recording since {formatInstantDate(loaded.enabledSinceUtc, timeZone)}
          </p>
        )}
      </div>
      {loaded === undefined ? null : <UsageReportBody entries={loaded.entries} actions={actions} />}
    </SectionCard>
  );
}
