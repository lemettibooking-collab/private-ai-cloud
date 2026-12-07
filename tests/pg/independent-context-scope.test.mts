import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, symlink, unlink } from "node:fs/promises";
import { join } from "node:path";
// @ts-expect-error Direct Node TypeScript requires extension.
import { useLiveDatabase as createLiveDatabase } from "./helpers/live-pg.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { controllerPreparationFixture } from "../fixtures/controller-preparation.mts";
const store = await import(new URL("../../lib/db/development-controller-store.ts", import.meta.url).href) as typeof import("../../lib/db/development-controller-store");
const contract = await import(new URL("../../lib/contracts/executor-adapter.ts", import.meta.url).href) as typeof import("../../lib/contracts/executor-adapter");
const authority = await import(new URL("../../lib/db/executor-current-authority-store.ts", import.meta.url).href) as typeof import("../../lib/db/executor-current-authority-store");
const profile = await import(new URL("../../lib/composition/trusted-runtime-profile.ts", import.meta.url).href) as typeof import("../../lib/composition/trusted-runtime-profile");
const db = await createLiveDatabase("independent_context");
const reads = ["app/roadmap/page.tsx", "components/domain/roadmap-owner-view.tsx", "lib/i18n/roadmap-content.ts", "components/ui/section-card.tsx", "components/ui/status-badge.tsx", "lib/i18n/locale.ts", "components/domain/owner-console/owner-state.tsx", "components/domain/owner-console/format.ts"];
const writes = ["app/roadmap/page.tsx", "components/domain/development-agent-status-panel.tsx", "lib/development/development-agent-status-view.ts", "lib/i18n/development-agent-status-copy.ts", "tests/development-agent-status-view.test.mts"];
const readFiles = Object.fromEntries(await Promise.all(reads.map(async path => [path, await readFile(new URL("../../" + path, import.meta.url), "utf8")])));
async function emptyFinance(workspace: string) {
  for (const table of ["executor_exposure_budgets", "executor_attempt_exposures", "executor_attempt_events", "executor_provider_executions", "executor_attempt_results"]) assert.equal((await db.admin.query(`select count(*)::int as n from ${table} where workspace_id=$1`, [workspace])).rows[0].n, 0);
}
test("original Controller prepares eight baseline files with five writes; durable replay/fences never broaden writes", async () => {
  const x = await controllerPreparationFixture(db, "scope-pilot", { readFiles, writePaths: writes });
  try {
    const runtime = x.createRuntime(), input = await x.toIntent(runtime);
    const s = await store.createDevelopmentControllerStore({ database: x.database, tenant: x.tenant }).read("project-a", x.task.taskId); assert.ok(s?.attempts[0]);
    const intent = s.attempts[0], c = intent.configuration as import("../../lib/contracts/executor-adapter").ExecutorAdapterConfiguration;
    assert.deepEqual(c.readContextPaths, reads); assert.deepEqual([...c.developmentRun.admittedAllowedPaths].sort(), [...writes].sort());
    const context = intent.context as { files: Array<{ path: string; content: string }> }; assert.deepEqual(context.files.map(f => f.path), reads);
    assert.equal(context.files.reduce((n, f) => n + Buffer.byteLength(f.content), 0), 19483);
    const a = contract.createExecutorAdapterContract(c).adapter!; const i = a.validateInvocation(intent.invocation).normalizedInvocation!;
    assert.deepEqual(i.allowedPaths, [...writes].sort()); assert.equal(i.readContextPaths?.length, 8);
    for (const extra of [{ readContextPaths: [...reads, "lib/db/postgres.ts"] }, { writePaths: reads }, { allowedPaths: reads }]) assert.equal(a.validateInvocation({ ...intent.invocation as object, ...extra }).verdict, "deny");
    const changed = { ...c, readContextPaths: reads.slice(1) };
    const forged = authority.createPostgresExecutorCurrentAuthorityStore({ database: x.database, tenant: x.tenant, projectId: "project-a", configuration: changed, controllerBinding: { projectTaskId: x.task.taskId, intentFingerprint: intent.intentFingerprint } });
    assert.equal((await forged.registerCurrentAuthority()).verdict, "deny");
    const receipt = await runtime.prepareExecution(input, x.session); assert.equal(receipt.status, "pre_transmission_locked");
    assert.deepEqual(await runtime.prepareExecution(input, x.session), receipt);
    const p = { schemaVersion: 1 as const, status: "active" as const, workspaceId: x.grant.workspaceId, ownerId: x.grant.ownerId, projectId: x.grant.projectId,
      repositoryUrl: x.grant.repositoryUrl, repositoryRevision: x.grant.repositoryRevision, repository: x.grant.repository, baseline: x.baseline,
      readPaths: reads, writePaths: writes, projectTaskId: x.task.taskId, planId: x.grant.planId, planRevision: x.grant.planRevision, planFingerprint: x.grant.planFingerprint,
      approvalRequestId: x.grant.approvalRequestId, developmentRunId: input.developmentRunId, attemptNumber: Number(receipt.attemptNumber), authorityGeneration: Number(receipt.authorityGeneration), intentFingerprint: String(receipt.intentFingerprint) };
    let source = p;
    const resolver = profile.createTrustedRuntimeProfileResolver({ database: x.database, domainWorkspaceId: x.domain, profileSource: { read: () => source } });
    const selector = { projectId: x.grant.projectId, projectTaskId: x.task.taskId, developmentRunId: input.developmentRunId };
    assert.equal((await resolver.resolve(selector, x.session)).status, "resolved");
    source = { ...p, readPaths: reads.slice(1) }; assert.equal((await resolver.resolve(selector, x.session)).status, "denied"); source = p;
    assert.equal((await x.createRuntime().prepareExecution({ ...input, commandId: "second-worker" }, x.session)).status, "blocked");
    assert.equal((await x.createRuntime().prepareExecution(input, x.session)).status, "blocked");
    const current = authority.createPostgresExecutorCurrentAuthorityStore({ database: x.database, tenant: x.tenant, projectId: "project-a", configuration: c, controllerBinding: { projectTaskId: x.task.taskId, intentFingerprint: intent.intentFingerprint } });
    assert.equal((await current.revokeCurrentAuthority()).status, "revoked");
    assert.equal((await resolver.resolve(selector, x.session)).status, "denied");
    await emptyFinance(x.workspaceId); assert.equal(runtime.runtimeDispatchAllowed, false);
  } finally { await x.dispose(); }
});
test("revoked/changed scope and actual filesystem symlink deny without transmission or reservation", async () => {
  const x = await controllerPreparationFixture(db, "scope-deny", { readFiles, writePaths: writes });
  try {
    const runtime = x.createRuntime(), input = await x.toIntent(runtime);
    x.install(null); assert.equal((await runtime.prepareExecution(input, x.session)).status, "blocked");
    x.install({ ...x.grant, readPaths: reads.slice(1) }); assert.equal((await runtime.prepareExecution(input, x.session)).status, "blocked");
    x.install({ ...x.grant, readPaths: [...reads.slice(1), "../escape"] }); assert.equal((await runtime.prepareExecution(input, x.session)).status, "blocked");
    x.install({ ...x.grant, readPaths: [...reads.slice(1), ".env.local"] }); assert.equal((await runtime.prepareExecution(input, x.session)).status, "blocked");
    x.install(x.grant); await symlink(x.scratch, join(x.root, "forbidden-link"));
    assert.equal((await runtime.prepareExecution(input, x.session)).status, "blocked"); await unlink(join(x.root, "forbidden-link"));
    await emptyFinance(x.workspaceId);
  } finally { await x.dispose(); }
});
// Importing the resolver above also verifies that the accepted fact-only boundary remains present.
test("missing real profile still denies without touching a DB", async () => {
  let calls = 0; const resolver = profile.createTrustedRuntimeProfileResolver({ database: { async connect() { calls++; throw Error("must not read"); } }, domainWorkspaceId: "demo" });
  assert.equal((await resolver.resolve({ projectId: "p", projectTaskId: "t", developmentRunId: "r" }, null)).status, "denied"); assert.equal(calls, 0);
});
