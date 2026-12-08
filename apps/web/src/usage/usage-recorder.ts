import type { UsageEvent, UsageKind, UsageSurface } from "@task-tracker/contracts";
import { UsageBuffer } from "./usage-buffer.js";

/** Sends a batch and resolves with whether tracking is on, or undefined when the send failed. */
export type UsageSender = (events: ReadonlyArray<UsageEvent>) => Promise<boolean | undefined>;

interface RecorderState {
  buffer: UsageBuffer;
  send: UsageSender | undefined;
  /** Starts true so the first batch learns the answer; the server discards it while off. */
  enabled: boolean;
  sending: Promise<void> | undefined;
}

const state: RecorderState = {
  buffer: new UsageBuffer("main"),
  send: undefined,
  enabled: true,
  sending: undefined,
};

/** Starts recording this window's usage through `send`. Returns a function that stops it. */
export function startUsageRecorder(surface: UsageSurface, send: UsageSender): () => void {
  state.buffer = new UsageBuffer(surface);
  state.send = send;
  state.enabled = true;
  return () => {
    if (state.send === send) {
      state.send = undefined;
    }
  };
}

/** Whether counts are being collected: tracking is on, or not yet known to be off. */
export const isUsageRecording = () => state.enabled && state.send !== undefined;

/** Counts one use of a control, shortcut, context menu or view while recording. */
export function recordUsage(kind: UsageKind, name: string): void {
  if (isUsageRecording()) {
    state.buffer.use(kind, name);
  }
}

/** Reports controls as shown while recording. */
export function recordShownControls(names: Iterable<string>): void {
  if (isUsageRecording()) {
    state.buffer.show(names);
  }
}

/** Follows a change of the tracking switch. Turning it off drops what was not sent. */
export function setUsageRecording(enabled: boolean): void {
  state.enabled = enabled;
  if (!enabled) {
    state.buffer.clear();
  }
}

async function sendPending(send: UsageSender, probe: boolean): Promise<void> {
  const events = state.buffer.drain();
  if (events.length === 0 && !probe) {
    return;
  }
  const enabled = await send(events);
  if (enabled !== undefined && state.send === send) {
    setUsageRecording(enabled);
  }
}

/**
 * Sends the collected counts. `probe` sends even an empty batch, so a window
 * learns when tracking was turned on elsewhere. Sends never overlap.
 */
export async function flushUsage(probe = false): Promise<void> {
  const send = state.send;
  if (send === undefined || (!state.enabled && !probe)) {
    return;
  }
  await state.sending;
  const sending = sendPending(send, probe);
  state.sending = sending;
  try {
    await sending;
  } finally {
    if (state.sending === sending) {
      state.sending = undefined;
    }
  }
}
