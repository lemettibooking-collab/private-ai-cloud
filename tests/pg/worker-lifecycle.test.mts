import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "node:child_process";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
// @ts-expect-error Direct Node TypeScript requires extension.
import { workerLifecycleFixture } from "../fixtures/worker-lifecycle.mts";
const live = await import(new URL("./helpers/live-pg.ts", import.meta.url).href) as typeof import("./helpers/live-pg");
const durable = await import(process.env.PAC_LIFECYCLE_EXECUTOR_MODULE ? pathToFileURL(process.env.PAC_LIFECYCLE_EXECUTOR_MODULE).href : new URL("../../lib/db/executor-start-store.ts", import.meta.url).href) as typeof import("../../lib/db/executor-start-store");
const requestPolicy = await import(new URL("../../lib/executors/openai-agents-request.ts", import.meta.url).href) as typeof import("../../lib/executors/openai-agents-request");
const adapter = await import(new URL("../../lib/contracts/executor-adapter.ts", import.meta.url).href) as typeof import("../../lib/contracts/executor-adapter");
const capture = await import(new URL("../../lib/executors/executor-outcome.ts", import.meta.url).href) as typeof import("../../lib/executors/executor-outcome");
const storageCore = await import(new URL("../../lib/sandbox/single-worker-worktree-storage.ts", import.meta.url).href) as typeof import("../../lib/sandbox/single-worker-worktree-storage");
const db = await live.useLiveDatabase("worker_lifecycle");
type Fixture = Awaited<ReturnType<typeof workerLifecycleFixture>>;
const command = (lifetimeId: string, commandId: string) => ({ projectId: "project-a", lifetimeId, commandId });
function executor(x: Fixture, fence?: object, database = x.database, intent = x.intent) {
  const policy = intent.executionPolicy as import("../../lib/db/executor-controller-binding").ExecutorControllerExecutionPolicy;
  return durable.createPostgresExecutorStartStore({ database, tenant: x.tenant, projectId: "project-a", configuration: intent.configuration, target: policy.target,
    financialPolicy: policy.financialPolicy, requestPolicy: requestPolicy.createOpenAIAgentsRequestPolicy(), authorizeStart: () => true,
    controllerBinding: { projectTaskId: x.task.taskId, intentFingerprint: intent.intentFingerprint }, ...(fence ? { workerStartFence: fence } : {}) });
}
async function reserve(x: Fixture) {
  const s = executor(x), p = x.intent.executionPolicy as { financialPolicy: { maximumExposureUsdMicros: number } };
  assert.equal((await s.reserve(x.intent.invocation, { maximumExposureUsdMicros: p.financialPolicy.maximumExposureUsdMicros })).status, "reserved");
  const d = await s.bindRequest(x.intent.invocation, x.intent.context); assert.equal(d.status, "prepared"); assert.ok(d.snapshot?.requestFingerprint);
  return { store: s, requestFingerprint: d.snapshot.requestFingerprint };
}
async function settle(x: Fixture, requestFingerprint: string) {
  const a = adapter.createExecutorAdapterContract(x.intent.configuration).adapter; assert.ok(a);
  const invocation = a.validateInvocation(x.intent.invocation).normalizedInvocation; assert.ok(invocation);
  const result = a.evaluateResult(invocation, { schemaVersion: 1, identity: invocation.identity, invocationId: invocation.invocationId, status: "failed", failureCode: "provider_failure", changes: [], report: null }).normalizedResult; assert.ok(result);
  const producer = capture.createExecutorOutcomeCapture(x.intent.configuration, { capture: () => ({ terminality: "definitive_terminal", normalizedResult: result, usage: null, providerConsumedCents: 0 }) });
  const receipt = await producer.capture(x.intent.invocation, requestFingerprint);
  assert.equal((await executor(x).recordDefinitiveOutcomeAndSettle(x.intent.invocation, requestFingerprint, receipt)).status, "settled");
}
test("lifetime prevents activeWorkers=2 after actual storage lock release; terminal cleanup admits a different run", async () => {
  const x = await workerLifecycleFixture(db, "life-overlap");
  try {
    const first = await x.facade(), second = await x.facade(), claim = await first.claim(x.request("claim-a"), x.session); assert.equal(claim.status, "applied"); assert.ok(claim.lifetimeId);
    const id = claim.lifetimeId;
    assert.equal((await first.claim(x.request("claim-a"), x.session)).status, "idempotent");
    assert.equal((await first.prepare(command(id, "claim-a"), x.session)).status, "blocked"); // Changed operation, same key conflicts.
    assert.equal((await first.prepare(command(id, "prepare-a"), x.session)).phase, "prepared");
    assert.equal((await first.prepare(command(id, "prepare-a"), x.session)).status, "idempotent");
    assert.equal((await second.prepare(command(id, "prepare-a"), x.session)).status, "blocked");
    let activeWorkers = 1;
    x.install(x.secondProfile);
    const other = { ...x.request("claim-b"), developmentRunId: x.secondProfile.developmentRunId };
    const d = await second.claim(other, x.session); if (d.status === "applied") activeWorkers++;
    assert.equal(d.status, "blocked"); assert.equal(activeWorkers, 1);
    x.install(x.profile);
    assert.equal((await first.observeTerminal(command(id, "claim-a"), x.session)).status, "blocked");
    assert.equal((await first.observeTerminal(command(id, "terminal-a"), x.session)).phase, "terminal"); activeWorkers--;
    const rawStorage = await storageCore.createLocalSingleWorkerWorktreeStorage({ directory: x.settings.storageDirectory, platformRoot: x.settings.sandboxRoot, async readContext() { throw Error("unused"); } });
    let release!: () => void, entered!: () => void;
    const ready = new Promise<void>(r => { entered = r; }), hold = new Promise<void>(r => { release = r; });
    const ownership = rawStorage.withExclusive(x.settings.sandboxRoot, async () => { entered(); await hold; }); await ready;
    assert.equal((await first.cleanup(command(id, "cleanup-a"), x.session)).status, "blocked");
    x.install(x.secondProfile); assert.equal((await second.claim(other, x.session)).status, "blocked");
    release(); await ownership;
    assert.equal((await first.cleanup(command(id, "cleanup-a"), x.session)).phase, "released");
    assert.equal((await first.cleanup(command(id, "claim-a"), x.session)).status, "blocked");
    const next = await second.claim(other, x.session); assert.equal(next.status, "applied");
    assert.equal(activeWorkers, 0); console.log("lifetime counterexample prevented: activeWorkers never exceeded 1");
  } finally { await x.dispose(); }
});
test("two separate Node processes race one durable claim; crash before preparation has no PID/lease takeover", async () => {
  const x = await workerLifecycleFixture(db, "life-process");
  try {
    const descriptor = join(x.scratch, "fixture.json");
    await writeFile(descriptor, JSON.stringify({ url: db.url, domain: x.domain, profile: x.profile, session: x.session, storageDirectory: x.settings.storageDirectory, sandboxRoot: x.settings.sandboxRoot }), { mode: 0o600 });
    const children = ["process-a", "process-b"].map(key => {
      const child = spawn(process.execPath, [fileURLToPath(new URL("../fixtures/worker-lifecycle-child.mts", import.meta.url)), descriptor, key], { stdio: ["ignore", "pipe", "pipe", "ipc"] });
      let output = ""; child.stdout!.on("data", bytes => { output += bytes; }); child.stderr!.on("data", () => {});
      const ready = new Promise<void>((resolve, reject) => { child.once("message", () => resolve()); child.once("error", reject); child.once("exit", code => { if (code !== 0) reject(Error("child failed")); }); });
      const done = new Promise<{ status: string; lifetimeId: string }>((resolve, reject) => { child.once("error", reject); child.once("exit", code => code === 0 ? resolve(JSON.parse(output)) : reject(Error("child failed"))); });
      return { child, ready, done };
    });
    await Promise.all(children.map(c => c.ready)); children.forEach(c => c.child.send("go"));
    const results = await Promise.all(children.map(c => c.done)); assert.equal(results.filter(r => r.status === "applied").length, 1); assert.equal(results.filter(r => r.status === "blocked").length, 1);
    const lifetimeId = results.find(r => r.status === "applied")!.lifetimeId, restart = await x.facade();
    assert.equal((await restart.claim(x.request("restart-claim"), x.session)).status, "blocked");
    assert.equal((await restart.prepare(command(lifetimeId, "restart-prepare"), x.session)).status, "blocked");
    assert.equal(await restart.createExecutorFence(command(lifetimeId, "restart-fence"), x.session), null);
    assert.equal((await restart.observeTerminal(command(lifetimeId, "prove-no-start"), x.session)).phase, "terminal");
    assert.equal((await restart.cleanup(command(lifetimeId, "empty-cleanup"), x.session)).phase, "released");
    x.install(x.secondProfile);
    assert.equal((await restart.claim({ ...x.request("next-run"), developmentRunId: x.secondProfile.developmentRunId }, x.session)).status, "applied");
  } finally { await x.dispose(); }
});
test("crash after start intent, unknown outcome, old authority and revoked profile remain blocked", async () => {
  const x = await workerLifecycleFixture(db, "life-intent");
  try {
    const f = await x.facade(), claim = await f.claim(x.request("claim"), x.session); assert.ok(claim.lifetimeId); const id = claim.lifetimeId;
    assert.equal((await f.prepare(command(id, "prepare"), x.session)).phase, "prepared");
    x.install({ ...x.profile, authorityGeneration: 2 }); assert.equal((await f.armStart(command(id, "bad-arm"), x.session)).status, "blocked");
    x.install(x.profile); assert.equal((await f.armStart(command(id, "arm"), x.session)).phase, "start_intent");
    const token = await f.createExecutorFence(command(id, "fence"), x.session); assert.ok(token);
    const reserved = await reserve(x);
    assert.equal((await executor(x).commitProviderStart(x.intent.invocation, reserved.requestFingerprint)).status, "recovery_required"); // Raw/legacy bypass denied.
    assert.equal((await executor(x, { ...token }).commitProviderStart(x.intent.invocation, reserved.requestFingerprint)).status, "recovery_required");
    await db.admin.query("update auth_identities set status='disabled' where user_id=$1", [x.ownerId]);
    assert.equal((await executor(x, token).commitProviderStart(x.intent.invocation, reserved.requestFingerprint)).status, "recovery_required");
    await db.admin.query("update auth_identities set status='active' where user_id=$1", [x.ownerId]);
    x.install(null); assert.equal((await executor(x, token).commitProviderStart(x.intent.invocation, reserved.requestFingerprint)).status, "recovery_required");
    x.install(x.profile);
    const restarted = await x.facade(); assert.equal(await restarted.createExecutorFence(command(id, "resurrect"), x.session), null);
    assert.equal((await restarted.observeTerminal(command(id, "unknown"), x.session)).status, "blocked");
    assert.equal((await reserved.store.cancel(x.intent.invocation)).status, "cancelled");
    // Start intent cannot infer termination even from a pre-start cancellation/elapsed lease.
    assert.equal((await restarted.observeTerminal(command(id, "still-unknown"), x.session)).status, "blocked");
    assert.equal((await x.authority.revokeCurrentAuthority()).status, "revoked");
    assert.equal((await f.armStart(command(id, "old-authority"), x.session)).status, "blocked");
    x.install(x.secondProfile); assert.equal((await restarted.claim({ ...x.request("other"), developmentRunId: x.secondProfile.developmentRunId }, x.session)).status, "blocked");
  } finally { await x.dispose(); }
});
test("actual durable provider-start fence wins once; lost acknowledgement holds lifetime until accepted terminal and cleanup", async () => {
  const x = await workerLifecycleFixture(db, "life-start");
  try {
    const f = await x.facade(), claim = await f.claim(x.request("claim"), x.session); assert.ok(claim.lifetimeId); const id = claim.lifetimeId;
    assert.equal((await f.prepare(command(id, "prepare"), x.session)).phase, "prepared");
    assert.equal((await f.armStart(command(id, "arm"), x.session)).phase, "start_intent");
    const token = await f.createExecutorFence(command(id, "fence"), x.session); assert.ok(token);
    const p = await reserve(x); let starting = false;
    const lossy: typeof x.database = { ...x.database, async connect() { const client = await x.database.connect(); return { async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
      if (sql.includes("executor:start */")) starting = true;
      const result = await client.query<Row>(sql, values);
      if (starting && sql.includes("executor-transaction:commit")) throw Error("synthetic lost acknowledgement");
      return result;
    }, release: (destroy?: boolean) => client.release(destroy) }; } };
    const lost = await executor(x, token, lossy).commitProviderStart(x.intent.invocation, p.requestFingerprint);
    assert.equal(lost.status, "recovery_required"); assert.equal(lost.startCapability, null);
    assert.equal((await executor(x, token).commitProviderStart(x.intent.invocation, p.requestFingerprint)).status, "recovery_required");
    assert.equal((await f.observeTerminal(command(id, "unknown"), x.session)).status, "blocked");
    x.install(x.secondProfile); const other = await x.facade(); assert.equal((await other.claim({ ...x.request("other"), developmentRunId: x.secondProfile.developmentRunId }, x.session)).status, "blocked");
    await settle(x, p.requestFingerprint); // Trusted deterministic TEST producer; no transport or model.
    assert.equal((await other.observeTerminal(command(id, "settled"), x.session)).phase, "terminal");
    assert.equal((await other.cleanup(command(id, "cleanup"), x.session)).phase, "released");
    assert.equal((await other.claim({ ...x.request("after-cleanup"), developmentRunId: x.secondProfile.developmentRunId }, x.session)).status, "applied");
    const count = await db.admin.query("select count(*)::int as count from executor_attempt_events where workspace_id=$1 and operation='start'", [x.workspaceId]);
    assert.equal(count.rows[0].count, 1); assert.equal(x.ports.stats.transmissions, 0);
  } finally { await x.dispose(); }
});
test("deleting active audit suffix cannot downgrade enrolled project to previously released worker", async () => {
  const x = await workerLifecycleFixture(db, "life-history");
  try {
    const first = await x.facade(), a = await first.claim(x.request("first"), x.session); assert.ok(a.lifetimeId);
    assert.equal((await first.observeTerminal(command(a.lifetimeId, "stop"), x.session)).phase, "terminal");
    assert.equal((await first.cleanup(command(a.lifetimeId, "cleanup"), x.session)).phase, "released");
    x.install(x.secondProfile); const second = await x.facade();
    const request = { ...x.request("second"), developmentRunId: x.secondProfile.developmentRunId };
    const b = await second.claim(request, x.session); assert.equal(b.status, "applied"); assert.ok(b.lifetimeId);
    await db.admin.query("delete from audit_events where workspace_id=$1 and event_type='development.worker_lifetime.v1' and metadata->'lifetime'->>'lifetimeId'=$2", [x.workspaceId, b.lifetimeId]);
    const restart = await x.facade(); assert.equal((await restart.claim({ ...request, commandId: "must-not-overlap" }, x.session)).status, "blocked");
    await assert.rejects(() => db.admin.query("delete from roadmap_owner_commands where workspace_id=$1 and result->>'kind'='worker_lifetime_checkpoint'", [x.workspaceId]));
  } finally { await x.dispose(); }
});
