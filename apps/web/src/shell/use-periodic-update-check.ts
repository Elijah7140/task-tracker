import { useEffect } from "react";
import { readDesktopInstallation } from "../native/desktop-installation.js";
import { appUpdateStore } from "../state/app-update-store.js";

/** How often an installed build checks the release feed after launch. */
export const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Checks for a newer release at launch and then every hour, in builds that can
 * update themselves (§7.13). A download main verified before the window
 * reloaded is shown as ready instead. Other builds make no request.
 */
export function usePeriodicUpdateCheck() {
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    const check = () => void appUpdateStore.getState().checkInBackground();
    void readDesktopInstallation().then((installation) => {
      if (!active || installation?.canUpdate !== true) {
        return;
      }
      if (installation.readyVersion !== null) {
        appUpdateStore.getState().showReady();
      }
      check();
      timer = setInterval(check, UPDATE_CHECK_INTERVAL_MS);
    });
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
}
