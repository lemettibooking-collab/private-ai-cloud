import assert from "node:assert/strict";
import { test } from "node:test";
import type { TrustedRuntimeProfile } from "../lib/composition/trusted-runtime-profile";
import type { WorkerLifetime } from "../lib/db/worker-lifetime-journal";
const journal = await import(new URL("../lib/db/worker-lifetime-journal.ts", import.meta.url).href) as typeof import("../lib/db/worker-lifetime-journal");
const sandbox = await import(new URL("../lib/sandbox/worker-lifetime-sandbox.ts", import.meta.url).href) as typeof import("../lib/sandbox/worker-lifetime-sandbox");
const domain = await import(new URL("../lib/contracts/sandbox-execution.ts", import.meta.url).href) as typeof import("../lib/contracts/sandbox-execution");
const fp = (await import(new URL("../lib/roadmap/roadmap-contract.ts", import.meta.url).href) as typeof import("../lib/roadmap/roadmap-contract")).roadmapFingerprint;
const projectId = "project-a", workspace = "workspace-a", workerId = `worker-${"1".repeat(32)}`;
function fixture() {
  const p: TrustedRuntimeProfile = { schemaVersion: 1, status: "active", workspaceId: workspace, projectId, ownerId: "00000000-0000-4000-8000-000000000001",
    repositoryUrl: "https://github.com/example/repo", repositoryRevision: 0, repository: { workspaceId: workspace, projectId, repositoryId: "repo-a", root: "/tmp/synthetic-only", commonDirectory: "/tmp/synthetic-only/.git", rootIdentity: { device: 1, inode: 1 }, commonIdentity: { device: 1, inode: 2 }, protectedBranches: ["main"] },
    baseline: "a".repeat(40), readPaths: ["src/a.ts"], writePaths: ["src/a.ts"], projectTaskId: "project-task", planId: "plan-a", planRevision: 1, planFingerprint: "b".repeat(64), approvalRequestId: "00000000-0000-4000-8000-000000000002",
    developmentRunId: "run-a", attemptNumber: 1, authorityGeneration: 1, intentFingerprint: "c".repeat(64) };
  const lifetimeId = fp([workspace, projectId, p.developmentRunId, 1, 1, p.intentFingerprint]);
  const l: WorkerLifetime = { lifetimeId, workerId, projectTaskId: p.projectTaskId, developmentRunId: p.developmentRunId, attemptNumber: 1, authorityGeneration: 1,
    intentFingerprint: p.intentFingerprint, profileFingerprint: fp(p), ownerId: p.ownerId, phase: "admitted", terminal: null, resultFingerprint: null, ...sandbox.admitWorkerSandbox(p, lifetimeId, workerId, 1000) };
  const entry = (revision: number, lifetime: WorkerLifetime, previousFingerprint: string | null, commandId = `cmd-${revision}`) => {
    const payload = { revision, commandId, requestFingerprint: fp([commandId]), previousFingerprint, lifetime }; return { ...payload, fingerprint: fp(payload) };
  };
  const first = entry(1, l, null), marker = { schemaVersion: 1, kind: "worker_lifetime_enrollment", projectId };
  function client(entries: readonly unknown[], enrolled = true, checkpointEntries = entries) {
    return { async query(sql: string) { return sql.includes("worker:enrollment") ? { rows: enrolled ? [{ intent_fingerprint: fp(marker), result: marker }] : [], rowCount: enrolled ? 1 : 0 }
      : sql.includes("worker:checkpoints") ? { rows: checkpointEntries.map(value => { const e = value as { revision: number; fingerprint: string }; const result = { schemaVersion: 1, kind: "worker_lifetime_checkpoint", projectId, revision: e.revision, fingerprint: e.fingerprint }; return { result, intent_fingerprint: fp(result) }; }), rowCount: checkpointEntries.length }
      : { rows: entries.map(metadata => ({ metadata })), rowCount: entries.length }; }, release() {} } as import("../lib/db/workflow-runtime-store").WorkflowRuntimeSqlClient;
  }
  return { l, first, entry, client };
}
test("journal rejects rehashed semantic contradictions, changed identity, duplicate key and deleted complete history", async () => {
  const f = fixture(); assert.equal((await journal.readWorkerJournal(f.client([f.first]), workspace, projectId)).length, 1);
  const c = domain.createSandboxExecutionContract(f.l.sandboxConfiguration), s = f.l.sandbox;
  const next = c.apply(s, { commandId: "prepare", expectedRevision: s.revision, fence: s.fence, action: { type: "prepare" } }, sandbox.workerSandboxAuthority(f.l, 1100)); assert.ok(next.snapshot);
  const preparing: WorkerLifetime = { ...f.l, phase: "preparing", sandbox: next.snapshot };
  for (const bad of [f.entry(2, { ...f.l, phase: "released" }, f.first.fingerprint), f.entry(2, { ...preparing, workerId: `worker-${"2".repeat(32)}` }, f.first.fingerprint), f.entry(2, preparing, "f".repeat(64)), f.entry(2, preparing, f.first.fingerprint, f.first.commandId)]) {
    await assert.rejects(() => journal.readWorkerJournal(f.client([f.first, bad]), workspace, projectId));
  }
  await assert.rejects(() => journal.readWorkerJournal(f.client([]), workspace, projectId)); // Sticky immutable enrollment, no legacy downgrade.
  await assert.rejects(() => journal.readWorkerJournal(f.client([f.first], false), workspace, projectId));
  await assert.rejects(() => journal.readWorkerJournal(f.client([f.first], true, [f.first, f.entry(2, preparing, f.first.fingerprint)]), workspace, projectId)); // Deleted suffix cannot roll back to an old released state.
  let inserts = 0;
  const client = { async query() { inserts++; return { rows: [], rowCount: 1 }; }, release() {} } as import("../lib/db/workflow-runtime-store").WorkflowRuntimeSqlClient;
  await assert.rejects(() => journal.appendWorkerJournal(client, workspace, projectId, [f.first], "bad-release", fp(["bad"]), { ...f.l, phase: "released" }));
  assert.equal(inserts, 0);
});
