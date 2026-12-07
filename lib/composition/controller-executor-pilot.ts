import { constants } from "node:fs";
import { createHash } from "node:crypto";
import { lstat, open, realpath } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import type { ExecutorFetch } from "../executors/openai-agents-executor";
// @ts-expect-error Direct Node TypeScript requires extension.
import { exactOwnData } from "../db/executor-start-transaction.ts";

function denied(): never { throw Error("controller_pilot_unavailable"); }
const digest = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{64}$/u.test(v);
/** Protected host credential, never an env/browser/repository fallback. The full
 * trusted grant fingerprint binds Owner/workspace/task/provider/model/account. */
export async function readControllerExecutorPilotKey(directory: string, grantFingerprint: string): Promise<string> {
  try {
    const root = await lstat(directory);
    if (!digest(grantFingerprint) || await realpath(directory) !== directory || !root.isDirectory()
      || root.uid !== process.getuid?.() || (root.mode & 0o077)) denied();
    const file = await open(join(directory, "controller-executor-pilot-key.json"), constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const s = await file.stat();
      if (!s.isFile() || s.nlink !== 1 || s.uid !== process.getuid?.() || (s.mode & 0o077) || s.size < 1 || s.size > 2048) denied();
      const b = Buffer.alloc(2049), read = await file.read(b, 0, b.length, 0);
      if (read.bytesRead !== s.size) denied();
      const key = exactOwnData(JSON.parse(b.subarray(0, read.bytesRead).toString("utf8")), ["schemaVersion", "grantFingerprint", "apiKey"]);
      const end = await lstat(directory);
      if (!key || key.schemaVersion !== 1 || key.grantFingerprint !== grantFingerprint || typeof key.apiKey !== "string"
        || !/^[a-zA-Z0-9_-]{16,512}$/u.test(key.apiKey) || root.dev !== end.dev || root.ino !== end.ino) denied();
      return key.apiKey;
    } finally { await file.close(); }
  } catch { return denied(); }
}
/** Host-only additional interlock. It does NOT issue DB authority, reserve funds or
 * replace Owner/transmission/financial consent. Only the authenticated root binds IO.
 * One permanent O_EXCL receipt seals the pilot before credentials/final DB fences.
 * Never remove/rearm it automatically, including after an ambiguous filesystem ACK. */
export function createControllerExecutorPilotIO(input: {
  directory: string; grantFingerprint(): string; credential(): Promise<string> | string;
  post: ExecutorFetch; clock?: () => number;
}) {
  let prepared: string | null = null, sent = false;
  const clock = input.clock ?? Date.now;
  async function directory() {
    const s = await lstat(input.directory);
    if (!isAbsolute(input.directory) || await realpath(input.directory) !== input.directory || !s.isDirectory()
      || s.isSymbolicLink() || s.uid !== process.getuid?.() || (s.mode & 0o077)) denied();
    return s;
  }
  async function preparePost(request: Readonly<{ requestFingerprint: string }>) {
    if (prepared || sent || !digest(request.requestFingerprint)) return false;
    try {
      const before = await directory();
      const file = await open(join(input.directory, "controller-executor-pilot.json"), constants.O_RDONLY | constants.O_NOFOLLOW);
      let policy: Record<string, unknown> | null;
      try {
        const s = await file.stat();
        if (!s.isFile() || s.nlink !== 1 || s.uid !== process.getuid?.() || (s.mode & 0o077) || s.size < 1 || s.size > 4096) denied();
        const b = Buffer.alloc(4097), read = await file.read(b, 0, b.length, 0);
        if (read.bytesRead !== s.size) denied();
        policy = exactOwnData(JSON.parse(b.subarray(0, read.bytesRead).toString("utf8")),
          ["schemaVersion", "feature", "grantFingerprint", "requestFingerprint", "createdAt", "expiresAt"]);
      } finally { await file.close(); }
      const now = clock();
      if (!policy || policy.schemaVersion !== 1 || policy.feature !== "Development Agent Status Panel"
        || !digest(policy.grantFingerprint) || policy.grantFingerprint !== input.grantFingerprint()
        || policy.requestFingerprint !== request.requestFingerprint
        || !Number.isSafeInteger(policy.createdAt) || !Number.isSafeInteger(policy.expiresAt)
        || Number(policy.createdAt) > now || Number(policy.expiresAt) <= now
        || Number(policy.expiresAt) - Number(policy.createdAt) > 15 * 60 * 1000) denied();
      const after = await directory();
      if (before.dev !== after.dev || before.ino !== after.ino) denied();
      const receipt = await open(join(input.directory, "controller-executor-pilot.used"),
        constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | constants.O_NOFOLLOW, 0o600);
      try {
        await receipt.writeFile(JSON.stringify({ schemaVersion: 1, status: "disabled", grantFingerprint: policy.grantFingerprint,
          requestFingerprint: request.requestFingerprint, consumedAt: now }));
        await receipt.sync();
      } finally { await receipt.close(); }
      const dir = await open(input.directory, constants.O_RDONLY | constants.O_NOFOLLOW);
      try { await dir.sync(); } finally { await dir.close(); }
      // Re-read trusted construction after filesystem IO. Final Owner/financial DB
      // rechecks still occur in the existing transport AFTER this interlock returns.
      const final = await directory();
      if (final.dev !== before.dev || final.ino !== before.ino || clock() >= Number(policy.expiresAt)
        || input.grantFingerprint() !== policy.grantFingerprint) denied();
      prepared = request.requestFingerprint;
      return true;
    } catch { return false; }
  }
  return Object.freeze({ preparePost,
    credential() { if (!prepared || sent) denied(); return input.credential(); },
    post: ((url, init) => {
      if (!prepared || sent || url !== "https://api.openai.com/v1/agents/sessions" || init.method !== "POST"
        || init.redirect !== "error" || init.signal.aborted || createHash("sha256").update(init.body).digest("hex") !== prepared) denied();
      sent = true; // No await or filesystem IO between final DB fence and native fetch.
      return input.post(url, init);
    }) as ExecutorFetch,
  });
}
