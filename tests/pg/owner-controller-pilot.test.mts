import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdir, writeFile, readFile, chmod } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";
// @ts-expect-error Direct Node TypeScript requires extension.
import { controllerPreparationFixture } from "../fixtures/controller-preparation.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { fakeEvents } from "../fixtures/executor-provider-identity.mts";
const load = async (path: string) => import(new URL(path, import.meta.url).href);
const live = await load("./helpers/live-pg.ts") as typeof import("./helpers/live-pg");
const core = await load("../../lib/composition/controller-executor.ts");
const grants = await load("../../lib/composition/controller-preparation-grant.ts");
const hash = await load("../../lib/roadmap/roadmap-contract.ts");
const pilotIO = await load("../../lib/composition/controller-executor-pilot.ts");
const entry = await load("../../lib/composition/owner-controller-pilot.ts") as typeof import("../../lib/composition/owner-controller-pilot");
const grantFile = await load("../../lib/composition/controller-pilot-grant-file.ts");
const identity = await load("../../lib/auth/github-session-identity-source.ts");
const authority = await load("../../lib/integrations/chatgpt/chatgpt-owner-authority.ts");
const ts = createRequire(import.meta.url)("typescript") as typeof import("typescript");
const db = await live.useLiveDatabase("owner_pilot_entry");
const syntheticKey = "synthetic-test-only-key-no-real-credential";
const host = globalThis as typeof globalThis & { __pacOwnerControllerPilot?: unknown };
async function compile(path: string, deps: Record<string, unknown>) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports: Record<string, unknown> = {};
  new Function("require", "exports", code)((name: string) => { assert.ok(Object.hasOwn(deps, name), name); return deps[name]; }, exports);
  return exports;
}
for (const kind of ["success", "pinned-object-context", "missing-grant", "invalid-grant", "no-owner", "missing-ack", "wrong-request", "db-drift", "unsafe-git-permissions", "grant-revoked", "receipt-used", "restart", "owner-revoked", "wrong-owner-grant", "timeout"] as const)
  test(`trusted Owner page/action to real Controller and disposable DB with fake POST: ${kind}`, async () => {
    const f = await controllerPreparationFixture(db, "entry-" + kind, { readFiles: Object.fromEntries(entry.pilotReadPaths.map(p => [p, "export const status = 'draft';\n"])), writePaths: [entry.pilotWritePath] });
    const home = join(f.scratch, "host-home"), directory = join(home, ".config/private-ai-cloud");
    await mkdir(directory, { recursive: true, mode: 0o700 });
    for (const p of ["pilot-records", "pilot-worktrees"]) await mkdir(join(directory, p), { mode: 0o700 });
    if (kind !== "missing-grant") await writeFile(join(directory, "controller-executor-pilot-grant.json"), kind === "invalid-grant" ? JSON.stringify({ privateSentinel: "private-grant-must-not-leak" }) : JSON.stringify(f.grant), { mode: 0o600 });
    const previous = { fetch: globalThis.fetch, workspace: process.env.APP_DEMO_WORKSPACE_SLUG, slot: host.__pacOwnerControllerPilot };
    delete host.__pacOwnerControllerPilot; process.env.APP_DEMO_WORKSPACE_SLUG = f.domain;
    let session: unknown = f.session, posts = 0, grantReads = 0, keyReads = 0;
    try {
      const wrapper = await compile("../../lib/composition/controller-executor-pilot.server.ts", {
        "server-only": {}, "node:os": { homedir: () => home }, "node:path": { join },
        "../auth/next-auth.server": { auth: async () => session }, "./controller-executor": core,
        "./controller-preparation-grant": grants, "../roadmap/roadmap-contract": hash,
        "./controller-executor-pilot": { ...pilotIO, readControllerExecutorPilotKey: async (...args: Parameters<typeof pilotIO.readControllerExecutorPilotKey>) => { keyReads++; return pilotIO.readControllerExecutorPilotKey(...args); } },
      });
      const createRuntime = wrapper.createAuthenticatedControllerExecutorPilotRuntime as typeof import("../../lib/composition/controller-executor-pilot.server").createAuthenticatedControllerExecutorPilotRuntime;
      const server = await compile("../../lib/composition/owner-controller-pilot.server.ts", {
        "server-only": {}, "node:os": { homedir: () => home }, "node:path": { join },
        "../auth/next-auth.server": { auth: async () => session }, "../auth/github-session-identity-source": identity,
        "../integrations/chatgpt/chatgpt-owner-authority": authority,
        "../db/postgres": { createWorkflowRuntimePostgresDatabase: () => ({ ...f.database, close: async () => {} }) },
        "./controller-executor-pilot.server": { createAuthenticatedControllerExecutorPilotRuntime: (settings: Parameters<typeof createRuntime>[0]) => createRuntime(settings, { timeoutMs: kind === "timeout" ? 20 : 10000 }) },
        "./controller-pilot-grant-file": { ...grantFile, readControllerPilotGrant: (...args: Parameters<typeof grantFile.readControllerPilotGrant>) => { grantReads++; return grantFile.readControllerPilotGrant(...args); } },
        "./owner-controller-pilot": entry, "../roadmap/roadmap-contract": hash,
      });
      const page = server.loadOwnerControllerPilot as typeof import("../../lib/composition/owner-controller-pilot.server").loadOwnerControllerPilot;
      const action = server.submitOwnerControllerPilot as typeof import("../../lib/composition/owner-controller-pilot.server").submitOwnerControllerPilot;
      globalThis.fetch = async (url, init) => {
        posts++; assert.equal(String(url), "https://api.openai.com/v1/agents/sessions"); assert.equal(init?.method, "POST");
        if (kind === "timeout") return new Promise<Response>(() => {});
        const request = JSON.parse(String(init?.body)); assert.deepEqual(request.environment, { type: "none" });
        assert.ok(!String(init?.body).includes(syntheticKey)); assert.ok(!String(init?.body).includes("UNAPPROVED_WORKING_BYTES"));
        for (const text of ["export const status = 'draft';"]) assert.ok(String(init?.body).includes(text));
        const events = JSON.parse(JSON.stringify(fakeEvents("owner-pilot-" + f.workspaceId)));
        events[0].session.metadata = request.metadata; events[0].session.agent.model = f.grant.target.modelId;
        events[1].item.content[0].text = JSON.stringify({ changes: [{ path: entry.pilotWritePath, operation: "add", content: "export const DevelopmentAgentStatusPanel = () => null;\n" }], report: "Proposal only. Nothing applied." });
        return new Response(events.map((e: unknown) => `data: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
      };
      if (kind === "no-owner") { session = null; assert.equal((await page()).status, "unavailable"); assert.equal(grantReads, 0); assert.equal(keyReads, 0); assert.equal(posts, 0); return; }
      if (kind === "missing-grant" || kind === "invalid-grant") {
        const unavailable = await page();
        assert.deepEqual(unavailable, { status: "unavailable", runtimeDispatchAllowed: false });
        assert.equal(grantReads, 1); assert.equal(keyReads, 0); assert.equal(posts, 0);
        session = null;
        assert.deepEqual(await page(), unavailable);
        assert.equal(grantReads, 1); assert.equal(keyReads, 0); assert.equal(posts, 0);
        assert.equal(host.__pacOwnerControllerPilot, undefined);
        return;
      }
      let view = await page(); assert.equal(view.status, "observed"); assert.ok(view.selection);
      const form = (actionName: string) => { const data = new FormData(); data.set("action", actionName); data.set("selection", view.selection!); return data; };
      if (kind === "unsafe-git-permissions") await chmod(join(f.root, ".git"), 0o755);
      for (let i = 0; i < 12 && view.status === "observed"; i++) view = await action(form("prepare"));
      if (kind === "unsafe-git-permissions") { assert.notEqual(view.status, "ready"); assert.equal(posts, 0); assert.equal(keyReads, 0); return; }
      assert.equal(view.status, "ready"); assert.ok(view.requestFingerprint);
      const grantFingerprint = hash.roadmapFingerprint(f.grant);
      await writeFile(join(directory, "controller-executor-pilot.json"), JSON.stringify({ schemaVersion: 1, feature: "Development Agent Status Panel", grantFingerprint, requestFingerprint: view.requestFingerprint, createdAt: Date.now(), expiresAt: Date.now() + 60000 }), { mode: 0o600 });
      await writeFile(join(directory, "controller-executor-pilot-key.json"), JSON.stringify({ schemaVersion: 1, grantFingerprint, apiKey: syntheticKey }), { mode: 0o600 });
      if (kind === "pinned-object-context") await writeFile(join(f.root, entry.pilotReadPaths[0]), "UNAPPROVED_WORKING_BYTES");
      const execute = form("execute"); execute.set("requestFingerprint", view.requestFingerprint!);
      for (const name of ["transmission", "egress", ...entry.pilotAcknowledgements]) execute.set(name, "on");
      if (kind === "missing-ack") execute.delete(entry.pilotAcknowledgements[0]);
      if (kind === "wrong-request") execute.set("requestFingerprint", "e".repeat(64));
      if (kind === "db-drift") await db.admin.query("update projects set repository_revision=repository_revision+1 where workspace_id=$1", [f.workspaceId]);
      if (kind === "grant-revoked") await writeFile(join(directory, "controller-executor-pilot-grant.json"), JSON.stringify({ ...f.grant, status: "revoked" }));
      if (kind === "receipt-used") await writeFile(join(directory, "controller-executor-pilot.used"), "disabled", { mode: 0o600 });
      if (kind === "restart") delete host.__pacOwnerControllerPilot;
      if (kind === "owner-revoked") session = null;
      if (kind === "wrong-owner-grant") await writeFile(join(directory, "controller-executor-pilot-grant.json"), JSON.stringify({ ...f.grant, ownerId: "00000000-0000-4000-8000-000000000001" }));
      await Promise.all([action(execute), action(execute)]); await action(execute);
      const expected = ["success", "pinned-object-context", "timeout"].includes(kind) ? 1 : 0;
      assert.equal(posts, expected); assert.equal(keyReads, expected);
      assert.equal(JSON.stringify(await page()).includes(syntheticKey), false);
      const audit = await db.admin.query("select metadata::text from audit_events where workspace_id=$1", [f.workspaceId]);
      assert.equal(JSON.stringify(audit.rows).includes(syntheticKey), false);
      if (kind === "success") {
        const exposures = await db.admin.query("select state from executor_attempt_exposures where workspace_id=$1", [f.workspaceId]);
        assert.equal(exposures.rowCount, 1); assert.equal(exposures.rows[0].state, "settled");
        assert.equal(JSON.parse(await readFile(join(directory, "controller-executor-pilot.used"), "utf8")).status, "disabled");
        assert.equal((await action(form("cleanup"))).status, "released");
        delete host.__pacOwnerControllerPilot; assert.equal((await page()).status, "disabled"); await action(execute); assert.equal(posts, 1);
        assert.equal(f.gitAt(f.root, "status", "--porcelain"), "");
      }
      if (kind === "timeout") {
        const held = await db.admin.query("select held_exposure_usd_micros::text from executor_exposure_budgets where workspace_id=$1", [f.workspaceId]); assert.equal(held.rows[0].held_exposure_usd_micros, "10000");
        assert.equal((await action(form("cleanup"))).status, "unavailable");
      }
    } finally { globalThis.fetch = previous.fetch; host.__pacOwnerControllerPilot = previous.slot; if (previous.workspace === undefined) delete process.env.APP_DEMO_WORKSPACE_SLUG; else process.env.APP_DEMO_WORKSPACE_SLUG = previous.workspace; await f.dispose(); }
  });
