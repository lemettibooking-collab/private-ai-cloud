import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { WorkflowRuntimeDatabase } from "../../lib/db/workflow-runtime-store";
// @ts-expect-error Direct Node TypeScript requires extension.
import { controllerPreparationFixture } from "../fixtures/controller-preparation.mts";
const live = await import(new URL("./helpers/live-pg.ts", import.meta.url).href) as typeof import("./helpers/live-pg");
const store = await import(new URL("../../lib/db/development-controller-store.ts", import.meta.url).href) as typeof import("../../lib/db/development-controller-store");
const controller = await import(new URL("../../lib/roadmap/development-controller.ts", import.meta.url).href) as typeof import("../../lib/roadmap/development-controller");
const authorityCore = await import(new URL("../../lib/db/executor-current-authority-store.ts", import.meta.url).href) as typeof import("../../lib/db/executor-current-authority-store");
const db = await live.useLiveDatabase("controller_prepe2e");
type Fixture = Awaited<ReturnType<typeof controllerPreparationFixture>>;
const count = async (table: string, workspace: string) => Number((await db.admin.query(`select count(*)::int as n from ${table} where workspace_id=$1`, [workspace])).rows[0].n);
async function noTransmission(x: Fixture) {
  for (const table of ["executor_exposure_budgets", "executor_attempt_exposures", "executor_attempt_events", "executor_provider_executions", "executor_attempt_results"])
    assert.equal(await count(table, x.workspaceId), 0, table);
  assert.equal((await db.admin.query("select count(*)::int as n from controller_operations where workspace_id=$1 and kind='executor'", [x.workspaceId])).rows[0].n, 0);
}
test("real preparation-only Controller → exact approved intent → authority → profile → lifetime → Git → locked canonical request, with no reservation/transmission", async () => {
  const x = await controllerPreparationFixture(db, "prep-e2e");
  try {
    x.install({ ...x.grant, writePaths: ["src/a.ts", "src/not-in-task.ts"] }); // Server grant is still narrowed by factual task admission.
    const runtime = x.createRuntime(), request = await x.toIntent(runtime);
    const state = await store.createDevelopmentControllerStore({ database: x.database, tenant: x.tenant }).read("project-a", x.task.taskId); assert.ok(state?.approvedPlan);
    assert.equal(state.approvedPlan.approvalRequestId, x.binding.approval_request_id);
    assert.equal(state.approvedPlan.revision, x.grant.planRevision); assert.equal(state.approvedPlan.executionFingerprint, x.grant.planFingerprint);
    assert.equal(state.task.status, "running"); assert.equal(state.attempts.length, 1);
    const intent = state.attempts[0]; assert.deepEqual(intent.context, { files: [{ path: "src/a.ts", content: "export const factualContext = 7;\n" }] });
    const command = { ...x.base, commandId: "locked-controller", expectedVersion: state.task.version, expectedControllerRevision: state.revision };
    const locked = await runtime.advanceController(command, x.session); assert.equal(locked.status, "live_unavailable");
    const receipt = await runtime.prepareExecution(request, x.session); assert.equal(receipt.status, "pre_transmission_locked");
    assert.ok("requestFingerprint" in receipt); assert.equal(receipt.budgetStatus, "not_reserved"); assert.equal(receipt.providerStartCapability, null);
    assert.equal(receipt.transmissionAvailable, false); assert.equal(receipt.publicationAvailable, false); assert.equal(receipt.runtimeDispatchAllowed, false);
    assert.equal(receipt.developmentRunId, intent.developmentRunId); assert.equal(receipt.intentFingerprint, intent.intentFingerprint); assert.equal(receipt.baseline, x.baseline);
    const rows = (await readdir(x.settings.storageDirectory)).filter(f => /^record-[a-f0-9]{64}\.json$/u.test(f)); assert.equal(rows.length, 1);
    const resource = JSON.parse(await readFile(join(x.settings.storageDirectory, rows[0]), "utf8"));
    assert.equal(resource.state, "ready"); assert.equal(resource.baselineCommit, x.baseline);
    const sandbox = (await db.admin.query("select metadata->'lifetime'->'sandbox' as sandbox from audit_events where workspace_id=$1 and event_type='development.worker_lifetime.v1' order by (metadata->>'revision')::int desc limit 1", [x.workspaceId])).rows[0].sandbox;
    assert.deepEqual(sandbox.spec.filesystem.writablePaths, ["src/a.ts"]);
    assert.equal(x.gitAt(resource.path, "rev-parse", "HEAD"), x.baseline);
    const worktrees = x.gitAt(x.root, "worktree", "list", "--porcelain").split("\n").filter(r => r.startsWith("worktree ")); assert.equal(worktrees.length, 2);
    assert.deepEqual(await runtime.prepareExecution(request, x.session), receipt);
    assert.equal((await readdir(x.settings.storageDirectory)).filter(f => f.startsWith("record-")).length, 1);
    assert.equal(await count("executor_authority_events", x.workspaceId), 1);
    assert.equal((await db.admin.query("select count(*)::int as n from audit_events where workspace_id=$1 and event_type='development.pre_transmission_prepared'", [x.workspaceId])).rows[0].n, 1);
    const concurrent = await x.createRuntime().prepareExecution({ ...request, commandId: "other-worker" }, x.session); assert.equal(concurrent.status, "blocked");
    const restart = x.createRuntime(); assert.equal((await restart.prepareExecution(request, x.session)).status, "blocked"); // No worker resurrection.
    const after = await store.createDevelopmentControllerStore({ database: x.database, tenant: x.tenant }).read("project-a", x.task.taskId); assert.equal(after?.revision, state.revision); assert.equal(after?.attempts.length, 1);
    await noTransmission(x);
    for (const method of ["invoke", "start", "reserve", "commitProviderStart", "armStart", "createExecutorFence", "publish"]) assert.equal(Object.hasOwn(runtime, method), false);
  } finally { await x.dispose(); }
});
test("fresh Owner checks and source revocation before COMMIT preserve Controller CAS and prevent stale intent", async () => {
  const x = await controllerPreparationFixture(db, "prep-owner");
  try {
    const ordinary = x.createRuntime(), before = await ordinary.inspect(x.base, x.session); assert.ok("state" in before && before.state);
    await db.admin.query("update auth_identities set status='disabled' where user_id=$1", [x.ownerId]);
    assert.equal((await ordinary.advanceController({ ...x.base, commandId: "revoked-owner", expectedVersion: before.state.taskVersion, expectedControllerRevision: before.state.controllerRevision }, x.session)).status, "recovery_required"); // Original Controller's opaque failed-transaction result.
    await db.admin.query("update auth_identities set status='active' where user_id=$1", [x.ownerId]);
    let revoked = false;
    const proxy: WorkflowRuntimeDatabase = { async connect() { const c = await x.database.connect(); return {
      async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
        if (!revoked && sql.includes("insert into controller_attempt_intents")) { revoked = true; x.install(null); }
        return c.query<Row>(sql, values);
      }, release: (destroy?: boolean) => c.release(destroy),
    }; } };
    const runtime = x.createRuntime(proxy); let failed: Record<string, unknown> | null = null;
    for (let i = 0; i < 12; i++) {
      const s = await runtime.inspect(x.base, x.session); assert.ok("state" in s && s.state);
      const cmd = { ...x.base, commandId: `owner-tick-${i}`, expectedVersion: s.state.taskVersion, expectedControllerRevision: s.state.controllerRevision };
      const result = await runtime.advanceController(cmd, x.session);
      if (revoked) { assert.notEqual(result.status, "applied"); failed = cmd; break; }
      assert.equal(result.status, "applied");
    }
    assert.ok(revoked && failed);
    const stored = await store.createDevelopmentControllerStore({ database: x.database, tenant: x.tenant }).read("project-a", x.task.taskId); assert.ok(stored);
    assert.equal(stored.attempts.length, 0); assert.equal(stored.revision, failed.expectedControllerRevision);
    x.install(x.grant); assert.equal((await runtime.advanceController(failed, x.session)).status, "applied");
    await noTransmission(x);
  } finally { await x.dispose(); }
});
test("Controller CAS replay/concurrency and protected-source/input revocation cannot create alternative intent or worker", async () => {
  const x = await controllerPreparationFixture(db, "prep-cas");
  try {
    const runtime = x.createRuntime(), view = await runtime.inspect(x.base, x.session); assert.ok("state" in view && view.state);
    const command = { ...x.base, commandId: "consume-once", expectedVersion: view.state.taskVersion, expectedControllerRevision: view.state.controllerRevision };
    const race = await Promise.all([runtime.advanceController(command, x.session), x.createRuntime().advanceController({ ...command, commandId: "competing" }, x.session)]);
    assert.equal(race.filter(r => r.status === "applied").length, 1);
    assert.ok(["conflict", "replayed"].includes(race.find(r => r.status !== "applied")!.status));
    const current = await runtime.inspect(x.base, x.session); assert.ok("state" in current && current.state);
    const replay = await runtime.advanceController({ ...command, commandId: race[0].status === "applied" ? "consume-once" : "competing" }, x.session); assert.equal(replay.status, "replayed");
    const afterReplay = await runtime.inspect(x.base, x.session); assert.ok("state" in afterReplay); assert.deepEqual(afterReplay.state, current.state);
    const request = await x.toIntent(runtime);
    for (const extra of [{ repository: x.grant.repository }, { approved: true }, { workspaceId: "foreign" }, { mode: "internal_fake" }, { profile: x.grant }]) assert.equal((await runtime.prepareExecution({ ...request, ...extra }, x.session)).status, "blocked");
    assert.equal((await runtime.prepareExecution(request, null)).status, "blocked");
    x.install({ ...x.grant, writePaths: ["src/other.ts"] }); assert.equal((await runtime.prepareExecution(request, x.session)).status, "blocked");
    x.install(null); assert.equal((await runtime.prepareExecution(request, x.session)).status, "blocked");
    x.install({ ...x.grant, planRevision: x.grant.planRevision + 1 }); assert.equal((await runtime.prepareExecution(request, x.session)).status, "blocked");
    x.install(x.grant); assert.equal((await runtime.prepareExecution(request, x.session)).status, "pre_transmission_locked");
    x.install({ ...x.grant, target: { ...x.grant.target, modelId: "changed-model" } });
    assert.equal((await x.createRuntime().prepareExecution(request, x.session)).status, "blocked");
    assert.equal(await count("executor_authority_events", x.workspaceId), 1); // Changed command never registers alternate authority.
    await noTransmission(x);
  } finally { await x.dispose(); }
});
test("unknown budget read and authority revoked after request inspection deny final boundary", async () => {
  for (const attack of ["unknown", "revoked"] as const) {
    const x = await controllerPreparationFixture(db, `prep-${attack}`);
    try {
      const original = x.createRuntime(), request = await x.toIntent(original);
      const state = await store.createDevelopmentControllerStore({ database: x.database, tenant: x.tenant }).read("project-a", x.task.taskId); assert.ok(state?.attempts[0]); const intent = state.attempts[0];
      const authority = authorityCore.createPostgresExecutorCurrentAuthorityStore({ database: x.database, tenant: x.tenant, projectId: "project-a", configuration: intent.configuration,
        controllerBinding: { projectTaskId: x.task.taskId, intentFingerprint: intent.intentFingerprint } });
      let inspect = false, attacked = false;
      const proxy: WorkflowRuntimeDatabase = { async connect() {
        const c = await x.database.connect(); return { async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
          if (sql.includes("executor:budget-lock") && !attacked) {
            if (attack === "unknown") { attacked = true; throw Error("synthetic unavailable budget"); }
            inspect = true;
          }
          const result = await c.query<Row>(sql, values);
          // Original COMMIT completes BEFORE borrowing a connection for factual revocation.
          if (inspect && !attacked && sql.includes("executor-transaction:commit")) { attacked = true; assert.equal((await authority.revokeCurrentAuthority()).status, "revoked"); }
          return result;
        }, release: (destroy?: boolean) => c.release(destroy) };
      } };
      const result = await x.createRuntime(proxy).prepareExecution(request, x.session); assert.equal(attacked, true); assert.equal(result.status, "blocked");
      assert.equal((await db.admin.query("select count(*)::int as n from audit_events where workspace_id=$1 and event_type='development.pre_transmission_prepared'", [x.workspaceId])).rows[0].n, 0);
      await noTransmission(x);
    } finally { await x.dispose(); }
  }
});
test("physical prepared-worktree drift is denied on retry instead of trusting idempotent journal state", async () => {
  const x = await controllerPreparationFixture(db, "prep-drift");
  try {
    const runtime = x.createRuntime(), request = await x.toIntent(runtime); assert.equal((await runtime.prepareExecution(request, x.session)).status, "pre_transmission_locked");
    const record = (await readdir(x.settings.storageDirectory)).find(f => f.startsWith("record-")); assert.ok(record);
    const resource = JSON.parse(await readFile(join(x.settings.storageDirectory, record), "utf8"));
    await writeFile(join(resource.path, "src/a.ts"), "export const changed = 8;\n");
    x.gitAt(resource.path, "add", "--", "src/a.ts"); x.gitAt(resource.path, "-c", "user.name=Fixture", "-c", "user.email=fixture@pac.test", "commit", "--quiet", "-m", "synthetic drift");
    assert.equal((await runtime.prepareExecution(request, x.session)).status, "blocked"); await noTransmission(x);
  } finally { await x.dispose(); }
});
test("preparation_only cannot observe/reconcile a pending execution or fabricate any gate evidence", async () => {
  const x = await controllerPreparationFixture(db, "prep-ports");
  try {
    const runtime = x.createRuntime(), request = await x.toIntent(runtime), s = await store.createDevelopmentControllerStore({ database: x.database, tenant: x.tenant }).read("project-a", x.task.taskId); assert.ok(s?.runs[0]);
    const pending = await store.createDevelopmentControllerStore({ database: x.database, tenant: x.tenant }).requestOperation({ ...x.base, commandId: "pending-test-only", expectedVersion: s.task.version, expectedControllerRevision: s.revision,
      developmentRunId: request.developmentRunId, expectedRunRevision: s.runs[0].revision, kind: "executor" }); assert.equal(pending.status, "applied"); assert.ok(pending.state);
    let calls = 0; const trap = async () => { calls++; throw Error("external port must remain unreachable"); };
    const c = controller.createDevelopmentController({ database: x.database, tenant: x.tenant, repository: { repository: { id: "repo-a", baseline: x.baseline }, allowedPaths: x.grant.writePaths },
      routingSource: { read: () => x.grant.routing }, contextSource: { prepare: trap }, executorPort: { mode: "preparation_only", prepare: trap, start: trap, observe: trap, reconcile: trap }, qualityPort: { run: trap }, securityPort: { run: trap } });
    const d = await c.advanceController({ ...x.base, commandId: "must-not-observe", expectedVersion: pending.state.task.version, expectedControllerRevision: pending.state.revision });
    assert.equal(d.status, "live_unavailable"); assert.equal(d.action, "await_executor_outcome"); assert.equal(calls, 0); assert.equal(d.state?.revision, pending.state.revision);
  } finally { await x.dispose(); }
});
