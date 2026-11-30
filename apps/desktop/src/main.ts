import { randomUUID } from "node:crypto";
import { userInfo } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { RpcConnection } from "@task-tracker/contracts";
import { app, BrowserWindow, dialog, Menu, Notification, powerMonitor, session } from "electron";
import { Duration, Effect } from "effect";
import { createAppTray } from "./app-tray.js";
import { type AuxiliaryWindows, createAuxiliaryWindows } from "./auxiliary-windows.js";
import { mainFrameGuard } from "./frame-guard.js";
import { instanceProfile } from "./instance-scope.js";
import { withLaunchLock } from "./launch-lock.js";
import {
  createDesktopInstallation,
  type DesktopInstallationServices,
  detectRunningInstallation,
  quitAndFinishUpdate,
} from "./installation/desktop-installation.js";
import { registerInstallationHandlers } from "./installation/installation-ipc.js";
import type { UpdateHandoff } from "./installation/update-handoff.js";
import { makeNativeNotifier } from "./native-notifier.js";
import { createQuitCoordinator } from "./quit-coordinator.js";
import { createReminderNotifications } from "./reminder-notifications.js";
import {
  type RendererAddress,
  registerRendererScheme,
  rendererAddress,
  servePackagedRenderer,
} from "./renderer.js";
import type { ServerMessage } from "./server-messages.js";
import { registerRendererIpc } from "./renderer-ipc.js";
import { type RelaunchCommand, relaunchAfterExit } from "./relaunch-after-exit.js";
import { relaunchCommand } from "./relaunch-command.js";
import { relaunchOnExit } from "./relaunch-on-exit.js";
import {
  describeServerStop,
  launchServer,
  type ServerExit,
  type ServerProcess,
  type ServerStop,
} from "./server-process.js";
import { serverStoppedPage } from "./server-stopped-page.js";
import { startedWithSystem, startsInTray, withoutStartupArgument } from "./startup-launch.js";
import { registerTransferFileHandler } from "./transfer-file-handler.js";
import { applicationMenuTemplate } from "./application-menu.js";
import { decideTrayClose } from "./tray-close-decision.js";
import { windowsAppIdentity } from "./windows-app-identity.js";

/** Sends the renderer what a clicked reminder notification opens. */
const REMINDER_ACTIVATED_CHANNEL = "task-tracker:reminder-activated";

let window: BrowserWindow | undefined;
let server: ServerProcess | undefined;
let connection: RpcConnection | undefined;
/** The `KeepRunningInTray` setting as the server last reported it. */
let keepRunningInTray = false;
/** Whether a close hid the window to the tray, so only the tray or a new launch shows it. */
let hiddenInTray = false;
/** Whether the start-with-system entry launched the app, so it may open into the tray (§7.12). */
const launchedWithSystem = startedWithSystem(process.argv.slice(1));
/** Whether the first window has yet to show or open into the tray. */
let firstStart = true;
/** Settles once the first tray setting has been applied, so the startup window knows it. */
const firstTraySetting = Promise.withResolvers<void>();
/**
 * How long a launch at sign-in waits for the tray setting before showing the window.
 * The server reports it straight after its readiness line, so this only bounds a fault.
 */
const TRAY_SETTING_WAIT = Duration.seconds(10);
/** The command line a relaunch reuses. A relaunch is the user's, so it never opens into the tray. */
const relaunchArgs = withoutStartupArgument(process.argv.slice(1));

/** The checklist art shared by the tray icon and notifications. */
const iconPath = app.isPackaged
  ? join(process.resourcesPath, "icon.png")
  : fileURLToPath(new URL("../../../assets/icon.png", import.meta.url));

/** The narrow preload every window shares. */
const preloadPath = fileURLToPath(new URL("./preload.cjs", import.meta.url));

/** The tray card, its pop-out and the add-tickets window, once the app is ready. */
let auxiliary: AuxiliaryWindows | undefined;

