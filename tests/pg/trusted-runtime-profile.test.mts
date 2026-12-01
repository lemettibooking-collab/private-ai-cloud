import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { chmod, lstat, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFixture, roadmapMetadata, roadmapPlan } from "../fixtures/roadmap.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { controllerPorts } from "../fixtures/development-controller.mts";
const live = await import(new URL("./helpers/live-pg.ts", import.meta.url).href) as typeof import("./helpers/live-pg");
const owner = await import(new URL("../../lib/roadmap/roadmap-owner-commands.ts", import.meta.url).href) as typeof import("../../lib/roadmap/roadmap-owner-commands");
const approval = await import(new URL("../../lib/db/roadmap-approvals.ts", import.meta.url).href) as typeof import("../../lib/db/roadmap-approvals");
const controllerCore = await import(new URL("../../lib/roadmap/development-controller.ts", import.meta.url).href) as typeof import("../../lib/roadmap/development-controller");
const authorityCore = await import(new URL("../../lib/db/executor-current-authority-store.ts", import.meta.url).href) as typeof import("../../lib/db/executor-current-authority-store");
const core = await import(new URL("../../lib/composition/trusted-runtime-profile.ts", import.meta.url).href) as typeof import("../../lib/composition/trusted-runtime-profile");
const db = await live.useLiveDatabase("runtime_profile");
test("synthetic profile resolves exact Git + approved run authority; missing/stale/revoked/path/unknown states deny", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "pac-runtime-profile-")));
  const git = (...args: string[]) => execFileSync("/usr/bin/git", ["-c", "core.hooksPath=/dev/null", ...args], { cwd: root, encoding: "utf8", env: { NODE_ENV: "test", PATH: "/usr/bin:/bin", LC_ALL: "C", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null", GIT_TERMINAL_PROMPT: "0" } }).trim();
  try {
    await chmod(root, 0o700); git("init", "--quiet"); await chmod(join(root, ".git"), 0o700);
    await mkdir(join(root, "src")); await writeFile(join(root, "src/a.ts"), "export const fixture = 1;\n");
    git("add", "--", "src/a.ts"); git("-c", "user.name=Fixture", "-c", "user.email=fixture@pac.test", "commit", "--quiet", "-m", "fixture");
    const baseline = git("rev-parse", "HEAD");
    const f = await roadmapFixture(db, "runtime-profile"), task = await f.task("one", "feature", false);
    const plan = roadmapPlan(); plan.tasks[0].allowedPaths = ["src/a.ts"];
    assert.equal((await f.planWriter.saveDraftRevision({ idempotencyKey: "runtime-profile-plan-000", taskId: task.taskId, plan })).status, "created");
    await db.admin.query("insert into auth_identities(user_id,provider,provider_subject,status) values($1,'github','99004','active')", [f.ownerId]);
    const session = { pacIdentity: { provider: "github", providerSubject: "99004" } };
    const writer = owner.createRoadmapOwnerCommands({ database: f.database, tenant: f.tenant, identitySource: f.identitySource });
    const command = { projectId: "project-a", taskId: task.taskId };
    assert.equal((await writer.createMilestone({ commandId: "milestone", projectId: "project-a", milestoneId: "m1", title: "Fixture", goal: "Test only", priority: 1 })).status, "applied");
    assert.equal((await writer.enroll({ ...command, commandId: "enroll", expectedVersion: 0, milestoneId: "m1", metadata: roadmapMetadata(), dependencyIds: [] })).status, "applied");
    assert.equal((await writer.changeState({ ...command, commandId: "ready", expectedVersion: 1, nextStatus: "ready" })).status, "applied");
    const ports = controllerPorts(f.database, f.tenant, task.taskId);
    const controller = controllerCore.createDevelopmentController({ database: f.database, tenant: f.tenant,
      routingSource: ports.routingSource, contextSource: ports.contextSource, executorPort: ports.executorPort, qualityPort: ports.qualityPort, securityPort: ports.securityPort,
      repository: { repository: { id: "repo-a", baseline }, allowedPaths: ["src/a.ts"] } });
    let sequence = 0;
    for (; sequence < 16; sequence++) {
      const state = await controller.inspect("project-a", task.taskId); assert.ok(state);
      const d = await controller.advanceController({ ...command, commandId: `tick-${sequence}`, expectedVersion: state.task.version, expectedControllerRevision: state.revision });
      assert.ok(!["unavailable", "invalid_input", "conflict", "recovery_required", "blocked"].includes(d.status), JSON.stringify(d));
      if (d.action === "require_plan_approval" && d.status === "waiting_owner") {
        const s = await controller.inspect("project-a", task.taskId); assert.ok(s);
        const row = (await db.admin.query("select approval_request_id::text,binding_fingerprint from roadmap_approval_bindings where workspace_id=$1 and task_key=$2", [f.workspaceId, task.taskId])).rows[0];
        assert.equal((await approval.createRoadmapOwnerApprovalDecisions({ database: f.database, tenant: f.tenant, identitySource: f.identitySource }).decide({ ...command, commandId: "approve", expectedVersion: s.task.version, approvalRequestId: row.approval_request_id, bindingFingerprint: row.binding_fingerprint, decision: "approved" })).status, "applied");
      }
      if (d.action === "select_route") break;
    }
    assert.ok(sequence < 16); assert.equal(ports.stats.starts, 0); assert.equal(ports.stats.transmissions, 0);
    const state = await controller.inspect("project-a", task.taskId); assert.ok(state?.approvedPlan);
    const intent = state.attempts[0]; assert.ok(intent);
    const authority = authorityCore.createPostgresExecutorCurrentAuthorityStore({ database: f.database, tenant: f.tenant, projectId: "project-a", configuration: intent.configuration,
      controllerBinding: { projectTaskId: task.taskId, intentFingerprint: intent.intentFingerprint } });
    assert.equal((await authority.registerCurrentAuthority()).status, "registered");
    const identity = async (path: string) => { const s = await lstat(path); return { device: s.dev, inode: s.ino }; };
    const profile: import("../../lib/composition/trusted-runtime-profile").TrustedRuntimeProfile = {
      schemaVersion: 1, status: "active", workspaceId: f.domain, ownerId: f.ownerId, projectId: "project-a", repositoryUrl: "https://github.com/pac/example", repositoryRevision: 0,
      repository: { workspaceId: f.domain, projectId: "project-a", repositoryId: "repo-a", root, commonDirectory: join(root, ".git"), rootIdentity: await identity(root), commonIdentity: await identity(join(root, ".git")), protectedBranches: ["main"] },
      baseline, readPaths: ["src/a.ts"], writePaths: ["src/a.ts"], projectTaskId: task.taskId, planId: state.approvedPlan.planId, planRevision: state.approvedPlan.revision,
      planFingerprint: state.approvedPlan.executionFingerprint, approvalRequestId: state.approvedPlan.approvalRequestId,
      developmentRunId: intent.developmentRunId, attemptNumber: 1, authorityGeneration: 1, intentFingerprint: intent.intentFingerprint,
    };
    let installed: unknown = profile;
    const config = { database: f.database, domainWorkspaceId: f.domain, profileSource: { read: () => installed } };
    const resolver = core.createTrustedRuntimeProfileResolver(config);
    const request = { projectId: "project-a", projectTaskId: task.taskId, developmentRunId: intent.developmentRunId };
    const good = await resolver.resolve(request, session); assert.equal(good.status, "resolved"); assert.equal(good.binding?.authorityGeneration, 1); assert.equal(good.runtimeDispatchAllowed, false);
    assert.equal((await core.createTrustedRuntimeProfileResolver({ ...config, profileSource: undefined }).resolve(request, session)).status, "denied");
    assert.equal((await resolver.resolve({ ...request, root }, session)).status, "denied");
    assert.equal((await resolver.resolve(request, null)).status, "denied");
    const concurrent = await Promise.all(Array.from({ length: 4 }, () => resolver.resolve(request, session)));
    assert.ok(concurrent.every(r => r.status === "resolved")); // Concurrent read-only facts issue no worker claims.
    for (const patch of [{ status: "revoked" }, { workspaceId: "foreign" }, { projectId: "project-b" }, { baseline: "main" }, { baseline: "f".repeat(40) }, { planRevision: profile.planRevision + 1 }, { planFingerprint: "f".repeat(64) }, { authorityGeneration: 2 }, { intentFingerprint: "f".repeat(64) }, { writePaths: ["src/other.ts"] }, { readPaths: ["../outside"] }, { readPaths: [".env"] }, { repository: { ...profile.repository, rootIdentity: { device: 1, inode: 1 } } }]) {
      installed = { ...profile, ...patch }; assert.equal((await resolver.resolve(request, session)).status, "denied", JSON.stringify(patch));
    }
    installed = profile;
    await symlink("/tmp", join(root, "src/escape")); assert.equal((await resolver.resolve(request, session)).status, "denied"); await rm(join(root, "src/escape"));
    await writeFile(join(root, ".env.fixture"), "synthetic sentinel; never read\n"); assert.equal((await resolver.resolve(request, session)).status, "denied"); await rm(join(root, ".env.fixture"));
    let reads = 0;
    const revokedMidRead = core.createTrustedRuntimeProfileResolver({ ...config, profileSource: { read: () => ++reads === 1 ? profile : null } });
    assert.equal((await revokedMidRead.resolve(request, session)).status, "denied");
    const unknown = core.createTrustedRuntimeProfileResolver({ ...config, profileSource: { read: () => { throw Error("synthetic unknown"); } } });
    assert.equal((await unknown.resolve(request, session)).status, "denied");
    await db.admin.query("update auth_identities set status='disabled' where provider_subject='99004'"); assert.equal((await resolver.resolve(request, session)).status, "denied");
    await db.admin.query("update auth_identities set status='active' where provider_subject='99004'");
    assert.equal((await authority.revokeCurrentAuthority()).status, "revoked"); assert.equal((await resolver.resolve(request, session)).status, "denied");
    assert.equal(ports.stats.transmissions, 0);
  } finally { await rm(root, { recursive: true, force: true }); }
});
