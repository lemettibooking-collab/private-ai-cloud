import assert from "node:assert/strict";
import { test } from "node:test";
import type { WorkflowRuntimeDatabase } from "../../lib/db/workflow-runtime-store";
// @ts-expect-error Direct Node TypeScript requires extension.
import { controllerPreparationFixture } from "../fixtures/controller-preparation.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { fakeEvents } from "../fixtures/executor-provider-identity.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { savedSession, savedTurn, savedPage, savedAnswer } from "../fixtures/executor-provider-reconciliation.mts";
const live = await import(new URL("./helpers/live-pg.ts", import.meta.url).href) as typeof import("./helpers/live-pg");
const core = await import(new URL("../../lib/composition/controller-executor.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-executor");
const hash = await import(new URL("../../lib/roadmap/roadmap-contract.ts", import.meta.url).href) as typeof import("../../lib/roadmap/roadmap-contract");
const db = await live.useLiveDatabase("controller_exec_e2e");
async function setup(label: string, options: { unknown?: boolean; revokeAtCredential?: boolean; loss?: boolean; reconcile?: boolean; echo?: boolean; timeout?: boolean } = {}) {
  const f = await controllerPreparationFixture(db, label.toLowerCase()); let calls = 0, credentials = 0, lost = false, transmittedBody = "", gets = 0;
  const database: WorkflowRuntimeDatabase = options.loss ? { async connect() { const c = await f.database.connect(); return {
    async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) { const r = await c.query<Row>(sql, values);
      if (options.loss && sql.includes("executor:start */")) lost = true;
      if (sql.replace(/\/\*[\s\S]*?\*\//gu, "").trim().toLowerCase() === "commit" && lost) { lost = false; throw Error("synthetic lost acknowledgement"); } return r; }, release: destroy => c.release(destroy) }; } } : f.database;
  const io = { timeoutMs: options.timeout ? 20 : 5000, credential() { credentials++; if (options.revokeAtCredential) f.install(null); return "synthetic-only-never-live-credential"; },
    async post(_url: string, init: { body: string }) {
      calls++; transmittedBody = init.body; if (options.timeout) return new Promise<Response>(() => {}); if (options.unknown) throw Error("synthetic timeout");
      const events = fakeEvents(`ce-${f.workspaceId}`);
      Object.assign(events[0].session!, { metadata: JSON.parse(init.body).metadata });
      events[0].session!.agent.model = f.grant.target.modelId;
      const item = events[1].item!;
      item.content[0].text = JSON.stringify({ changes: [{ path: "src/a.ts", operation: "modify", content: "export const factualContext = 8;\n" }], report: options.echo ? "synthetic-only-never-live-credential" : "Synthetic bounded implementation proposal." });
      if (options.echo) item.content[0].text = item.content[0].text.replaceAll("synthetic-only-never-live-credential", [..."synthetic-only-never-live-credential"].map(c => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`).join(""));
      return new Response(events.map(e => `data: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
    } };
  const retrieval = options.reconcile ? { async get(url: string, init: { method: string; headers: Readonly<Record<string, string>> }) {
    gets++; assert.equal(init.method, "GET"); assert.equal(init.headers.Authorization, "Bearer synthetic-only-never-live-credential");
    const body = JSON.parse(transmittedBody), session = savedSession(body.metadata.pac_execution, `session_${f.workspaceId}`); session.agent.model = f.grant.target.modelId;
    const turn = savedTurn(`turn_${f.workspaceId}`, session.id), answer = savedAnswer("answer_saved", turn.id), path = new URL(url).pathname;
    const initial = { id: "input_saved", type: "message", role: "user", status: "completed", phase: null, turn_id: turn.id, content: [{ type: "input_text", text: body.input }] };
    return Response.json(path.endsWith("/items") ? savedPage([initial, answer]) : path.endsWith("/turns") ? savedPage([turn])
      : path.endsWith(`/${turn.id}`) ? turn : path.endsWith(`/${session.id}`) ? session : savedPage([session]));
  } } : {};
  Object.assign(io, retrieval);
  const runtime = core.createControllerExecutorRuntime({ ...f.settings, database }, io);
  const request = await f.toIntent(runtime), receipt = await runtime.prepareExecution(request, f.session); assert.equal(receipt.status, "pre_transmission_locked");
  assert.ok("requestFingerprint" in receipt);
  const approval = { commandId: "explicit-owner-consent", receiptFingerprint: hash.roadmapFingerprint(receipt), requestFingerprint: receipt.requestFingerprint,
    maximumExposureUsdMicros: f.grant.financialPolicy.maximumExposureUsdMicros, transmission: true, egress: true, expiresAt: Date.now() + 50000 };
  const authorize = async () => { const a = await runtime.authorizeTransmission(approval, f.session); assert.equal(a.status, "authorized"); assert.ok("authorizationId" in a); return a.authorizationId; };
  async function tick(authorizationId: string, commandId = "actual-controller-start") {
    const s = await runtime.inspect(f.base, f.session); assert.ok("state" in s && s.state);
    return runtime.advanceExecution({ authorizationId, command: { ...f.base, commandId, expectedVersion: s.state.taskVersion, expectedControllerRevision: s.state.controllerRevision } }, f.session);
  }
  const exposure = async () => (await db.admin.query("select e.state,b.held_exposure_usd_micros::text from executor_attempt_exposures e join executor_exposure_budgets b using(workspace_id) where e.workspace_id=$1", [f.workspaceId])).rows;
  return { ...f, runtime, request, receipt, approval, authorize, tick, exposure, io, calls: () => calls, credentials: () => credentials, gets: () => gets };
}
test("original Controller → durable finance/start → production SSE parser/identity → settled result → terminal/cleanup", async () => {
  const f = await setup("ce-success"); try {
    const id = await f.authorize(); const started = await f.tick(id); assert.ok("action" in started); assert.equal(started.action, "start_executor");
    assert.equal(f.calls(), 1); assert.equal(f.credentials(), 1); assert.equal((await f.exposure())[0]?.state, "settled");
    const observed = await f.tick(id, "observe-actual-outcome"); assert.ok("action" in observed); assert.equal(observed.action, "await_executor_outcome");
    const clean = await f.runtime.cleanup({}, f.session); assert.ok("phase" in clean); assert.equal(clean.phase, "released");
    await f.tick(id, "duplicate-after-cleanup"); assert.equal(f.calls(), 1);
    const evidence = await db.admin.query("select metadata::text from audit_events where workspace_id=$1", [f.workspaceId]);
    assert.ok(!JSON.stringify(evidence.rows).includes("synthetic-only-never-live-credential"));
  } finally { await f.dispose(); }
});
for (const kind of ["missing", "revoked", "wrong-fingerprint", "wrong-exposure", "unauthenticated"] as const) test(`Owner consent ${kind} prevents transmission`, async () => {
  const f = await setup(`ce-${kind}`); try {
    let id = "missing";
    if (kind === "revoked") { id = await f.authorize(); assert.equal((await f.runtime.revokeTransmission({ authorizationId: id }, f.session)).status, "revoked"); }
    else if (kind !== "missing") {
      const a = await f.runtime.authorizeTransmission({ ...f.approval, ...(kind === "wrong-fingerprint" ? { requestFingerprint: "f".repeat(64) } : kind === "wrong-exposure" ? { maximumExposureUsdMicros: 20000 } : {}) }, kind === "unauthenticated" ? {} : f.session);
      assert.equal(a.status, "blocked");
    }
    await f.tick(id); assert.equal(f.calls(), 0); assert.equal(f.credentials(), 0); assert.equal((await f.exposure()).length, 0);
  } finally { await f.dispose(); }
});
for (const options of [{ unknown: true }, { timeout: true }, { revokeAtCredential: true }, { loss: true }]) test(`ambiguous/revoked/lost start retains hold: ${JSON.stringify(options)}`, async () => {
  const f = await setup(`ce-hold-${Object.keys(options)[0]}`, options); try {
    const id = await f.authorize(); await f.tick(id);
    assert.equal(f.calls(), (options.unknown || options.timeout) ? 1 : 0);
    const exposures = await f.exposure(); assert.equal(exposures.length, 1); assert.notEqual(exposures[0].state, "settled"); assert.equal(exposures[0].held_exposure_usd_micros, "10000");
    if (!options.revokeAtCredential) { await f.tick(id, "retry-after-unknown"); assert.equal(f.calls(), (options.unknown || options.timeout) ? 1 : 0); }
    assert.equal((await f.runtime.cleanup({}, f.session)).status, "blocked");
    const restarted = core.createControllerExecutorRuntime(f.settings, f.io);
    assert.equal((await restarted.advanceExecution({ authorizationId: id, command: {} }, f.session)).status, "blocked");
    assert.equal(f.calls(), (options.unknown || options.timeout) ? 1 : 0);
  } finally { await f.dispose(); }
});
test("two concurrent Controller ticks and a restarted worker cannot duplicate a transmission", async () => {
  const f = await setup("ce-race"); try {
    const id = await f.authorize(); await Promise.all([f.tick(id, "race-one"), f.tick(id, "race-two")]);
    assert.equal(f.calls(), 1);
    const restarted = core.createControllerExecutorRuntime(f.settings, f.io);
    assert.equal((await restarted.prepareExecution({ ...f.request, commandId: "other-worker" }, f.session)).status, "blocked");
    assert.equal(f.calls(), 1);
  } finally { await f.dispose(); }
});
test("missing/revoked protected profile prevents activation before any finance or credential access", async () => {
  const f = await setup("ce-profile"); try {
    const id = await f.authorize(); f.install(null);
    assert.equal((await f.runtime.advanceExecution({ authorizationId: id, command: {} }, f.session)).status, "blocked");
    assert.equal(f.calls(), 0); assert.equal(f.credentials(), 0); assert.equal((await f.exposure()).length, 0);
  } finally { await f.dispose(); }
});

test("unknown POST outcome is recovered by authenticated GET-only factual reconciliation without another start", async () => {
  const f = await setup("ce-reconcile", { unknown: true, reconcile: true }); try {
    const id = await f.authorize(); await f.tick(id); assert.equal((await f.exposure())[0].state, "reconciliation_required");
    await f.tick(id, "read-only-reconcile"); assert.ok(f.gets() > 0); assert.equal((await f.exposure())[0].state, "settled");
    await f.tick(id, "observe-reconciled"); const cleanup = await f.runtime.cleanup({}, f.session); assert.ok("phase" in cleanup); assert.equal(cleanup.phase, "released");
    assert.equal(f.calls(), 1);
  } finally { await f.dispose(); }
});
for (const kind of ["expired", "budget-conflict", "audit-deleted"] as const) test(`deny exact ${kind} boundary`, async () => {
  const f = await setup(`ce-${kind}`); try {
    if (kind === "expired") { assert.equal((await f.runtime.authorizeTransmission({ ...f.approval, expiresAt: Date.now() - 1 }, f.session)).status, "blocked"); return; }
    const id = await f.authorize();
    if (kind === "audit-deleted") await db.admin.query("delete from audit_events where workspace_id=$1 and event_type='development.transmission_authorized'", [f.workspaceId]);
    else await db.admin.query("insert into executor_exposure_budgets(workspace_id,maximum_exposure_usd_micros,total_exposure_usd_micros,reservation_ttl_ms,held_exposure_usd_micros) values($1,20000,1000000,60000,0)", [f.workspaceId]);
    await f.tick(id); assert.equal(f.calls(), 0); assert.equal(f.credentials(), 0);
  } finally { await f.dispose(); }
});

test("escaped credential in nested SSE proposal cannot settle or appear in audit/results", async () => {
  const f = await setup("ce-echo", { echo: true }); try {
    const id = await f.authorize(); await f.tick(id); assert.equal(f.calls(), 1); assert.equal((await f.exposure())[0].state, "reconciliation_required");
    assert.equal((await db.admin.query("select count(*)::int n from executor_attempt_results where workspace_id=$1", [f.workspaceId])).rows[0].n, 0);
    const rows = await db.admin.query("select metadata::text from audit_events where workspace_id=$1", [f.workspaceId]);
    assert.ok(!JSON.stringify(rows.rows).includes("synthetic-only-never-live-credential"));
  } finally { await f.dispose(); }
});