const tray = createAppTray({
  iconPath,
  onOpen: showWindow,
  onAddTickets: () => auxiliary?.ticketBatch.show(),
  onQuit: () => app.quit(),
  onClick: () => auxiliary?.trayCard.toggle(),
});

const appQuit = createQuitCoordinator({
  server: () => server,
  onServerStopped: (stop, exit) => {
    logServerStop(stop, exit);
    server = undefined;
  },
  onQuit: () => tray.destroy(),
  quit: () => app.quit(),
  showWindow,
  relaunchAfterQuit: () =>
    relaunchAfterQuit(
      relaunchCommand({
        executable: process.execPath,
        args: relaunchArgs,
        environment: process.env,
      }),
    ),
});

const reminders = createReminderNotifications({
  iconPath,
  onActivate: activateReminder,
  onFailure: (error) => Effect.runFork(notifier.reportFailure(error)),
  platform: Notification,
  windowsToasts: process.platform === "win32",
  newNotificationId: randomUUID,
});

const notifier = makeNativeNotifier(reminders.show, (message) => console.warn(message));

/** A notification click that arrived before the window existed, as when the click started the app. */
let pendingActivation: { readonly itemId: string | null } | undefined;

/** Shows a window hidden in the tray or minimised and brings it forward. */
function showWindow() {
  if (window === undefined) {
    return;
  }
  hiddenInTray = false;
  if (!window.isVisible()) {
    window.show();
  }
  if (window.isMinimized()) {
    window.restore();
  }
  window.focus();
}

/** Brings the window forward and asks the renderer to open the item, or the panel for a group. */
function activateReminder(itemId: string | null) {
  if (window === undefined) {
    pendingActivation = { itemId };
    return;
  }
  showWindow();
  window.webContents.send(REMINDER_ACTIVATED_CHANNEL, { itemId });
}

/** Opens what a click before the window existed asked for, once the page has loaded. */
function deliverPendingActivation() {
  const activation = pendingActivation;
  pendingActivation = undefined;
  if (activation !== undefined) {
    activateReminder(activation.itemId);
  }
}

/**
 * Registers the toast activator now rather than at the first reminder (§7.12).
 * Electron writes the Start-menu shortcut's CLSID and the COM server entry on a
 * background thread when notifications are first used, so a first toast would
 * otherwise race them. Clicks Windows routes through the activator, as from the
 * notification centre or after a restart, arrive with the toast's launch argument.
 */
function registerToastActivation() {
  if (process.platform !== "win32") {
    return;
  }
  Notification.handleActivation((details) => {
    reminders.activateFromLaunch(details.arguments);
  });
  Notification.isSupported();
}

/** Asks the server for a reminder check, as after a resume from sleep (§7.12). */
function requestReminderCheck() {
  server?.send({ type: "check-reminders" });
}

/** Follows the tray setting. A window hidden in a tray that went away comes back. */
async function applyTraySetting(enabled: boolean) {
  keepRunningInTray = enabled;
  await tray.setEnabled(enabled);
  firstTraySetting.resolve();
  if (!tray.shown() && hiddenInTray) {
    showWindow();
  }
}

/** Waits for the first tray setting, or for the wait to run out. */
function awaitFirstTraySetting() {
  return Effect.runPromise(
    Effect.race(
      Effect.promise(() => firstTraySetting.promise),
      Effect.sleep(TRAY_SETTING_WAIT),
    ),
  );
}

/**
 * Whether the first window opens straight into the tray instead of showing: only
 * a launch at sign-in with `KeepRunningInTray` on and the tray icon shown (§7.12).
 */
async function opensInTray() {
  if (!firstStart || !launchedWithSystem) {
    return false;
  }
  await awaitFirstTraySetting();
  return startsInTray({
    startedWithSystem: launchedWithSystem,
    keepRunningInTray,
    trayIconShown: tray.shown(),
  });
}

