import { useAtomSet } from "@effect/atom-react";
import type { UsageEvent, UsageSurface } from "@task-tracker/contracts";
import { Exit } from "effect";
import { useEffect, useRef } from "react";
import { recordUsageAtom } from "../rpc/usage-queries.js";
import {
  clickedControl,
  contextMenuName,
  controlName,
  shortcutName,
  shownControlNames,
} from "./usage-names.js";
import {
  flushUsage,
  isUsageRecording,
  recordShownControls,
  recordUsage,
  startUsageRecorder,
} from "./usage-recorder.js";

/** How often collected counts are sent. */
export const USAGE_FLUSH_INTERVAL_MS = 15_000;
/** How often the visible controls are noted as shown. */
const SHOWN_SCAN_INTERVAL_MS = 30_000;
/** How long after a click the controls it revealed, such as a menu's items, are noted. */
const SHOWN_SCAN_DELAY_MS = 750;
/** How often a window with tracking off asks whether it was turned on. */
const PROBE_INTERVAL_MS = 300_000;

function scanShownControls() {
  if (isUsageRecording() && document.visibilityState === "visible") {
    recordShownControls(shownControlNames(document));
  }
}

function onClick(event: MouseEvent, scheduleScan: () => void) {
  const control = clickedControl(event.target);
  const name = control === undefined ? undefined : controlName(control);
  if (name !== undefined) {
    recordUsage("control", name);
    scheduleScan();
  }
}

/** Counts a key press or context menu once every listener has run, if one of them handled it. */
function afterDispatch(
  event: Event,
  name: () => string | undefined,
  kind: "shortcut" | "contextMenu",
) {
  setTimeout(() => {
    const handled = event.defaultPrevented ? name() : undefined;
    if (handled !== undefined) {
      recordUsage(kind, handled);
    }
  }, 0);
}

/** Records views of a secondary window each time it is shown. */
function recordWindowShown(surface: UsageSurface) {
  if (surface !== "main" && document.visibilityState === "visible") {
    recordUsage("view", "window shown");
  }
}

/** Adds the document listeners. Returns a function that removes them. */
function listen(surface: UsageSurface, scheduleScan: () => void) {
  const click = (event: MouseEvent) => onClick(event, scheduleScan);
  const keydown = (event: KeyboardEvent) =>
    afterDispatch(event, () => shortcutName(event), "shortcut");
  const contextmenu = (event: MouseEvent) =>
    afterDispatch(event, () => contextMenuName(event.target), "contextMenu");
  const visibility = () => {
    recordWindowShown(surface);
    if (document.visibilityState === "hidden") {
      void flushUsage();
    }
  };
  const pagehide = () => void flushUsage();
  document.addEventListener("click", click, true);
  document.addEventListener("contextmenu", contextmenu, true);
  window.addEventListener("keydown", keydown);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pagehide", pagehide);
  return () => {
    document.removeEventListener("click", click, true);
    document.removeEventListener("contextmenu", contextmenu, true);
    window.removeEventListener("keydown", keydown);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pagehide", pagehide);
  };
}

/** Runs the send, scan and probe timers. Returns a function that stops them. */
function runTimers() {
  const flush = setInterval(() => void flushUsage(), USAGE_FLUSH_INTERVAL_MS);
  const scan = setInterval(scanShownControls, SHOWN_SCAN_INTERVAL_MS);
  const probe = setInterval(() => {
    if (!isUsageRecording()) {
      void flushUsage(true);
    }
  }, PROBE_INTERVAL_MS);
  return () => {
    clearInterval(flush);
    clearInterval(scan);
    clearInterval(probe);
  };
}

function useUsageSender() {
  const record = useAtomSet(recordUsageAtom, { mode: "promiseExit" });
  return async (events: ReadonlyArray<UsageEvent>) => {
    const exit = await record({ payload: { events } });
    return Exit.isSuccess(exit) ? exit.value.enabled : undefined;
  };
}

/**
 * Opt-in local usage tracking for one window. Counts presses of named controls,
 * shortcuts and context menus the app handled, and the controls shown, then
 * sends them every few seconds. The server discards them while tracking is off,
 * and this window then stops collecting until a probe finds it turned on.
 */
export function useUsageRecorder(surface: UsageSurface) {
  const send = useUsageSender();
  const sendRef = useRef(send);
  sendRef.current = send;

  useEffect(() => {
    const stopRecorder = startUsageRecorder(surface, (events) => sendRef.current(events));
    let scanTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleScan = () => {
      clearTimeout(scanTimer);
      scanTimer = setTimeout(scanShownControls, SHOWN_SCAN_DELAY_MS);
    };
    const stopListening = listen(surface, scheduleScan);
    const stopTimers = runTimers();
    recordWindowShown(surface);
    void flushUsage(true).then(scanShownControls);
    return () => {
      clearTimeout(scanTimer);
      stopListening();
      stopTimers();
      void flushUsage().finally(stopRecorder);
    };
  }, [surface]);
}
