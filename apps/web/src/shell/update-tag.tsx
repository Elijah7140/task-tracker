import { CircleArrowDown } from "lucide-react";
import { useStore } from "zustand";
import { appUpdateStore } from "../state/app-update-store.js";
import type { ReturnGuard } from "./return-guards.js";
import { useOpenAppSettings } from "./use-settings-navigation.js";

/** Props for {@link UpdateTag}. */
export interface UpdateTagProps {
  readonly runGuards: ReturnGuard;
  readonly goBack: () => Promise<void>;
}

/** The tag's text, or null while there is no update to offer. */
function useUpdateLabel(): string | null {
  return useStore(appUpdateStore, (state) => {
    if (state.readyToRestart) {
      return "Update ready";
    }
    return state.availableVersion === null ? null : "Update available";
  });
}

/**
 * A small tag at the right end of the title bar, shown while an update is
 * available or ready (§7.13). Clicking it opens App Settings at the About card.
 */
export function UpdateTag({ runGuards, goBack }: UpdateTagProps) {
  const label = useUpdateLabel();
  const openAppSettings = useOpenAppSettings(runGuards, goBack);
  if (label === null) {
    return null;
  }
  const open = async () => {
    await openAppSettings();
    appUpdateStore.getState().requestReveal();
  };
  return (
    <button
      type="button"
      data-testid="update-tag"
      title="Open the update controls in App Settings"
      onClick={() => void open()}
      className="inline-flex shrink-0 cursor-default items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-on-accent shadow-card select-none hover:bg-accent-hover"
    >
      <CircleArrowDown size={12} aria-hidden="true" />
      {label}
    </button>
  );
}
