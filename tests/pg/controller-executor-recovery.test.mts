import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Direct Node TypeScript requires extension.
import { controllerRecoveryFixture, syntheticRecoveryCredential } from "../fixtures/controller-recovery.mts";
const live = await import(new URL("./helpers/live-pg.ts", import.meta.url).href) as typeof import("./helpers/live-pg");
const db = await live.useLiveDatabase("controller_recovery");
test("fresh recovery root reconstructs known historical IDs, settles with GET only and physically cleans original worker", async () => {
  const f = await controllerRecoveryFixture(db, "r1-positive"); try {
    const before = await f.lifetime(); assert.equal((await f.exposure()).held, "10000"); const a = await f.approveRecovery();
    const root = f.createRecovery(); assert.equal((await root.recover(a.request, f.session)).status, "released");
    const after = await f.lifetime(); assert.equal(after.workerId, before.workerId); assert.equal(after.lifetimeId, before.lifetimeId); assert.equal(after.phase, "released");
    assert.equal((await f.exposure()).state, "settled"); assert.equal((await f.exposure()).held, "0"); assert.equal(f.posts(), 1); assert.ok(f.gets() > 0);
    const gets = f.gets(); assert.equal((await root.recover(a.request, f.session)).status, "released"); assert.equal(f.gets(), gets); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
test("expired transmission consent cannot authorize GET; fresh separate limited recovery consent can", async () => {
  const f = await controllerRecoveryFixture(db, "r1-expired", { shortConsent: true }); try {
    await new Promise(r => setTimeout(r, Math.max(0, f.expiresAt - Date.now() + 30)));
    const root = f.createRecovery(); assert.equal((await root.recover({ selection: f.selection, authorizationId: f.originalAuthorizationId, commandId: "expired-is-not-recovery" }, f.session)).status, "blocked"); assert.equal(f.gets(), 0);
    const a = await f.approveRecovery(root); assert.equal((await f.createRecovery().recover(a.request, f.session)).status, "released"); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
for (const options of [{ unknownIdentity: true }, { startLoss: true }]) test(`unknown identity / lost start ACK remains blocked after restart ${JSON.stringify(options)}`, async () => {
  const f = await controllerRecoveryFixture(db, `r1-${Object.keys(options)[0].toLowerCase()}`, options); try {
    const before = await f.lifetime(); const root = f.createRecovery(); assert.equal((await root.inspectRecovery(f.selection, f.session)).status, "blocked");
    assert.equal((await root.recover({ selection: f.selection, authorizationId: "cr-approve-" + "f".repeat(28), commandId: "no-restart-post" }, f.session)).status, "blocked");
    assert.equal((await f.exposure()).held, "10000"); assert.equal((await f.lifetime()).workerId, before.workerId); assert.equal(f.gets(), 0); assert.equal(f.posts(), options.startLoss ? 0 : 1);
  } finally { await f.dispose(); }
});

// @ts-expect-error Direct Node TypeScript requires extension.
import { savedSession, savedTurn, savedPage, savedAnswer } from "../fixtures/executor-provider-reconciliation.mts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { writeFile, rename, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { WorkflowRuntimeDatabase } from "../../lib/db/workflow-runtime-store";
async function childPayload(f: Awaited<ReturnType<typeof controllerRecoveryFixture>>, request: unknown) {
  const body = JSON.parse(f.body()), s = savedSession(body.metadata.pac_execution, f.sessionId); s.agent.model = f.grant.target.modelId;
  const t = savedTurn(f.turnId, f.sessionId), initial = { id: "initial", type: "message", role: "user", status: "completed", phase: null, turn_id: f.turnId, content: [{ type: "input_text", text: body.input }] };
  const prefix = `/v1/agents/sessions/${f.sessionId}`;
  const responses = { [prefix]: s, [`${prefix}/turns/${f.turnId}`]: t, [`${prefix}/turns/${f.turnId}/items`]: savedPage([initial, savedAnswer("answer", f.turnId)]) };
  const path = join(f.scratch, "recovery-only-child.json");
  const testUrl = new URL(db.url); testUrl.username = String((await db.admin.query("select current_user as name")).rows[0].name);
  await writeFile(path, JSON.stringify({ url: testUrl.toString(), domain: f.domain, grant: f.grant, session: f.session, storageDirectory: f.settings.storageDirectory, sandboxRoot: f.settings.sandboxRoot, request, responses }), { mode: 0o600 }); return path;
}
async function runChild(path: string) {
  const result = await promisify(execFile)(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", fileURLToPath(new URL("../fixtures/controller-recovery-child.mts", import.meta.url)), path],
    { timeout: 30000, env: { PATH: "/usr/bin:/bin", NODE_ENV: "test", LC_ALL: "C" } });
  assert.equal(result.stderr, ""); return JSON.parse(result.stdout);
}
test("independent Node process reconstructs historical recovery with no JS frame or start capability", async () => {
  const f = await controllerRecoveryFixture(db, "r1-process"); try {
    const before = await f.lifetime(), a = await f.approveRecovery(), path = await childPayload(f, a.request), child = await runChild(path);
    assert.equal(child.result.status, "released", JSON.stringify(child)); assert.ok(child.gets > 0); assert.equal((await f.lifetime()).workerId, before.workerId); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
test("two independent recovery processes cannot replace worker or duplicate financial reservation", async () => {
  const f = await controllerRecoveryFixture(db, "r1-concurrent"); try {
    const before = await f.lifetime(), a = await f.approveRecovery(), path = await childPayload(f, a.request);
    const results = await Promise.all([runChild(path), runChild(path)]); assert.ok(results.some(r => r.result.status === "released"), JSON.stringify(results));
    assert.equal((await f.lifetime()).workerId, before.workerId); assert.equal((await f.lifetime()).phase, "released"); assert.equal(f.posts(), 1);
    assert.equal((await db.admin.query("select count(*)::int n from executor_attempt_exposures where workspace_id=$1", [f.workspaceId])).rows[0].n, 1);
  } finally { await f.dispose(); }
});
for (const kind of ["failure", "running", "forged", "echo"] as const) test(`GET ${kind} remains unresolved with full hold and no new POST`, async () => {
  const f = await controllerRecoveryFixture(db, `r1-${kind}`); try {
    const before = await f.lifetime(), a = await f.approveRecovery(); f.provider[kind] = true;
    assert.equal((await f.createRecovery().recover(a.request, f.session)).status, "recovery_required");
    assert.equal((await f.exposure()).held, "10000"); assert.equal((await f.lifetime()).workerId, before.workerId); assert.equal((await f.lifetime()).phase, "start_committed"); assert.equal(f.posts(), 1);
    const audit = await db.admin.query("select metadata::text from audit_events where workspace_id=$1", [f.workspaceId]); assert.ok(!JSON.stringify(audit.rows).includes(syntheticRecoveryCredential));
    assert.equal((await db.admin.query("select count(*)::int n from executor_attempt_results where workspace_id=$1", [f.workspaceId])).rows[0].n, 0);
  } finally { await f.dispose(); }
});
for (const kind of ["owner", "profile", "grant", "expired-recovery", "other-project", "other-attempt", "changed-request"] as const) test(`deny revoked/changed ${kind} before GET`, async () => {
  const f = await controllerRecoveryFixture(db, `r1-deny-${kind}`); try {
    const root = f.createRecovery(), a = await f.approveRecovery(root);
    if (kind === "owner") await db.admin.query("update auth_identities set status='disabled' where user_id=$1", [f.ownerId]);
    if (kind === "profile") f.install(null);
    if (kind === "grant") f.install({ ...f.grant, target: { ...f.grant.target, accountId: "different" } });
    if (kind === "expired-recovery") {
      const observed = await root.inspectRecovery(f.selection, f.session); assert.ok("recoveryFingerprint" in observed);
      const expired = await root.authorizeRecovery({ ...a.input, commandId: "expired-recovery", expiresAt: Date.now() - 1 }, f.session); assert.equal(expired.status, "blocked"); return;
    }
    const request = { ...a.request, ...(kind === "changed-request" ? { authorizationId: f.originalAuthorizationId } : {}), selection: { ...f.selection,
      ...(kind === "other-project" ? { projectId: "project-b" } : kind === "other-attempt" ? { attemptNumber: 2 } : {}) } };
    assert.equal((await root.recover(request, f.session)).status, "blocked"); assert.equal(f.gets(), 0); assert.equal(f.posts(), 1); assert.equal((await f.exposure()).held, "10000");
  } finally { await f.dispose(); }
});
test("recovery revocation and changed idempotent approval payload deny without GET", async () => {
  const f = await controllerRecoveryFixture(db, "r1-revoke"); try {
    const root = f.createRecovery(), a = await f.approveRecovery(root);
    assert.equal((await root.authorizeRecovery({ ...a.input, expiresAt: a.input.expiresAt + 1 }, f.session)).status, "blocked");
    assert.equal((await root.revokeRecovery({ selection: f.selection, authorizationId: "cr-approve-" + "f".repeat(28) }, f.session)).status, "blocked");
    assert.equal((await root.revokeRecovery({ selection: f.selection, authorizationId: a.authorizationId }, f.session)).status, "revoked");
    assert.equal((await root.authorizeRecovery(a.input, f.session)).status, "blocked");
    assert.equal((await root.recover(a.request, f.session)).status, "blocked"); assert.equal(f.gets(), 0); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
test("source revoked during successful GET cannot settle at the durable boundary", async () => {
  const f = await controllerRecoveryFixture(db, "r1-mid-get"); try {
    const a = await f.approveRecovery(); f.provider.onGet = async () => { f.install(null); };
    const result = await f.createRecovery().recover(a.request, f.session); assert.ok(["blocked", "recovery_required"].includes(result.status));
    assert.equal((await f.exposure()).held, "10000"); assert.equal((await f.lifetime()).phase, "start_committed"); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
test("transient cleanup failure keeps original claim; retry uses settled history without GET or new exposure", async () => {
  const f = await controllerRecoveryFixture(db, "r1-cleanup"); try {
    const a = await f.approveRecovery(), before = await f.lifetime(); let failed = false;
    const database: WorkflowRuntimeDatabase = { async connect() { const c = await f.database.connect(); return {
      async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
        if (!failed && sql.includes("worker:append") && JSON.parse(String(values?.[3])).lifetime.phase === "cleanup") { failed = true; throw Error("synthetic transient cleanup failure"); } return c.query<Row>(sql, values);
      }, release: destroy => c.release(destroy),
    }; } };
    assert.equal((await f.createRecovery(database).recover(a.request, f.session)).status, "settled_cleanup_blocked"); assert.ok(failed);
    assert.equal((await f.lifetime()).phase, "terminal"); assert.equal((await f.lifetime()).workerId, before.workerId);
    assert.equal((await f.exposure()).state, "settled"); const gets = f.gets(); assert.equal((await f.createRecovery().recover(a.request, f.session)).status, "released"); assert.equal(f.gets(), gets); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
test("physical worktree drift prevents cleanup release even after factual settlement", async () => {
  const f = await controllerRecoveryFixture(db, "r1-physical"); try {
    const a = await f.approveRecovery(), dirs = await readdir(f.settings.sandboxRoot); assert.equal(dirs.length, 1);
    await rename(join(f.settings.sandboxRoot, dirs[0], "checkout"), join(f.scratch, "moved-checkout"));
    assert.equal((await f.createRecovery().recover(a.request, f.session)).status, "settled_cleanup_blocked"); assert.notEqual((await f.lifetime()).phase, "released"); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
test("lost settlement COMMIT acknowledgement is historical truth after restart; no GET or POST retry", async () => {
  const f = await controllerRecoveryFixture(db, "r1-settle-ack", { settleLoss: true }); try {
    assert.equal((await f.exposure()).state, "settled"); const a = await f.approveRecovery(); assert.equal((await f.createRecovery().recover(a.request, f.session)).status, "released"); assert.equal(f.gets(), 0); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});

test("settled result already observed by original Controller remains eligible for historical cleanup after restart", async () => {
  const f = await controllerRecoveryFixture(db, "r1-advanced", { settleLoss: true }); try {
    const controller = await import(new URL("../../lib/roadmap/development-controller.ts", import.meta.url).href) as typeof import("../../lib/roadmap/development-controller");
    const outcome = await import(new URL("../../lib/db/executor-start-store.ts", import.meta.url).href) as typeof import("../../lib/db/executor-start-store");
    const requestPolicy = await import(new URL("../../lib/executors/openai-agents-request.ts", import.meta.url).href) as typeof import("../../lib/executors/openai-agents-request");
    const store = await import(new URL("../../lib/db/development-controller-store.ts", import.meta.url).href) as typeof import("../../lib/db/development-controller-store");
    const state = await store.createDevelopmentControllerStore({ database: f.database, tenant: f.tenant }).read(f.base.projectId, f.base.taskId); assert.ok(state);
    const intent = state.attempts[0], persisted = outcome.createPostgresExecutorStartStore({ database: f.database, tenant: f.tenant, projectId: f.base.projectId, configuration: intent.configuration,
      target: f.grant.target, financialPolicy: f.grant.financialPolicy, requestPolicy: requestPolicy.createOpenAIAgentsRequestPolicy(), authorizeStart: () => false });
    const never = async () => { throw Error("no additional operation"); };
    const original = controller.createDevelopmentController({ database: f.database, tenant: f.tenant, repository: { repository: { id: "repo-a", baseline: f.baseline }, allowedPaths: ["src/a.ts"] },
      routingSource: { read: () => f.grant.routing }, contextSource: { prepare: never }, executorPort: { mode: "durable_scoped", prepare: never, start: never,
        observe: async () => { const d = await persisted.inspectOutcome(intent.invocation); assert.equal(d.snapshot?.state, "settled"); return { status: "settled", normalizedResult: d.normalizedResult }; }, reconcile: never }, qualityPort: { run: never }, securityPort: { run: never } });
    const observed = await original.advanceController({ ...f.base, commandId: "observe-before-crash", expectedVersion: state.task.version, expectedControllerRevision: state.revision }); assert.equal(observed.status, "applied");
    assert.ok(observed.state && observed.state.runs[0].run.status !== "implementing");
    const a = await f.approveRecovery(); assert.equal((await f.createRecovery().recover(a.request, f.session)).status, "released"); assert.equal(f.gets(), 0); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
test("expired fresh recovery consent blocks retrieval until a separately approved replacement", async () => {
  const f = await controllerRecoveryFixture(db, "r1-expire-new"); try {
    const root = f.createRecovery(), a = await f.approveRecovery(root), expiresAt = Date.now() + 2500;
    const b = await root.authorizeRecovery({ ...a.input, commandId: "short-recovery", expiresAt }, f.session); assert.equal(b.status, "authorized"); assert.ok("authorizationId" in b);
    await new Promise(r => setTimeout(r, Math.max(0, expiresAt - Date.now() + 30)));
    assert.equal((await root.recover({ ...a.request, authorizationId: b.authorizationId }, f.session)).status, "blocked"); assert.equal(f.gets(), 0); assert.equal((await f.exposure()).held, "10000");
    assert.equal((await root.recover(a.request, f.session)).status, "released"); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
test("lost recovery-admission ACK is replayable after restart without repeated provider start", async () => {
  const f = await controllerRecoveryFixture(db, "r1-admit-ack"); try {
    const a = await f.approveRecovery(); let lost = false, injected = false;
    const database: WorkflowRuntimeDatabase = { async connect() { const c = await f.database.connect(); return {
      async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
        const d = await c.query<Row>(sql, values); if (!injected && values?.includes("development.recovery_admitted")) lost = true;
        if (lost && sql.replace(/\/\*[\s\S]*?\*\//gu, "").trim().toLowerCase() === "commit") { lost = false; injected = true; throw Error("synthetic lost recovery acknowledgement"); } return d;
      }, release: destroy => c.release(destroy),
    }; } };
    assert.equal((await f.createRecovery(database).recover(a.request, f.session)).status, "blocked"); assert.ok(injected); assert.equal(f.gets(), 0);
    assert.equal((await f.createRecovery().recover(a.request, f.session)).status, "released"); assert.equal(f.posts(), 1);
  } finally { await f.dispose(); }
});