/** Shows the loaded window, unless a launch at sign-in leaves it hidden in the tray. */
async function revealWindow(renderer: BrowserWindow) {
  const hide = await opensInTray();
  firstStart = false;
  if (hide && !renderer.isVisible()) {
    hiddenInTray = true;
    return;
  }
  hiddenInTray = false;
  renderer.show();
}

function handleServerMessage(message: ServerMessage) {
  switch (message.type) {
    case "show-notification":
      Effect.runFork(notifier.notify(message.notification));
      return;
    case "keep-running-in-tray":
      void applyTraySetting(message.enabled);
      return;
  }
}

/** Starts `command` once this process has exited, through Electron where the OS needs it. */
function relaunchAfterQuit(command: RelaunchCommand) {
  relaunchOnExit(command, { afterExit: relaunchAfterExit, electron: electronRelaunch });
}

/**
 * Electron's relaunch, with its own default command line when restarting this
 * executable, unless that would repeat the start-with-system argument.
 */
function electronRelaunch(options: { execPath: string; args: string[] }) {
  if (options.execPath === process.execPath && !launchedWithSystem) {
    app.relaunch();
  } else if (options.execPath === process.execPath) {
    app.relaunch({ args: options.args });
  } else {
    app.relaunch(options);
  }
}

/** Quits and finishes the update, relaunching a replaced AppImage after the exit. */
function restartWithUpdate(handoff: UpdateHandoff) {
  quitAndFinishUpdate(handoff, relaunchAfterQuit);
}

/**
 * A forced stop is a warning with the server's last output, which names what it
 * was still waiting for: the server did not close its database.
 */
function logServerStop(stop: ServerStop, exit: ServerExit) {
  if (stop.killed) {
    console.warn(`${describeServerStop(stop)}\n${exit.diagnostic}`);
  } else {
    console.info(describeServerStop(stop));
  }
}

/** Opens the isolated renderer window and blocks pop-ups and navigation away from `url`. */
function createWindow(url: string) {
  const renderer = new BrowserWindow({
    title: "Task Tracker",
    width: 1200,
    height: 800,
    // The legacy window's minimum; narrower panes cannot fit Search and Calendar beside the sidebar.
    minWidth: 800,
    minHeight: 500,
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      devTools: !app.isPackaged,
    },
  });
  // The page draws its own menu bar under the system title bar (§8), so Electron's stays hidden.
  renderer.setMenuBarVisibility(false);
  renderer.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  renderer.webContents.on("render-process-gone", (_event, details) => {
    void handleRendererGone(renderer, url, details.reason);
  });
  renderer.webContents.on("will-navigate", (event, target) => {
    if (target.split("#")[0] !== url) {
      event.preventDefault();
    }
  });
  renderer.on("close", (event) => handleClose(renderer, event));
  // Windows reports a sign-out or shutdown here, and nothing can hold the session open.
  renderer.on("session-end", appQuit.endSession);
  renderer.on("focus", requestReminderCheck);
  renderer.once("closed", () => {
    window = undefined;
    auxiliary?.closeWithApp();
  });
  return renderer;
}

/**
 * Hides to the tray or minimises instead of closing when reminders should keep
 * running. Electron does not say why a window closes, so a quit or the end of
 * the OS session marks the app as quitting first and every other close is the user's.
 */
function handleClose(renderer: BrowserWindow, event: Electron.Event) {
  const state = {
    keepRunningInTray,
    trayIconShown: tray.shown(),
    minimized: renderer.isMinimized(),
    quitting: appQuit.quitting(),
  };
  const action = decideTrayClose(state, "user");
  if (action === "hide-to-tray") {
    event.preventDefault();
    hiddenInTray = true;
    renderer.hide();
  } else if (action === "minimize") {
    event.preventDefault();
    renderer.minimize();
  }
}

