import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
// @ts-expect-error Direct Node TypeScript requires extension.
import { executorConfiguration, executorRequest, executorTarget, context } from "./fixtures/durable-executor.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { memoryReconciler } from "./fixtures/executor-provider-reconciliation.mts";
const adapter = await import(new URL("../lib/contracts/executor-adapter.ts", import.meta.url).href) as typeof import("../lib/contracts/executor-adapter");
const policy = await import(new URL("../lib/executors/openai-agents-request.ts", import.meta.url).href) as typeof import("../lib/executors/openai-agents-request");
const seam = await import(new URL("../lib/executors/executor-provider-request.ts", import.meta.url).href) as typeof import("../lib/executors/executor-provider-request");
const location = new URL("../lib/executors/openai-agents-financial-semantics.ts", import.meta.url);
const semantics = existsSync(location) ? await import(location.href) as typeof import("../lib/executors/openai-agents-financial-semantics") : null;
function prepared() { const i = adapter.createExecutorAdapterContract(executorConfiguration()).adapter!.validateInvocation(executorRequest()).normalizedInvocation!;
  const r = seam.prepareExecutorProviderRequest(policy.createOpenAIAgentsRequestPolicy(), i, context(), executorTarget(), 10000, "workspace-a"); assert.ok(r); return { i, r }; }
test("OpenAI evidence admits possible overrun and rejects false hard-cap evidence without changing request bytes", () => {
  const { i, r } = prepared(); assert.equal(r.providerBudgetDefenseEvidence.enforcement, "provider_defense_only"); assert.equal(r.providerBudgetDefenseEvidence.inFlightOverrunPossible, true);
  const dishonest = seam.defineTrustedExecutorProviderRequestPolicy("openai", () => ({ ...r, providerBudgetDefenseEvidence: { ...r.providerBudgetDefenseEvidence, inFlightOverrunPossible: false } }));
  assert.equal(seam.prepareExecutorProviderRequest(dishonest, i, context(), executorTarget(), 10000, "workspace-a"), null);
  assert.equal(r.body, policy.createOpenAIAgentsCanonicalRequest(i, context(), executorTarget(), 10000, "workspace-a").body);
});
test("internal allocation/provider observation never imply final billing or a guaranteed maximum", () => {
  assert.ok(semantics); assert.equal(semantics.openAIAgentsFinancialSemantics.maximumGuaranteedActualBillingUsdMicros, null);
  assert.equal(semantics.openAIAgentsFinancialSemantics.actualBillingUsdMicros, null); assert.equal(semantics.openAIAgentsFinancialSemantics.ownerAcceptedResidualRisk, false);
  assert.equal(semantics.openAIAgentsFinancialSemantics.liveStartAdmissible, false); assert.ok(Object.isFrozen(semantics.openAIAgentsFinancialSemantics));
  assert.equal(semantics.blockedOpenAIAgentsFinancialStart().runtimeDispatchAllowed, false);
});
for (const consumed of [null, 0] as const) test(`unknown actual charge remains unknown with provider reading ${consumed}`, async () => {
  const f = memoryReconciler(); Object.assign(f.state.session.spend_control, { consumed });
  const d = await f.reconciler.reconcile(f.raw); assert.equal(d.status, "settled"); // Existing INTERNAL terminal closure, not billing settlement.
  assert.equal(d.financialObservation?.reportedConsumedCents, consumed); assert.equal(d.financialObservation?.actualBillingUsdMicros, null);
});
test("overrun is retained before even a nonterminal or malformed turn and cannot authorize another start", async () => {
  const f = memoryReconciler(); f.state.session.status = "in_progress"; f.state.session.spend_control.consumed = 3;
  const d = await f.reconciler.reconcile(f.raw); assert.equal(d.status, "recovery_required"); assert.equal(d.reason, "provider_budget_overrun");
  assert.equal(d.financialObservation?.reportedConsumedCents, 3); assert.equal(f.e.providerConsumedCents, 3); assert.equal(f.e.providerSpendLimitCents, 1);
  assert.equal(d.financialObservation?.actualBillingUsdMicros, null); assert.equal(d.startCapability, null); assert.equal(d.automaticRetryAllowed, false); assert.equal(f.facts().releases, 0);
  assert.ok(f.state.calls.every(c => c.method === "GET")); f.state.session.spend_control.consumed = 0;
  const stale = await f.reconciler.reconcile(f.raw); assert.equal(stale.financialObservation?.reportedConsumedCents, 3); assert.equal(f.e.providerConsumedCents, 3);
});
test("actual production root blocks missing/forged/expired/revoked financial acceptance before auth/core/credential/POST", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pac-financial-root-"));
  const originalFetch = globalThis.fetch;
  try {
    await writeFile(join(dir, "stub.mjs"), `export const state={auth:0,core:0,fetches:0,credential:0,io:null};\nexport async function auth(){state.auth++;return null;}\nexport function createControllerExecutorRuntime(settings,io){state.io=io;return Object.fromEntries(['inspect','advanceController','prepareExecution','authorizeTransmission','advanceExecution','revokeTransmission','cleanup'].map(k=>[k,async()=>{state.core++;return{status:'unexpected'}}]));}\n`);
    let source = await readFile(new URL("../lib/composition/controller-executor.server.ts", import.meta.url), "utf8");
    source = source.replace('import "server-only";', '').replace('from "../auth/next-auth.server"', 'from "./stub.mjs"').replace('from "./controller-executor"', 'from "./stub.mjs"')
      .replace('from "../executors/openai-agents-financial-semantics"', `from ${JSON.stringify(location.href)}`);
    await writeFile(join(dir, "root.mts"), source);
    const stub = await import(pathToFileURL(join(dir, "stub.mjs")).href), root = await import(pathToFileURL(join(dir, "root.mts")).href);
    globalThis.fetch = async () => { stub.state.fetches++; throw Error("must not fetch"); };
    const runtime = root.createAuthenticatedControllerExecutorRuntime({}, { timeoutMs: 30000, credential: () => { stub.state.credential++; return "synthetic-not-a-key"; } });
    for (const input of [{}, { transmission: true, egress: true, maximumExposureUsdMicros: 10000 }, { approved: true, financialRiskAccepted: true }, { expiresAt: 0 }, { revoked: true }]) {
      for (const method of ["authorizeTransmission", "advanceExecution"]) assert.equal((await runtime[method](input)).reason, "financial_risk_acceptance_unavailable");
    }
    assert.deepEqual([stub.state.auth, stub.state.core, stub.state.credential, stub.state.fetches], [0,0,0,0]);
    await assert.rejects(stub.state.io.post("https://api.openai.com/v1/agents/sessions", {}), /financial_risk_acceptance_unavailable/u); assert.equal(stub.state.fetches, 0);
    await runtime.inspect({}); assert.equal(stub.state.auth, 1); assert.equal(stub.state.core, 1);
  } finally { globalThis.fetch = originalFetch; await rm(dir, { recursive: true, force: true }); }
});
