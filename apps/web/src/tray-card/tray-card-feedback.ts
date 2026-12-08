import type { CompletionResult } from "@task-tracker/contracts";
import { Exit } from "effect";
import { useState } from "react";
import { announceDataChanged } from "../native/data-change-broadcast.js";
import { describeRpcFailure, type RpcFailure } from "../rpc/describe-rpc-failure.js";
import type { ItemNode } from "../workspace/item-outline.js";

/** The area a tray card's item belongs to. Every write of the card goes to it. */
export interface TrayCardArea {
  readonly projectId: string;
  readonly folderId: string | null;
}

/** The result of one tray card write, or why the server refused it. */
export type Exited<Value> = Exit.Exit<Value, RpcFailure>;

/**
 * Sends a write that may complete items, with the open sub-item IDs once the user approved
 * them. Completing and setting a Done status both ask the same question (§6.1).
 */
export type CompletionSend = (
  approval?: ReadonlyArray<string>,
) => Promise<Exited<typeof CompletionResult.Type>>;

/** Open sub-items the card asks about before completing an item and them too. */
export interface PendingSubItems {
  readonly node: ItemNode;
  readonly count: number;
  readonly itemIds: ReadonlyArray<string>;
  /** True when the open sub-items changed after the user was first asked. */
  readonly changed: boolean;
  /** Sends the write again with the approved IDs, which the server revalidates (§4). */
  readonly send: CompletionSend;
}

/** What the card shows under itself: the sub-items question or why a write failed. */
export interface TrayCardFeedback {
  readonly busy: boolean;
  readonly pending: PendingSubItems | null;
  readonly message: string | null;
  readonly confirm: () => Promise<void>;
  readonly cancel: () => void;
}

/** Shared state of one card's writes: the question, the message and the busy flag. */
export function useFeedbackState() {
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingSubItems | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  /** Shows a failure and resolves whether the write succeeded, telling other windows if so. */
  const settle = <Value>(exit: Exited<Value>): exit is Exit.Success<Value, RpcFailure> => {
    if (Exit.isFailure(exit)) {
      setMessage(describeRpcFailure(exit.cause));
      return false;
    }
    announceDataChanged();
    return true;
  };
  return { busy, setBusy, pending, setPending, message, setMessage, settle };
}

/** The feedback state every write of one tray card shares. */
export type FeedbackState = ReturnType<typeof useFeedbackState>;
