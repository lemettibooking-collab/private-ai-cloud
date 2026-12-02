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
const financial = await import(new URL("../../lib/composition/controller-financial-risk-consent.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-financial-risk-consent");
const db = await live.useLiveDatabase("controller_exec_e2e");
async function setup(label: string, options: { unknown?: boolean; revokeAtCredential?: boolean; loss?: boolean; reconcile?: boolean; echo?: boolean; timeout?: boolean; registryRace?:boolean; riskStartFail?:boolean; riskAckLoss?: "approval" | "start" | "post" } = {}) {
  const f = await controllerPreparationFixture(db, label.toLowerCase()); let calls = 0, credentials = 0, lost = false, transmittedBody = "", gets = 0;
  let riskLossArmed=false,riskLossDone=false,registryChanged=false;
  const database: WorkflowRuntimeDatabase = options.loss || options.riskAckLoss || options.riskStartFail ? { async connect() { const c = await f.database.connect(); return {
    async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) { if(options.riskStartFail && sql.includes("executor:start */"))throw Object.assign(Error("synthetic start rollback"),{code:"40001"}); const r = await c.query<Row>(sql, values);
      if (options.loss && sql.includes("executor:start */")) lost = true;
      if (!riskLossDone && (options.riskAckLoss === "approval" && sql.includes("development_financial_residual_risk") || options.riskAckLoss === "start" && sql.includes("executor:start */") || options.riskAckLoss === "post" && typeof values?.[1] === "string" && values[1].startsWith("fr-post-"))) riskLossArmed=true;
      if (sql.replace(/\/\*[\s\S]*?\*\//gu, "").trim().toLowerCase() === "commit" && riskLossArmed && !riskLossDone) {riskLossDone=true;throw Error("synthetic risk lost acknowledgement");}
      if (sql.replace(/\/\*[\s\S]*?\*\//gu, "").trim().toLowerCase() === "commit" && lost) { lost = false; throw Error("synthetic lost acknowledgement"); } return r; }, release: destroy => c.release(destroy) }; } } : f.database;
  const io = { timeoutMs: options.timeout ? 20 : 5000, async credential() { credentials++; if(options.registryRace){await db.admin.query("update projects set repository_revision=repository_revision+1 where workspace_id=$1 and project_key=$2",[f.workspaceId,f.grant.projectId]);registryChanged=true;} if (options.revokeAtCredential) f.install(null); return "synthetic-only-never-live-credential"; },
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
  let financialConsentId = "missing";
  const riskApproval = { commandId:"explicit-owner-financial-risk",requestFingerprint:receipt.requestFingerprint,expiresAt:Date.now()+50000,acknowledgements:financial.financialRiskAcknowledgements };
  const authorizeRisk = async () => { const r=await runtime.approveFinancialRisk(riskApproval,f.session);assert.equal(r.status,"approved");assert.ok("consentId" in r);financialConsentId=r.consentId;return financialConsentId; };
  const authorize = async () => { await authorizeRisk(); const a = await runtime.authorizeTransmission(approval, f.session); assert.equal(a.status, "authorized"); assert.ok("authorizationId" in a); return a.authorizationId; };
  async function tick(authorizationId: string, commandId = "actual-controller-start") {
    const s = await runtime.inspect(f.base, f.session); assert.ok("state" in s && s.state);
    return runtime.advanceExecution({ authorizationId, financialConsentId, command: { ...f.base, commandId, expectedVersion: s.state.taskVersion, expectedControllerRevision: s.state.controllerRevision } }, f.session);
  }
  const exposure = async () => (await db.admin.query("select e.state,b.held_exposure_usd_micros::text from executor_attempt_exposures e join executor_exposure_budgets b using(workspace_id) where e.workspace_id=$1", [f.workspaceId])).rows;
  return { ...f, runtime, request, receipt, approval, riskApproval, authorizeRisk, riskId:()=>financialConsentId, registryChanged:()=>registryChanged, authorize, tick, exposure, io, calls: () => calls, credentials: () => credentials, gets: () => gets };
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

for (const kind of ["missing","revoked","request","owner","policy","audit","extra-audit","request-row","decision","journal"] as const) test(`financial risk consent denies ${kind} independently of transmission`,async()=>{
  const f=await setup(`fr-${kind}`);try {
    const before=await f.runtime.inspect(f.base,f.session);assert.ok("state" in before&&before.state);
    const a=await f.runtime.authorizeTransmission(f.approval,f.session);assert.ok("authorizationId" in a);
    if(kind!=="missing")await f.authorizeRisk();
    if(kind==="revoked")assert.equal((await f.runtime.revokeFinancialRisk({consentId:f.riskId()},f.session)).status,"revoked");
    if(kind==="request")assert.equal((await f.runtime.approveFinancialRisk({...f.riskApproval,requestFingerprint:"f".repeat(64)},f.session)).status,"blocked");
    if(kind==="owner")await db.admin.query("update users set status='disabled' where id=$1",[f.grant.ownerId]);
    if(kind==="policy")f.install({...f.grant,financialPolicy:{...f.grant.financialPolicy,totalExposureUsdMicros:f.grant.financialPolicy.totalExposureUsdMicros+10000}});
    if(kind==="audit")await db.admin.query("delete from audit_events where workspace_id=$1 and event_type='development.financial_risk_approved'",[f.workspaceId]);
    if(kind==="extra-audit")await db.admin.query("insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata) select workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata from audit_events where workspace_id=$1 and event_type='development.financial_risk_approved'",[f.workspaceId]);
    if(kind==="request-row")await db.admin.query("update approval_requests set original_payload='{}'::jsonb where workspace_id=$1 and action_type='development_financial_residual_risk'",[f.workspaceId]);
    if(kind==="decision")await db.admin.query("update approval_decisions set reason='tampered' where workspace_id=$1 and approval_request_id in(select id from approval_requests where workspace_id=$1 and action_type='development_financial_residual_risk')",[f.workspaceId]);
    if(kind==="journal")await assert.rejects(db.admin.query("update roadmap_owner_commands set result='{}'::jsonb where workspace_id=$1 and command_id=$2",[f.workspaceId,f.riskId()]));
    if(kind==="request")await f.runtime.revokeFinancialRisk({consentId:f.riskId()},f.session); // forged request did not replace the exact consent
    if(kind==="owner")assert.equal((await f.runtime.advanceExecution({authorizationId:a.authorizationId,financialConsentId:f.riskId(),command:{...f.base,commandId:"revoked-owner-start",expectedVersion:before.state.taskVersion,expectedControllerRevision:before.state.controllerRevision}},f.session)).status,"blocked");else await f.tick(a.authorizationId);assert.equal(f.calls(),kind==="journal"?1:0);
    if(kind!=="journal")assert.equal((await f.exposure()).length,0);
  }finally{await f.dispose();}
});
test("financial exact concurrent approval and duplicate ticks yield one decision and one simulated POST",async()=>{
 const f=await setup("fr-concurrent");try{
  const decisions=await Promise.all([f.runtime.approveFinancialRisk(f.riskApproval,f.session),f.runtime.approveFinancialRisk(f.riskApproval,f.session)]);
  assert.ok(decisions.every(d=>d.status==="approved"));assert.deepEqual(decisions[0],decisions[1]);
  const id=await f.authorize();await Promise.all([f.tick(id,"risk-race-a"),f.tick(id,"risk-race-b")]);await f.tick(id,"risk-duplicate");assert.equal(f.calls(),1);
  assert.equal((await db.admin.query("select count(*)::int n from approval_requests where workspace_id=$1 and action_type='development_financial_residual_risk'",[f.workspaceId])).rows[0].n,1);
  assert.equal((await db.admin.query("select count(*)::int n from roadmap_owner_commands where workspace_id=$1 and command_id like 'fr-consume-%'",[f.workspaceId])).rows[0].n,1);
  assert.equal((await db.admin.query("select count(*)::int n from roadmap_owner_commands where workspace_id=$1 and command_id like 'fr-post-%'",[f.workspaceId])).rows[0].n,1);
 }finally{await f.dispose();}
});
for(const kind of ["expired","too-long","missing-ack","false-ack","foreign-session"] as const)test(`financial separate Owner decision rejects ${kind}`,async()=>{
 const f=await setup(`fr-ack-${kind}`);try{
  const input={...f.riskApproval,...(kind==="expired"?{expiresAt:Date.now()-1}:kind==="too-long"?{expiresAt:Date.now()+120000}:kind==="missing-ack"?{acknowledgements:{}}:kind==="false-ack"?{acknowledgements:{...financial.financialRiskAcknowledgements,actualChargesMayExceedSessionLimit:false}}:{})};
  assert.equal((await f.runtime.approveFinancialRisk(input,kind==="foreign-session"?{}:f.session)).status,"blocked");assert.equal(f.calls(),0);
  assert.equal((await db.admin.query("select count(*)::int n from approval_requests where workspace_id=$1 and action_type='development_financial_residual_risk'",[f.workspaceId])).rows[0].n,0);
 }finally{await f.dispose();}
});

for(const kind of ["account","model","project"] as const)test(`financial approval cannot transfer to changed ${kind}`,async()=>{
 const f=await setup(`fr-target-${kind}`);try{const id=await f.authorize();const before=await f.runtime.inspect(f.base,f.session);assert.ok("state" in before&&before.state);
  f.install({...f.grant,...(kind==="project"?{projectId:"foreign-project"}:{target:{...f.grant.target,...(kind==="account"?{accountId:"foreign-account"}:{modelId:"foreign-model"})}})});
  assert.equal((await f.runtime.advanceExecution({authorizationId:id,financialConsentId:f.riskId(),command:{...f.base,commandId:"changed-target-start",expectedVersion:before.state.taskVersion,expectedControllerRevision:before.state.controllerRevision}},f.session)).status,"blocked");assert.equal(f.calls(),0);assert.equal((await f.exposure()).length,0);
 }finally{await f.dispose();}
});
test("financial expired recorded consent denies without reservation",async()=>{
 const f=await setup("fr-expired-recorded");try{
  const a=await f.runtime.authorizeTransmission(f.approval,f.session);assert.ok("authorizationId" in a);
  const r=await f.runtime.approveFinancialRisk({...f.riskApproval,expiresAt:Date.now()+1000},f.session);assert.ok("consentId" in r);
  await new Promise(resolve=>setTimeout(resolve,1100));const state=await f.runtime.inspect(f.base,f.session);assert.ok("state" in state&&state.state);
  await f.runtime.advanceExecution({authorizationId:a.authorizationId,financialConsentId:r.consentId,command:{...f.base,commandId:"expired-financial-start",expectedVersion:state.state.taskVersion,expectedControllerRevision:state.state.controllerRevision}},f.session);
  assert.equal(f.calls(),0);assert.equal((await f.exposure()).length,0);
 }finally{await f.dispose();}
});
for(const stage of ["approval","start","post"] as const)test(`financial lost ${stage} ACK survives restart without another decision or POST`,async()=>{
 const f=await setup(`fr-lost-${stage}`,{riskAckLoss:stage});try{
  if(stage==="approval")assert.equal((await f.runtime.approveFinancialRisk(f.riskApproval,f.session)).status,"blocked");
  const id=await f.authorize();await f.tick(id);await f.tick(id,"risk-lost-replay");assert.equal(f.calls(),stage==="approval"?1:0);
  const restarted=core.createControllerExecutorRuntime(f.settings,f.io);assert.equal((await restarted.advanceExecution({authorizationId:id,financialConsentId:f.riskId(),command:{}},f.session)).status,"blocked");
  if(stage!=="approval"){const rows=await f.exposure();assert.equal(rows[0].held_exposure_usd_micros,"10000");assert.notEqual(rows[0].state,"settled");}
  assert.equal((await db.admin.query("select count(*)::int n from approval_requests where workspace_id=$1 and action_type='development_financial_residual_risk'",[f.workspaceId])).rows[0].n,1);
 }finally{await f.dispose();}
});

test("financial and transmission consume roll back atomically with failed durable START",async()=>{
 const f=await setup("fr-start-rollback",{riskStartFail:true});try{const id=await f.authorize();await f.tick(id);assert.equal(f.calls(),0);
 const r=await db.admin.query("select count(*)::int n from roadmap_owner_commands where workspace_id=$1 and (command_id like 'fr-consume-%' or command_id like 'ce-consume-%' or command_id like 'fr-post-%')",[f.workspaceId]);assert.equal(r.rows[0].n,0);
 assert.equal((await f.exposure())[0].held_exposure_usd_micros,"10000");
 }finally{await f.dispose();}
});
test("financial revoke queued ahead of START on existing durable project guard wins",async()=>{
 const f=await setup("fr-revoke-race");let locked=false;try{const id=await f.authorize();
 await db.admin.query("begin");locked=true;await db.admin.query("select project_key from roadmap_project_guards where workspace_id=$1 and project_key=$2 for update",[f.workspaceId,f.grant.projectId]);
 const revoking=f.runtime.revokeFinancialRisk({consentId:f.riskId()},f.session);
 const wait=async(n:number)=>{const end=Date.now()+5000;while(Date.now()<end){await db.admin.query("select pg_stat_clear_snapshot()");const r=await db.admin.query("select count(*)::int n from pg_stat_activity where datname=current_database() and wait_event_type='Lock' and query like '/* roadmap:project-guard */%' ");if(r.rows[0].n>=n)return;await new Promise(r=>setTimeout(r,10));}assert.fail("required operations did not wait on project guard");};
 await wait(1);const starting=f.tick(id);await wait(2);await db.admin.query("commit");locked=false;
 assert.equal((await revoking).status,"revoked");await starting;assert.equal(f.calls(),0);assert.equal((await f.exposure()).length,0);
 }finally{if(locked)await db.admin.query("rollback");await f.dispose();}
});

test("financial consent never substitutes for missing transmission approval",async()=>{
 const f=await setup("fr-without-transmission");try{await f.authorizeRisk();await f.tick("missing-transmission");assert.equal(f.calls(),0);assert.equal((await f.exposure()).length,0);}finally{await f.dispose();}
});
test("risk-approved fake overrun remains durable and cannot be erased by revocation or cleanup",async()=>{
 const f=await setup("fr-approved-overrun");try{const original=f.io.post;f.io.post=async(url,init)=>{const r=await original(url,init);return new Response((await r.text()).replace('"consumed":null','"consumed":2'),{headers:{"content-type":"text/event-stream"}});};
 const id=await f.authorize();await f.tick(id);assert.equal(f.calls(),1);
 const row=(await db.admin.query("select provider_consumed_cents::int,maximum_exposure_usd_micros::int from executor_attempt_exposures where workspace_id=$1",[f.workspaceId])).rows[0];assert.equal(row.provider_consumed_cents,2);assert.equal(row.maximum_exposure_usd_micros,10000);
 assert.equal((await f.exposure())[0].held_exposure_usd_micros,"10000");assert.equal((await f.runtime.revokeFinancialRisk({consentId:f.riskId()},f.session)).status,"revoked");
 await f.tick(id,"risk-overrun-retry");assert.equal(f.calls(),1);assert.equal((await f.runtime.cleanup({},f.session)).status,"blocked");assert.equal((await f.exposure())[0].held_exposure_usd_micros,"10000");
 }finally{await f.dispose();}
});

test("financial revocation after durable start but before POST retains exposure and denies transmission",async()=>{
 const f=await setup("fr-final-fence");try{const id=await f.authorize();const old=f.io.credential;
 f.io.credential=async()=>{const k=await old();assert.equal((await f.runtime.revokeFinancialRisk({consentId:f.riskId()},f.session)).status,"revoked");return k;};
 await f.tick(id);assert.equal(f.calls(),0);assert.equal((await f.exposure())[0].held_exposure_usd_micros,"10000");
 const counts=await db.admin.query("select count(*) filter(where command_id like 'fr-consume-%')::int consumed,count(*) filter(where command_id like 'fr-post-%')::int posted from roadmap_owner_commands where workspace_id=$1",[f.workspaceId]);assert.equal(counts.rows[0].consumed,1);assert.equal(counts.rows[0].posted,0);
 await f.tick(id,"revoked-after-start-retry");assert.equal(f.calls(),0);assert.equal((await f.runtime.cleanup({},f.session)).status,"blocked");
 }finally{await f.dispose();}
});

test("concurrent differing financial decisions cannot create a second consent for one attempt",async()=>{
 const f=await setup("fr-conflicting-approval");try{
  const r=await Promise.all([f.runtime.approveFinancialRisk(f.riskApproval,f.session),f.runtime.approveFinancialRisk({...f.riskApproval,commandId:"changed-risk-command"},f.session)]);
  assert.equal(r.filter(v=>v.status==="approved").length,1);assert.equal(r.filter(v=>v.status==="blocked").length,1);
  assert.equal((await db.admin.query("select count(*)::int n from approval_requests where workspace_id=$1 and action_type='development_financial_residual_risk'",[f.workspaceId])).rows[0].n,1);assert.equal(f.calls(),0);
 }finally{await f.dispose();}
});

test("registered repository revision changed before IO denies transmission",async()=>{
 const f=await setup("fr-registry-fence",{registryRace:true});try{const id=await f.authorize();await f.tick(id);
 assert.equal(f.registryChanged(),true,"registry change must actually commit before IO");assert.equal(f.calls(),0);
 assert.equal((await f.exposure())[0].held_exposure_usd_micros,"10000");
 const count=await db.admin.query("select count(*)::int n from roadmap_owner_commands where workspace_id=$1 and command_id like 'fr-post-%'",[f.workspaceId]);assert.equal(count.rows[0].n,0);
 }finally{await f.dispose();}
});

test("orphan final POST audit is rejected before transmission and preserves unresolved hold",async()=>{
 const f=await setup("fr-orphan-post-audit");try{const id=await f.authorize();const old=f.io.credential;
 f.io.credential=async()=>{const key=await old();const inserted=await db.admin.query("insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata) select workspace_id,approved_by,'development.financial_risk_post_fenced','approval_request',id,$2::jsonb from approval_requests where workspace_id=$1 and action_type='development_financial_residual_risk'",[f.workspaceId,JSON.stringify({consentId:f.riskId(),forged:true})]);assert.equal(inserted.rowCount,1);return key;};
 await f.tick(id);assert.equal(f.calls(),0);assert.equal((await f.exposure())[0].held_exposure_usd_micros,"10000");
 const count=await db.admin.query("select count(*)::int n from roadmap_owner_commands where workspace_id=$1 and command_id like 'fr-post-%'",[f.workspaceId]);assert.equal(count.rows[0].n,0);
 }finally{await f.dispose();}
});
