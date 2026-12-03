import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";
// @ts-expect-error Direct Node TypeScript requires extension.
import { controllerPreparationFixture } from "../fixtures/controller-preparation.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { fakeEvents } from "../fixtures/executor-provider-identity.mts";
const live = await import(new URL("./helpers/live-pg.ts", import.meta.url).href) as typeof import("./helpers/live-pg");
const core = await import(new URL("../../lib/composition/controller-executor.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-executor");
const grants = await import(new URL("../../lib/composition/controller-preparation-grant.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-preparation-grant");
const hash = await import(new URL("../../lib/roadmap/roadmap-contract.ts", import.meta.url).href) as typeof import("../../lib/roadmap/roadmap-contract");
const risk = await import(new URL("../../lib/composition/controller-financial-risk-consent.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-financial-risk-consent");
const pilot = await import(new URL("../../lib/composition/controller-executor-pilot.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-executor-pilot");
const ts = createRequire(import.meta.url)("typescript") as typeof import("typescript");
const db = await live.useLiveDatabase("controller_pilot_server");
const fakeKey = "synthetic-only-never-a-real-key";

for (const kind of ["success", "no-owner", "no-transmission", "no-financial", "revoked-financial", "no-pilot", "timeout", "credential-echo"] as const)
  test(`actual authenticated pilot server root with fake transport: ${kind}`, async () => {
    const path = "src/status-panel.tsx";
    const f = await controllerPreparationFixture(db, "pilot-" + kind, { readFiles: { [path]: "export const status = 'draft';\n" }, writePaths: [path] });
    const home = join(f.scratch, "host-home"), directory = join(home, ".config/private-ai-cloud");
    await mkdir(directory, { recursive: true, mode: 0o700 });
    let session: unknown = f.session, posts = 0, keyReads = 0;
    const originalFetch = globalThis.fetch;
    try {
      // Compile the actual server-only wrapper, substituting only Next auth, host
      // HOME and network IO. All Controller/Owner/financial/DB contracts stay real.
      const source = await readFile(new URL("../../lib/composition/controller-executor-pilot.server.ts", import.meta.url), "utf8");
      const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
      const deps: Record<string, unknown> = {
        "server-only": {}, "node:os": { homedir: () => home }, "node:path": { join },
        "../auth/next-auth.server": { auth: async () => session }, "./controller-executor": core,
        "./controller-preparation-grant": grants, "../roadmap/roadmap-contract": hash,
        "./controller-executor-pilot": { ...pilot, readControllerExecutorPilotKey: async (...args: Parameters<typeof pilot.readControllerExecutorPilotKey>) => { keyReads++; return pilot.readControllerExecutorPilotKey(...args); } },
      };
      const exports: Record<string, unknown> = {};
      new Function("require", "exports", code)((name: string) => { assert.ok(Object.hasOwn(deps, name), name); return deps[name]; }, exports);
      const create = exports.createAuthenticatedControllerExecutorPilotRuntime as typeof import("../../lib/composition/controller-executor-pilot.server").createAuthenticatedControllerExecutorPilotRuntime;
      globalThis.fetch = async (url, init) => {
        assert.equal(String(url), "https://api.openai.com/v1/agents/sessions"); assert.equal(init?.method, "POST");
        assert.equal(init.credentials, "omit"); assert.equal(init.redirect, "error"); posts++;
        if (kind === "timeout") return new Promise<Response>(() => {});
        const request = JSON.parse(String(init.body)); assert.deepEqual(request.environment, { type: "none" });
        assert.equal(request.agent.multi_agent.enabled, false); assert.deepEqual(request.agent.tools, [{ type: "programmatic_tool_calling", enabled: false }]);
        const events = JSON.parse(JSON.stringify(fakeEvents("pilot-" + f.workspaceId)));
        Object.assign(events[0].session, { metadata: request.metadata, prompt_cache_options: { ttl: "30m" }, review: "none" });
        events[0].session.agent.model = f.grant.target.modelId;
        for (const event of events) event.obfuscation = "Abc123";
        events[1].item.content[0].text = JSON.stringify({ changes: [{ path, operation: "modify", content: "export const status = 'running';\n" }], report: kind === "credential-echo" ? fakeKey : "Development Agent Status Panel proposal; no changes applied or tests claimed." });
        return new Response(events.map((e: unknown) => `data: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
      };
      const runtime = create(f.settings, { timeoutMs: kind === "timeout" ? 20 : 10000 });
      const selectors = await f.toIntent(runtime as unknown as Parameters<typeof f.toIntent>[0]);
      const prepared = await runtime.prepareExecution(selectors); assert.ok("requestFingerprint" in prepared);
      const grantFingerprint = hash.roadmapFingerprint(grants.captureControllerPreparationGrant(f.settings.grantSource));
      if (kind !== "no-pilot") await writeFile(join(directory, "controller-executor-pilot.json"), JSON.stringify({ schemaVersion: 1,
        feature: "Development Agent Status Panel", grantFingerprint, requestFingerprint: prepared.requestFingerprint, createdAt: Date.now(), expiresAt: Date.now() + 60000 }), { mode: 0o600 });
      await writeFile(join(directory, "controller-executor-pilot-key.json"), JSON.stringify({ schemaVersion: 1, grantFingerprint, apiKey: fakeKey }), { mode: 0o600 });
      let consentId = "missing", authorizationId = "missing";
      if (kind !== "no-financial") {
        const consent = await runtime.approveFinancialRisk({ commandId: "owner-risk", requestFingerprint: prepared.requestFingerprint,
          expiresAt: Date.now() + 50000, acknowledgements: risk.financialRiskAcknowledgements });
        assert.ok("consentId" in consent); consentId = consent.consentId;
        if (kind === "revoked-financial") assert.equal((await runtime.revokeFinancialRisk({ consentId })).status, "revoked");
      }
      if (kind !== "no-transmission") {
        const approval = await runtime.authorizeTransmission({ commandId: "owner-egress", receiptFingerprint: hash.roadmapFingerprint(prepared), requestFingerprint: prepared.requestFingerprint,
          maximumExposureUsdMicros: f.grant.financialPolicy.maximumExposureUsdMicros, transmission: true, egress: true, expiresAt: Date.now() + 50000 });
        assert.ok("authorizationId" in approval); authorizationId = approval.authorizationId;
      }
      const tick = async (commandId: string) => {
        session = f.session; const state = await runtime.inspect(f.base); assert.ok("state" in state && state.state);
        if (kind === "no-owner") session = null;
        return runtime.advanceExecution({ authorizationId, financialConsentId: consentId, command: { ...f.base, commandId,
          expectedVersion: state.state.taskVersion, expectedControllerRevision: state.state.controllerRevision } });
      };
      await tick("pilot-start"); await tick("pilot-replay");
      const expected = ["success", "timeout", "credential-echo"].includes(kind) ? 1 : 0;
      assert.equal(posts, expected); assert.equal(keyReads, expected);
      const evidence = await db.admin.query("select metadata::text from audit_events where workspace_id=$1", [f.workspaceId]);
      assert.ok(!JSON.stringify(evidence.rows).includes(fakeKey));
      if (expected) assert.equal(JSON.parse(await readFile(join(directory, "controller-executor-pilot.used"), "utf8")).status, "disabled");
      if (kind === "success") {
        const state = await db.admin.query("select state from executor_attempt_exposures where workspace_id=$1", [f.workspaceId]); assert.equal(state.rows[0].state, "settled");
        const outcome = await runtime.cleanup({}); assert.ok("phase" in outcome); assert.equal(outcome.phase, "released");
      }
      if (kind === "timeout" || kind === "credential-echo") {
        const state = await db.admin.query("select held_exposure_usd_micros::text from executor_exposure_budgets where workspace_id=$1", [f.workspaceId]); assert.equal(state.rows[0].held_exposure_usd_micros, "10000");
        assert.equal((await runtime.cleanup({})).status, "blocked");
      }
    } finally { globalThis.fetch = originalFetch; await f.dispose(); }
  });
