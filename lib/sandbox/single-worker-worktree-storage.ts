// Node-only persistence adapter. Unbound: supplies no policy, authority, worker or dispatch.
// Trusted host prerequisites: directory is inaccessible to executors; every root writer and
// authority updater joins this exclusion boundary. This is NOT filesystem/process containment.
import { constants } from "node:fs";
import { lstat, open, readdir, realpath, rename, unlink } from "node:fs/promises";
import { randomBytes, createHash } from "node:crypto";
import { isAbsolute, join, relative } from "node:path";
import type { WorktreeContext, WorktreeIdentity, WorktreeLease, WorktreeRecord, WorktreeStoragePort } from "./worktree-port";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { boundedData, freezeDeep } from "../local-handoff/local-handoff-policy.ts";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { exactOwnData, capturedMethod } from "../db/executor-start-transaction.ts";

type Options = Readonly<{ directory: string; platformRoot: string;
  readContext(identity: WorktreeIdentity, purpose: "create" | "cleanup" | "reconcile"): Promise<WorktreeContext> }>;
function fail(): never { throw Error("worktree_storage_unavailable"); }
const maxBytes = 262144, maxRecords = 256;
const key = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9]{64}$/u.test(id);
const below = (parent: string, child: string) => { const r = relative(parent, child); return r === "" || (r !== ".." && !r.startsWith("../") && !isAbsolute(r)); };

/** Failures before release retain operation.lock indefinitely; there is no PID/TTL takeover.
 * A final release-directory-sync failure is ambiguous but occurs after awaited work ends.
 * Restart recovery must first prove all old callbacks/Git children excluded outside this port.
 * It is deliberately not a production authority source and is not wired into a composition.
 */
