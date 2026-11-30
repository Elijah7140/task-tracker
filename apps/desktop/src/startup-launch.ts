/**
 * The argument the start-with-system entry passes (§7.13), so a launch at
 * sign-in can be told apart from one the user started.
 */
export const STARTED_WITH_SYSTEM_ARG = "--started-with-system";

/** Whether the command line came from the start-with-system entry. */
export function startedWithSystem(args: readonly string[]) {
  return args.includes(STARTED_WITH_SYSTEM_ARG);
}

/**
 * The command line without the start-with-system argument. A relaunch, as after
 * an update, is the user's own and shows the window.
 */
export function withoutStartupArgument(args: readonly string[]) {
  return args.filter((arg) => arg !== STARTED_WITH_SYSTEM_ARG);
}

/** The facts {@link startsInTray} needs once the server has reported the tray setting. */
export interface StartupWindowState {
  /** Whether this launch came from the start-with-system entry. */
  readonly startedWithSystem: boolean;
  /** The `KeepRunningInTray` setting. */
  readonly keepRunningInTray: boolean;
  /** Whether a tray host is showing the app's icon. */
  readonly trayIconShown: boolean;
}

/**
 * A launch at sign-in with `KeepRunningInTray` on opens straight into the tray
 * without showing the window (§7.12). Without a tray icon the window shows, so
 * it is never unreachable.
 */
export function startsInTray(state: StartupWindowState) {
  return state.startedWithSystem && state.keepRunningInTray && state.trayIconShown;
}
