import assert from "node:assert/strict";
import type { LiveDatabase } from "../pg/helpers/live-pg";
import type { WorkflowRuntimeDatabase } from "../../lib/db/workflow-runtime-store";
// @ts-expect-error Direct Node TypeScript requires extension.
import { controllerPreparationFixture } from "./controller-preparation.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { fakeEvents } from "./executor-provider-identity.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { savedSession, savedTurn, savedPage, savedAnswer } from "./executor-provider-reconciliation.mts";
const financial = await import(new URL("../../lib/composition/controller-financial-risk-consent.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-financial-risk-consent");
const liveCore = await import(new URL("../../lib/composition/controller-executor.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-executor");
const recovery = await import(new URL("../../lib/composition/controller-executor-recovery.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-executor-recovery");
const hash = await import(new URL("../../lib/roadmap/roadmap-contract.ts", import.meta.url).href) as typeof import("../../lib/roadmap/roadmap-contract");
export const syntheticRecoveryCredential = "synthetic-only-recovery-credential";
/** Production Controller + start/identity pipeline, followed by GET-only recovery. */
export async function controllerRecoveryFixture(db: LiveDatabase, label: string, options: { unknownIdentity?: boolean; startLoss?: boolean; settleLoss?: boolean; shortConsent?: boolean } = {}) {
  const f = await controllerPreparationFixture(db, label);
  let posts = 0, gets = 0, body = "", lost = false, injected = false;
  const database: WorkflowRuntimeDatabase = { async connect() { const c = await f.database.connect(); return {
    async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
      const result = await c.query<Row>(sql, values);
      if (!injected && ((options.startLoss && sql.includes("executor:start */")) || (options.settleLoss && sql.includes("executor:outcome-insert")))) lost = true;
      if (lost && sql.replace(/\/\*[\s\S]*?\*\//gu, "").trim().toLowerCase() === "commit") { lost = false; injected = true; throw Error("synthetic lost COMMIT acknowledgement"); }
      return result;
    }, release: destroy => c.release(destroy),
  }; } };
  const runtime = liveCore.createControllerExecutorRuntime({ ...f.settings, database }, { timeoutMs: 5000, credential: () => syntheticRecoveryCredential,
    async post(_url, init) { posts++; body = init.body; if (options.unknownIdentity) throw Error("synthetic unknown identity");
      const events = fakeEvents(`recovery-${f.workspaceId}`); events[0].session!.agent.model = f.grant.target.modelId;
      Object.assign(events[0].session!, { metadata: JSON.parse(body).metadata });
      const emitted = options.settleLoss ? events : events.slice(0, 2); // Factual IDs; no terminal if not testing settlement ACK loss.
      return new Response(emitted.map(e => `data: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
    } });
  const request = await f.toIntent(runtime), receipt = await runtime.prepareExecution(request, f.session); assert.equal(receipt.status, "pre_transmission_locked"); assert.ok("requestFingerprint" in receipt);
  const expiresAt = Date.now() + (options.shortConsent ? 10000 : 50000);
  const approved = await runtime.authorizeTransmission({ commandId: "original-transmission", receiptFingerprint: hash.roadmapFingerprint(receipt), requestFingerprint: receipt.requestFingerprint,
    maximumExposureUsdMicros: 10000, transmission: true, egress: true, expiresAt }, f.session); assert.equal(approved.status, "authorized"); assert.ok("authorizationId" in approved);
  // Explicit synthetic Owner decision for the NEW original-start contract; GET-only recovery is unchanged.
  const risk = await runtime.approveFinancialRisk({ commandId:"original-financial-risk",requestFingerprint:receipt.requestFingerprint,expiresAt,acknowledgements:financial.financialRiskAcknowledgements },f.session);
  assert.equal(risk.status,"approved");assert.ok("consentId" in risk);
  const state = await runtime.inspect(f.base, f.session); assert.ok("state" in state && state.state);
  await runtime.advanceExecution({ authorizationId: approved.authorizationId, financialConsentId:risk.consentId, command: { ...f.base, commandId: "original-start", expectedVersion: state.state.taskVersion, expectedControllerRevision: state.state.controllerRevision } }, f.session);
  if (!options.unknownIdentity && !options.startLoss) {
    const known = await db.admin.query("select session_id,turn_id from executor_provider_executions where workspace_id=$1", [f.workspaceId]);
    assert.equal(known.rowCount, 1, "fixture must start before its consent expires");
    assert.ok(known.rows[0].session_id && known.rows[0].turn_id, "fixture must persist both factual identities before recovery");
  }
  const selection = { ...f.base, developmentRunId: request.developmentRunId, attemptNumber: 1 };
  const sessionId = `session_recovery-${f.workspaceId}`, turnId = `turn_recovery-${f.workspaceId}`;
  const provider = { failure: false, running: false, forged: false, echo: false, onGet: null as null | (() => Promise<void>) };
  const get: import("../../lib/executors/openai-agents-retrieval").ExecutorRetrievalGet = async (url, init) => {
    gets++; assert.equal(init.method, "GET"); assert.equal(init.headers.Authorization, `Bearer ${syntheticRecoveryCredential}`); assert.ok(!("body" in init));
    await provider.onGet?.(); if (provider.failure) throw Error("synthetic upstream failure");
    const data = JSON.parse(body), session = savedSession(data.metadata.pac_execution, sessionId); session.agent.model = f.grant.target.modelId;
    const turn = savedTurn(turnId, sessionId, provider.running ? "in_progress" : "completed"), answer = savedAnswer("answer_saved", turnId);
    if (provider.forged) session.metadata.pac_execution = "f".repeat(64);
    if (provider.echo) answer.content[0].text = JSON.stringify({ changes: [], report: syntheticRecoveryCredential }).replaceAll(syntheticRecoveryCredential, [...syntheticRecoveryCredential].map(c => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`).join(""));
    const initial = { id: "initial_saved", type: "message", role: "user", status: "completed", phase: null, turn_id: turnId, content: [{ type: "input_text", text: data.input }] };
    const path = new URL(url).pathname;
    return Response.json(path.endsWith("/items") ? savedPage([initial, answer]) : path.endsWith("/turns") ? savedPage([turn]) : path.endsWith(`/${turnId}`) ? turn : session);
  };
  const createRecovery = (dbOverride: WorkflowRuntimeDatabase = f.database) => recovery.createControllerExecutorRecovery({ ...f.settings, database: dbOverride }, { get, credential: () => syntheticRecoveryCredential });
  const approveRecovery = async (root = createRecovery(), commandId = "explicit-recovery") => {
    const observed = await root.inspectRecovery(selection, f.session); assert.equal(observed.status, "observed"); assert.ok("recoveryFingerprint" in observed);
    const input = { selection, commandId, purpose: observed.purpose, recoveryFingerprint: observed.recoveryFingerprint, expiresAt: Date.now() + 50000 };
    const a = await root.authorizeRecovery(input, f.session); assert.equal(a.status, "authorized"); assert.ok("authorizationId" in a);
    return { input, authorizationId: a.authorizationId, request: { selection, authorizationId: a.authorizationId, commandId: "recover-historical" } };
  };
  const exposure = async () => (await db.admin.query("select e.state,b.held_exposure_usd_micros::text held from executor_attempt_exposures e join executor_exposure_budgets b using(workspace_id) where e.workspace_id=$1", [f.workspaceId])).rows[0];
  const lifetime = async () => (await db.admin.query("select metadata->'lifetime' as l from audit_events where workspace_id=$1 and event_type='development.worker_lifetime.v1' order by (metadata->>'revision')::int desc limit 1", [f.workspaceId])).rows[0].l;
  return { ...f, selection, receipt, originalAuthorizationId: approved.authorizationId, expiresAt, createRecovery, approveRecovery, provider, get, exposure, lifetime,
    posts: () => posts, gets: () => gets, body: () => body, sessionId, turnId };
}
