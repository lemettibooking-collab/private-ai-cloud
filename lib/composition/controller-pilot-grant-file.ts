import { constants, lstatSync, realpathSync, openSync, fstatSync, readSync, closeSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error Direct Node TypeScript requires extension.
import { captureControllerPreparationGrant } from "./controller-preparation-grant.ts";
function deny(): never { throw Error("pilot_unavailable"); }
/** Synchronous source so existing transaction/current-source fences can re-read it.
 * No environment fallback, defaults, symlink, hardlink or group-readable config. */
export function readControllerPilotGrant(directory: string) {
  try {
    const before = lstatSync(directory);
    if (realpathSync(directory) !== directory || !before.isDirectory() || before.uid !== process.getuid?.() || (before.mode & 0o077)) deny();
    const fd = openSync(join(directory, "controller-executor-pilot-grant.json"), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const s = fstatSync(fd);
      if (!s.isFile() || s.nlink !== 1 || s.uid !== process.getuid?.() || (s.mode & 0o077) || s.size < 1 || s.size > 32768) deny();
      const b = Buffer.alloc(32769), n = readSync(fd, b, 0, b.length, 0), end = lstatSync(directory);
      if (n !== s.size || before.dev !== end.dev || before.ino !== end.ino) deny();
      const value: unknown = JSON.parse(b.subarray(0, n).toString("utf8"));
      return captureControllerPreparationGrant({ read: () => value });
    } finally { closeSync(fd); }
  } catch { return deny(); }
}
export function controllerPilotUnused(directory: string): boolean {
  try { lstatSync(join(directory, "controller-executor-pilot.used")); return false; }
  catch (e) { return e instanceof Error && "code" in e && e.code === "ENOENT"; }
}
