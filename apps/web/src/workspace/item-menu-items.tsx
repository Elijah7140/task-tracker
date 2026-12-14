import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CircleCheck,
  Eye,
  EyeOff,
  Flag,
  Ticket,
  ListPlus,
  RepeatOff,
  RotateCcw,
  SkipForward,
  SquarePen,
  Trash2,
} from "lucide-react";
import type { PriorityLevelProjection, StatusProjection } from "@task-tracker/contracts";
import { MenuItem, MenuSeparator } from "../ui/menu.js";
import type { ItemNode } from "./item-outline.js";
import { ItemStatusMenu } from "./item-status-menu.js";
import { useItemSurface } from "./item-surface.js";
import { pluckChoice } from "./pluck-status.js";
import { itemPushBackState } from "./push-back-availability.js";
import { PushBackMenuItem } from "./push-back-menu-item.js";
import { RowLookupMenu } from "./row-lookup-menu.js";
import { SetDueDateMenu } from "./set-due-date-menu.js";
import type { ItemActions } from "./use-item-actions.js";

/** Props for {@link ItemMenuItems}. */
export interface ItemMenuItemsProps {
  readonly node: ItemNode;
  readonly priorityLevels: ReadonlyArray<typeof PriorityLevelProjection.Type>;
  readonly statuses: ReadonlyArray<typeof StatusProjection.Type>;
  readonly actions: ItemActions;
}

/** "Skip this one" and "Stop repeating" for a repeating item (§7.11). */
function RepeatMenuItems({ node, actions }: Pick<ItemMenuItemsProps, "node" | "actions">) {
  if ((node.item.recurrence ?? null) === null) {
    return null;
  }
  return (
    <>
      <MenuItem
        icon={<SkipForward size={14} />}
        disabled={node.item.completedAtUtc !== null}
        onClick={() => void actions.skipRepeat(node)}
        testId="item-menu-skip-repeat"
      >
        Skip this one
      </MenuItem>
      <MenuItem
        icon={<RepeatOff size={14} />}
        onClick={() => void actions.stopRepeating(node)}
        testId="item-menu-stop-repeating"
      >
        Stop repeating
      </MenuItem>
    </>
  );
}

/**
 * "Show description" or "Hide description" for a ticket, by whether its card shows its
 * Detail now (§7.17). A ToDo has no Detail, so it has neither.
 */
function DetailOnCardMenuItem({ node, actions }: Pick<ItemMenuItemsProps, "node" | "actions">) {
  if (node.item.kind !== "Ticket") {
    return null;
  }
  const shown = node.showsDetailOnCard;
  return (
    <MenuItem
      icon={shown ? <EyeOff size={14} /> : <Eye size={14} />}
      onClick={() => void actions.setDetailOnCard(node, !shown)}
      testId="item-menu-toggle-detail"
    >
      {shown ? "Hide description" : "Show description"}
    </MenuItem>
  );
}

/**
 * Pluck, which puts an open item In progress, or Drop, which takes it back out (§7.18).
 * A completed item has neither.
 */
function PluckMenuItem({
  node,
  statuses,
  actions,
}: Pick<ItemMenuItemsProps, "node" | "statuses" | "actions">) {
  const choice =
    node.item.completedAtUtc === null ? pluckChoice(statuses, node.item.statusId) : null;
  if (choice === null) {
    return null;
  }
  const pluck = choice.kind === "pluck";
  return (
    <MenuItem
      icon={pluck ? <ArrowUpFromLine size={14} /> : <ArrowDownToLine size={14} />}
      onClick={() => void actions.setStatus(node, choice.statusId)}
      testId={pluck ? "item-menu-pluck" : "item-menu-drop"}
    >
      {pluck ? "Pluck" : "Drop"}
    </MenuItem>
  );
}

/**
 * Add sub-item, Convert to ticket… and Delete: the workspace's structure changes. Moves are
 * drags (§7.5).
 */
function StructureMenuItems({ node, actions }: Pick<ItemMenuItemsProps, "node" | "actions">) {
  return (
    <>
      <MenuItem
        icon={<ListPlus size={14} />}
        onClick={() => void actions.addSubItem(node)}
        testId="item-menu-add-subitem"
      >
        Add sub-item
      </MenuItem>
      <ConvertMenuItem node={node} actions={actions} />
      <MenuSeparator />
      <MenuItem
        icon={<Trash2 size={14} />}
        tone="danger"
        onClick={() => void actions.deleteItem(node)}
        testId="item-menu-delete"
      >
        Delete
      </MenuItem>
    </>
  );
}

/** "Convert to ticket…" for a ToDo, which opens the ticket fields to fill in (§7.19). */
function ConvertMenuItem({ node, actions }: Pick<ItemMenuItemsProps, "node" | "actions">) {
  if ((node.item.kind ?? "Todo") !== "Todo") {
    return null;
  }
  return (
    <MenuItem
      icon={<Ticket size={14} />}
      onClick={() => actions.convertToTicket(node)}
      testId="item-menu-convert-to-ticket"
    >
      Convert to ticket…
    </MenuItem>
  );
}

/** Edit… and the Detail toggle, which only the workspace offers. */
function WorkspaceEditItems({ node, actions }: Pick<ItemMenuItemsProps, "node" | "actions">) {
  return (
    <>
      <MenuItem
        icon={<SquarePen size={14} />}
        onClick={() => actions.editItem(node)}
        testId="item-menu-edit"
      >
        Edit…
      </MenuItem>
      <DetailOnCardMenuItem node={node} actions={actions} />
    </>
  );
}

/**
 * Item actions shared by an item row's overflow menu and context menu. A tray card's menu
 * (§7.18) only changes the item: priority, Pluck or Drop, completion, status, dates and
 * repeats. It has no Edit…, Detail toggle, Add sub-item or Delete, which need the main window.
 */
export function ItemMenuItems({ node, priorityLevels, statuses, actions }: ItemMenuItemsProps) {
  const completed = node.item.completedAtUtc !== null;
  const workspace = useItemSurface() === "workspace";
  return (
    <>
      {workspace ? <WorkspaceEditItems node={node} actions={actions} /> : null}
      <RowLookupMenu
        label="Set priority"
        icon={<Flag size={14} />}
        entries={priorityLevels}
        currentId={node.item.priorityLevelId}
        onSelect={(id) => void actions.setPriority(node, id)}
        testId="item-menu-set-priority"
      />
      {workspace ? <MenuSeparator /> : null}
      <PluckMenuItem node={node} statuses={statuses} actions={actions} />
      <MenuItem
        icon={completed ? <RotateCcw size={14} /> : <CircleCheck size={14} />}
        onClick={() => void actions.toggleComplete(node)}
        testId="item-menu-toggle-complete"
      >
        {completed ? "Reopen" : "Complete"}
      </MenuItem>
      <ItemStatusMenu
        statuses={statuses}
        statusId={node.item.statusId}
        onChange={(statusId) => void actions.setStatus(node, statusId)}
      />
      <PushBackMenuItem
        state={itemPushBackState(node.item)}
        onPushBack={() => void actions.pushBack(node)}
      />
      <SetDueDateMenu
        dueDate={node.item.dueDate}
        isCompleted={completed}
        onSelect={(dueDate) => void actions.setDueDate(node, dueDate)}
      />
      <RepeatMenuItems node={node} actions={actions} />
      {workspace ? <StructureMenuItems node={node} actions={actions} /> : null}
    </>
  );
}