/** Offers to reload the page or quit after the renderer process ends unexpectedly. */
async function handleRendererGone(renderer: BrowserWindow, url: string, reason: string) {
  if (appQuit.quitting() || renderer.isDestroyed()) {
    return;
  }
  const { response } = await dialog.showMessageBox(renderer, {
    type: "error",
    title: "Task Tracker window stopped",
    message: "The Task Tracker window stopped unexpectedly.",
    detail: `Reason: ${reason}.`,
    buttons: ["Reload", "Quit"],
    defaultId: 0,
    cancelId: 1,
  });
  if (response !== 0 || appQuit.quitting() || renderer.isDestroyed()) {
    app.quit();
    return;
  }
  await renderer.loadURL(url).catch(() => undefined);
}

/** Stops the renderer calling the dead RPC port while the restart dialog is open. */
async function showServerStopped(renderer: BrowserWindow) {
  renderer.webContents.stop();
  // A navigation started by main aborts any pending one, which rejects harmlessly.
  await renderer.loadURL(serverStoppedPage).catch(() => undefined);
}

/** Reports an unexpected server exit and restarts it on request. */
async function handleCrash(diagnostic: string, address: RendererAddress) {
  server = undefined;
  connection = undefined;
  // Their pages hold the old connection; the next click opens them afresh.
  auxiliary?.destroyAll();
  if (appQuit.quitting() || window === undefined) {
    return;
  }
  showWindow();
  await showServerStopped(window);
  if (appQuit.quitting() || window === undefined) {
    return;
  }
  const { response } = await dialog.showMessageBox(window, {
    type: "error",
    title: "Task Tracker server stopped",
    message: "The Task Tracker server stopped unexpectedly.",
    detail: diagnostic,
    buttons: ["Restart", "Quit"],
    defaultId: 0,
    cancelId: 1,
  });
  if (response === 0 && !appQuit.quitting()) {
    await start(address);
  } else {
    app.quit();
  }
}

/**
 * Starts the server child. Its messages wait for the app to be ready, because
 * the tray and notifications need it.
 */
function spawnServer(address: RendererAddress) {
  const entry = app.isPackaged
    ? join(process.resourcesPath, "server.mjs")
    : fileURLToPath(new URL("../../server/dist/main.js", import.meta.url));
  const child = launchServer(entry, address.origin, undefined, (message) => {
    void app.whenReady().then(() => handleServerMessage(message));
  });
  server = child;
  return child;
}

/** Waits for the server (launching one unless given) and (re)loads the renderer. */
async function start(address: RendererAddress, child = spawnServer(address)) {
  connection = await child.ready;
  if (appQuit.quitting()) {
    return;
  }
  void child.closed.then(({ diagnostic }) => handleCrash(diagnostic, address)).catch(startupFailed);
  window ??= createWindow(address.url);
  await window.loadURL(address.url);
  await revealWindow(window);
  deliverPendingActivation();
}

async function startupFailed(error: unknown) {
  if (appQuit.quitting()) {
    return;
  }
  await dialog.showMessageBox({
    type: "error",
    title: "Task Tracker could not start",
    message: "Task Tracker could not start.",
    detail: error instanceof Error ? error.message : String(error),
    buttons: ["Quit"],
  });
  app.quit();
}

/**
 * Installs an update downloaded in an earlier session before anything opens
 * (§7.13). True when the app is quitting to finish it.
 */
async function finishPendingUpdate(installation: DesktopInstallationServices) {
  try {
    const handoff = await installation.updates.takePendingAtStartup();
    if (handoff !== undefined) {
      restartWithUpdate(handoff);
      return true;
    }
  } catch (error) {
    console.warn(`Could not install the downloaded update: ${String(error)}`);
  }
  return false;
}

/** The renderer address and the server started before the app was ready. */
interface EarlyStart {
  readonly address: RendererAddress;
  readonly child: ServerProcess;
}

/**
 * Starts the server before the app is ready (§4). Windows children inherit
 * every inheritable handle, and Chromium launches renderers only once it is
 * ready. A server spawned while one launched could inherit its pipe and keep
 * a crashed window from ever being reported.
 */
