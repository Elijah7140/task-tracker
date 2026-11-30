import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { STARTED_WITH_SYSTEM_ARG } from "../startup-launch.js";
import type { StartupEntry } from "./startup-registration.js";

/** The autostart file name. */
export const AUTOSTART_FILE_NAME = "task-tracker.desktop";

/**
 * `XDG_CONFIG_HOME` when it holds an absolute path, as the XDG base directory
 * specification requires; otherwise `~/.config`.
 */
export function resolveConfigDirectory(xdgConfigHome: string | undefined, homeDirectory: string) {
  return xdgConfigHome !== undefined && xdgConfigHome !== "" && isAbsolute(xdgConfigHome)
    ? xdgConfigHome
    : join(homeDirectory, ".config");
}

const EXEC_ESCAPES: Readonly<Record<string, string>> = {
  '"': '\\"',
  "`": "\\`",
  $: "\\$",
  "\\": "\\\\",
  "%": "%%",
};

/**
 * Quotes a path for the `Exec` key. Inside quotes, the desktop entry specification
 * escapes `"`, `` ` ``, `$` and backslash with a backslash, and doubles `%`.
 */
function quoteExecArgument(path: string) {
  return `"${path.replaceAll(/["`$\\%]/g, (character) => EXEC_ESCAPES[character] ?? character)}"`;
}

/** A launcher unescapes the entry's string value before it parses the Exec quotes. */
function escapeStringValue(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\n", "\\n")
    .replaceAll("\r", "\\r")
    .replaceAll("\t", "\\t");
}

function desktopEntryText(executablePath: string) {
  return [
    "[Desktop Entry]",
    "Type=Application",
    "Name=Task Tracker",
    `Exec=${escapeStringValue(`${quoteExecArgument(executablePath)} ${STARTED_WITH_SYSTEM_ARG}`)}`,
    "Terminal=false",
    "X-GNOME-Autostart-enabled=true",
    "",
  ].join("\n");
}

/** The file's text, or nothing when it does not exist. */
async function readExisting(filePath: string) {
  try {
    return await readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
}

/**
 * Starts the AppImage at sign-in through an XDG autostart file,
 * `$XDG_CONFIG_HOME/autostart/task-tracker.desktop` (§7.13), with the argument
 * that lets it open straight into the tray. Writing is idempotent.
 */
export function linuxStartupEntry(
  configDirectory: string,
  executablePath: string,
): StartupEntry & { readonly filePath: string } {
  const filePath = join(configDirectory, "autostart", AUTOSTART_FILE_NAME);
  const text = desktopEntryText(executablePath);
  const write = async () => {
    await mkdir(join(configDirectory, "autostart"), { recursive: true });
    await writeFile(filePath, text);
  };
  const refresh = async () => {
    const existing = await readExisting(filePath);
    if (existing !== undefined && existing !== text) {
      await write();
    }
  };
  return { filePath, write, remove: () => rm(filePath, { force: true }), refresh };
}
