import { useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useReturnPageStore } from "../state/return-page-store.js";
import { recordUsage } from "./usage-recorder.js";

/**
 * Counts each page the main window shows: the route pattern, such as
 * `/projects/$projectId`, or the covering page over it, such as `/calendar`.
 */
export function useUsageViews() {
  const routeId = useRouterState({ select: (state) => state.matches.at(-1)?.routeId });
  const covering = useReturnPageStore((state) => state.covering);
  const view = covering === null ? routeId : `/${covering}`;
  useEffect(() => {
    if (view !== undefined) {
      recordUsage("view", view);
    }
  }, [view]);
}