function startServerEarly(): EarlyStart | Error {
  try {
    const address = rendererAddress();
    const child = spawnServer(address);
    // A failure before the app is ready is reported once openApplication awaits it.
    child.ready.catch(() => undefined);
    return { address, child };
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

async function openApplication(early: EarlyStart | Error) {
  if (early instanceof Error) {
    throw early;
  }
  const { address, child } = early;
  const installation = createDesktopInstallation();
  if (await finishPendingUpdate(installation)) {
    return;
  }
  registerToastActivation();
  void installation.clearInstallerCache();
  if (app.isPackaged) {
    // Packaged builds offer no reload or developer tools shortcuts.
    const template = applicationMenuTemplate(process.platform);
    Menu.setApplicationMenu(template === null ? null : Menu.buildFromTemplate(template));
    servePackagedRenderer(() => connection?.port);
  }
  denyPermissions();
  auxiliary = createAuxiliaryWindows({
    rendererUrl: address.url,
    preload: preloadPath,
    devTools: !app.isPackaged,
  });
  registerRendererHandlers(address, installation, auxiliary);
  powerMonitor.on("resume", requestReminderCheck);
  await start(address, child);
}

/** The renderer needs no browser permissions such as camera, notifications or geolocation. */
function denyPermissions() {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => {
    callback(false);
  });
  session.defaultSession.setPermissionCheckHandler(() => false);
}

/**
 * Registers every call a page may make to Electron main. Native calls from the
 * app window are limited to its main frame at the renderer page, on any route.
 */
function registerRendererHandlers(
  address: RendererAddress,
  installation: DesktopInstallationServices,
  windows: AuxiliaryWindows,
) {
  const isRendererFrame = mainFrameGuard(
    (contents) => contents === window?.webContents,
    (url) => url.split("#")[0] === address.url,
  );
  registerInstallationHandlers({
    ...installation,
    isRendererFrame,
    restartWith: restartWithUpdate,
  });
  registerTransferFileHandler({
    isRendererFrame,
    window: () => window,
    grant: (grant) => server?.send(grant) ?? false,
  });
  registerRendererIpc({
    isRendererFrame,
    windows,
    connection: () => connection,
    openItem: activateReminder,
  });
}

/**
 * Sets the AppUserModelID and toast activator CLSID before any window or
 * notification exists (§7.12). The installed build matches its installer's
 * Start-menu shortcut; other builds keep to their own, see {@link windowsAppIdentity}.
 */
function applyWindowsAppIdentity() {
  const identity = windowsAppIdentity({
    isPackaged: app.isPackaged,
    installed: detectRunningInstallation() !== undefined,
  });
  app.setAppUserModelId(identity.appUserModelId);
  app.setToastActivatorCLSID(identity.toastActivatorClsid);
}

/** Reads the OS user name for the instance scope, or nothing where the OS has none. */
function currentUserName() {
  try {
    return userInfo().username;
  } catch {
    return "";
  }
}

// One app runs per user and database (§7.12). The profile scopes Electron's lock.
app.setPath(
  "userData",
  instanceProfile(app.getPath("userData"), process.env.TASKTRACKER_DB_PATH, currentUserName()),
);
if (process.platform === "win32") {
  applyWindowsAppIdentity();
}

/** Takes Electron's single-instance lock while no other launch on the profile is taking it. */
function requestSingleInstance() {
  return withLaunchLock(app.getPath("userData"), () => app.requestSingleInstanceLock(), {
    warn: (message) => console.warn(message),
  });
}

if (requestSingleInstance()) {
  registerRendererScheme();
  app.on("second-instance", appQuit.onSecondInstance);
  app.on("before-quit", appQuit.beforeQuit);
  app.on("window-all-closed", () => app.quit());
  const early = startServerEarly();
  void app
    .whenReady()
    .then(() => openApplication(early))
    .catch(startupFailed);
} else {
  app.quit();
}