export async function createLocalSingleWorkerWorktreeStorage(options: Options): Promise<WorktreeStoragePort> {
  try {
    const c = exactOwnData(options, ["directory", "platformRoot", "readContext"]), readContext = capturedMethod(options, "readContext");
    if (!c || !readContext || typeof c.directory !== "string" || typeof c.platformRoot !== "string") fail();
    const directory = c.directory as string, root = c.platformRoot as string;
    if (![directory, root].every(p => isAbsolute(p) && p.length <= 1024 && !/[\x00-\x1f\x7f]/u.test(p)) || below(directory, root) || below(root, directory)) fail();
    async function inspect(path: string) {
      const s = await lstat(path);
      if (!s.isDirectory() || s.isSymbolicLink() || s.uid !== process.getuid?.() || (s.mode & 0o077) !== 0 || await realpath(path) !== path) fail();
      return { dev: s.dev, ino: s.ino };
    }
    const storeIdentity = await inspect(directory), rootIdentity = await inspect(root);
    async function checkRoots() {
      const a = await inspect(directory), b = await inspect(root);
      if (a.dev !== storeIdentity.dev || a.ino !== storeIdentity.ino || b.dev !== rootIdentity.dev || b.ino !== rootIdentity.ino) fail();
    }
    async function syncDirectory() { const h = await open(directory, constants.O_RDONLY | constants.O_NOFOLLOW); try { await h.sync(); } finally { await h.close(); } }
    function capture(value: unknown, id: string): WorktreeRecord {
      const r = structuredClone(boundedData(value)) as WorktreeRecord;
      if (!r || !key(r.resourceId) || r.resourceId !== id || !Number.isSafeInteger(r.version) || r.version < 1 || !r.identity) fail();
      const i = r.identity;
      if (![i.workspaceId, i.projectId, i.executionId].every(x => typeof x === "string" && /^[a-z0-9][a-z0-9._-]{0,63}$/u.test(x))
        || !Number.isSafeInteger(i.resourceGeneration) || i.resourceGeneration < 1 || !key(i.specFingerprint)
        || createHash("sha256").update(JSON.stringify([i.workspaceId, i.projectId, i.executionId, i.resourceGeneration])).digest("hex") !== id) fail();
      if (Buffer.byteLength(JSON.stringify(r), "utf8") > maxBytes) fail();
      return freezeDeep(r);
    }
    async function read(id: string): Promise<WorktreeRecord | null> {
      if (!key(id)) fail();
      let h;
      try { h = await open(join(directory, `record-${id}.json`), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK); }
      catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return null; throw e; }
      try {
        const stat = await h.stat();
        if (!stat.isFile() || stat.nlink !== 1 || stat.uid !== process.getuid?.() || (stat.mode & 0o077) !== 0 || stat.size > maxBytes) fail();
        const bytes = Buffer.alloc(maxBytes + 1), count = await h.read(bytes, 0, bytes.length, 0), after = await h.stat();
        if (count.bytesRead !== stat.size || after.size !== stat.size || after.mtimeMs !== stat.mtimeMs) fail();
        return capture(JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(bytes.subarray(0, count.bytesRead))), id);
      } finally { await h.close(); }
    }
    async function names() {
      // readdir cannot authorize a partial inventory; any unexpected file fails closed.
      const n = await readdir(directory);
      if (n.length > maxRecords + 1 || n.some(x => x !== "operation.lock" && !/^record-[a-f0-9]{64}\.json$/u.test(x))) fail();
      return n.filter(x => x !== "operation.lock").sort();
    }
    return Object.freeze({ async withExclusive<T>(platformRoot: string, action: (lease: WorktreeLease) => Promise<T>): Promise<T> {
      let lock: Awaited<ReturnType<typeof open>> | undefined, active = true, failed = false, pending = 0;
      let serial: Promise<unknown> = Promise.resolve();
      const lockPath = join(directory, "operation.lock");
      try {
        if (platformRoot !== root || typeof action !== "function") fail();
        await checkRoots();
        lock = await open(lockPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
        await lock.writeFile(randomBytes(32).toString("hex")); await lock.sync(); await syncDirectory();
        const lockIdentity = await lock.stat();
        async function check() {
          if (!active || failed) fail(); await checkRoots();
          const s = await lstat(lockPath);
          if (!s.isFile() || s.nlink !== 1 || s.dev !== lockIdentity.dev || s.ino !== lockIdentity.ino || (s.mode & 0o077) !== 0) fail();
        }
        async function operation<U>(work: () => Promise<U>): Promise<U> {
          pending++;
          const next = serial.then(async () => { await check(); return await work(); });
          serial = next.catch(() => undefined);
          try { return await next; }
          catch { failed = true; return fail(); }
          finally { pending--; }
        }
        const lease = Object.freeze<WorktreeLease>({
          context: (identity, purpose) => operation(async () => {
            // Re-read on EVERY request. Domain contract validates authority/snapshot; no cached grant.
            return await Reflect.apply(readContext!, undefined, [freezeDeep(boundedData(identity)), purpose]) as WorktreeContext;
          }),
          read: id => operation(() => read(id)),
          list: () => operation(async () => {
            const rows: WorktreeRecord[] = [];
            for (const n of await names()) { const r = await read(n.slice(7, -5)); if (!r) fail(); rows.push(r); }
            return Object.freeze(rows);
          }),
          save: (record, expectedVersion) => operation(async () => {
            const r = capture(record, record?.resourceId), existing = await read(r.resourceId);
            if ((existing?.version ?? null) !== expectedVersion || r.version !== (expectedVersion ?? 0) + 1) fail();
            const inventory = await names(); if (!existing && inventory.length >= maxRecords) fail();
            const temp = join(directory, `pending-${randomBytes(16).toString("hex")}`);
            const h = await open(temp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
            try { await h.writeFile(JSON.stringify(r) + "\n", "utf8"); await h.sync(); } finally { await h.close(); }
            await check(); await rename(temp, join(directory, `record-${r.resourceId}.json`)); await syncDirectory();
          }),
        });
        const result = await action(lease);
        if (pending !== 0 || failed) fail(); await check(); active = false;
        // Trusted callback must await every Git child; this adapter is not a process supervisor.
        await unlink(lockPath); await syncDirectory();
        return result;
      } catch { failed = true; return fail(); }
      finally { active = false; if (lock) await lock.close().catch(() => {}); }
    } });
  } catch { return fail(); }
}
