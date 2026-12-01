import assert from "node:assert/strict";

import { execFileSync } from "node:child_process";
import { chmod, lstat, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFixture, roadmapMetadata, roadmapPlan } from "../fixtures/roadmap.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { controllerPorts } from "../fixtures/development-controller.mts";
import type { LiveDatabase } from "../pg/helpers/live-pg";
const owner = await import(new URL("../../lib/roadmap/roadmap-owner-commands.ts", import.meta.url).href) as typeof import("../../lib/roadmap/roadmap-owner-commands");
const approval = await import(new URL("../../lib/db/roadmap-approvals.ts", import.meta.url).href) as typeof import("../../lib/db/roadmap-approvals");
const controllerCore = await import(new URL("../../lib/roadmap/development-controller.ts", import.meta.url).href) as typeof import("../../lib/roadmap/development-controller");
const authorityCore = await import(new URL("../../lib/db/executor-current-authority-store.ts", import.meta.url).href) as typeof import("../../lib/db/executor-current-authority-store");
const lifecycle = await import(new URL("../../lib/composition/single-worker-lifecycle.ts", import.meta.url).href) as typeof import("../../lib/composition/single-worker-lifecycle");

export async function workerLifecycleFixture(db: LiveDatabase, label: string) {
  const root = await realpath(await mkdtemp(join(tmpdir(), "pac-runtime-profile-")));
  const git = (...args: string[]) => execFileSync("/usr/bin/git", ["-c", "core.hooksPath=/dev/null", ...args], { cwd: root, encoding: "utf8", env: { NODE_ENV: "test", PATH: "/usr/bin:/bin", LC_ALL: "C", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null", GIT_TERMINAL_PROMPT: "0" } }).trim();

    await chmod(root, 0o700); git("init", "--quiet"); await chmod(join(root, ".git"), 0o700);
    await mkdir(join(root, "src")); await writeFile(join(root, "src/a.ts"), "export const fixture = 1;\n"); await writeFile(join(root, "src/b.ts"), "export const second = 2;\n");
    git("add", "--", "src/a.ts", "src/b.ts"); git("-c", "user.name=Fixture", "-c", "user.email=fixture@pac.test", "commit", "--quiet", "-m", "fixture");
    const baseline = git("rev-parse", "HEAD");
    const subject = String(BigInt("0x" + randomBytes(6).toString("hex")));
    const f = await roadmapFixture(db, label), task = await f.task("one", "feature", false);
    const plan = roadmapPlan(); plan.tasks[0].allowedPaths = ["src/a.ts"]; plan.tasks.push({ ...structuredClone(plan.tasks[0]), id: "step-2", sequence: 2, allowedPaths: ["src/b.ts"] });
    assert.equal((await f.planWriter.saveDraftRevision({ idempotencyKey: `lifecycle-plan-${label}-000`, taskId: task.taskId, plan })).status, "created");
    await db.admin.query("insert into auth_identities(user_id,provider,provider_subject,status) values($1,'github',$2,'active')", [f.ownerId, subject]);
    const session = { pacIdentity: { provider: "github", providerSubject: subject } };
    const writer = owner.createRoadmapOwnerCommands({ database: f.database, tenant: f.tenant, identitySource: f.identitySource });
    const command = { projectId: "project-a", taskId: task.taskId };
    assert.equal((await writer.createMilestone({ commandId: "milestone", projectId: "project-a", milestoneId: "m1", title: "Fixture", goal: "Test only", priority: 1 })).status, "applied");
    assert.equal((await writer.enroll({ ...command, commandId: "enroll", expectedVersion: 0, milestoneId: "m1", metadata: roadmapMetadata(), dependencyIds: [] })).status, "applied");
    assert.equal((await writer.changeState({ ...command, commandId: "ready", expectedVersion: 1, nextStatus: "ready" })).status, "applied");
    const ports = controllerPorts(f.database, f.tenant, task.taskId);
    const controller = controllerCore.createDevelopmentController({ database: f.database, tenant: f.tenant,
      routingSource: ports.routingSource, contextSource: ports.contextSource, executorPort: ports.executorPort, qualityPort: ports.qualityPort, securityPort: ports.securityPort,
      repository: { repository: { id: "repo-a", baseline }, allowedPaths: ["src/a.ts", "src/b.ts"] } });
    let sequence = 0;
    for (; sequence < 24; sequence++) {
      const state = await controller.inspect("project-a", task.taskId); assert.ok(state);
      const d = await controller.advanceController({ ...command, commandId: `tick-${sequence}`, expectedVersion: state.task.version, expectedControllerRevision: state.revision });
      assert.ok(!["unavailable", "invalid_input", "conflict", "recovery_required", "blocked"].includes(d.status), JSON.stringify(d));
      if (d.action === "require_plan_approval" && d.status === "waiting_owner") {
        const s = await controller.inspect("project-a", task.taskId); assert.ok(s);
        const row = (await db.admin.query("select approval_request_id::text,binding_fingerprint from roadmap_approval_bindings where workspace_id=$1 and task_key=$2", [f.workspaceId, task.taskId])).rows[0];
        assert.equal((await approval.createRoadmapOwnerApprovalDecisions({ database: f.database, tenant: f.tenant, identitySource: f.identitySource }).decide({ ...command, commandId: "approve", expectedVersion: s.task.version, approvalRequestId: row.approval_request_id, bindingFingerprint: row.binding_fingerprint, decision: "approved" })).status, "applied");
      }
      if (d.action === "select_route" && d.state?.attempts.length === 2) break;
    }
    assert.ok(sequence < 24); assert.equal(ports.stats.starts, 0); assert.equal(ports.stats.transmissions, 0);
    const state = await controller.inspect("project-a", task.taskId); assert.ok(state?.approvedPlan);
    const intent = state.attempts.find(i => (i.configuration as { admission: { taskId: string } }).admission.taskId === "step-1"); assert.ok(intent);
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

    const scratch = await realpath(await mkdtemp(join(tmpdir(), "pac-worker-private-")));
    const storageDirectory = join(scratch, "records"), sandboxRoot = join(scratch, "worktrees");
    await mkdir(storageDirectory, { mode: 0o700 }); await mkdir(sandboxRoot, { mode: 0o700 });
    const secondIntent = state.attempts.find(i => (i.configuration as { admission: { taskId: string } }).admission.taskId === "step-2"); assert.ok(secondIntent);
    const secondAuthority = authorityCore.createPostgresExecutorCurrentAuthorityStore({ database: f.database, tenant: f.tenant, projectId: "project-a", configuration: secondIntent.configuration,
      controllerBinding: { projectTaskId: task.taskId, intentFingerprint: secondIntent.intentFingerprint } });
    assert.equal((await secondAuthority.registerCurrentAuthority()).status, "registered");
    const secondProfile = { ...profile, readPaths: ["src/b.ts"], writePaths: ["src/b.ts"], developmentRunId: secondIntent.developmentRunId, intentFingerprint: secondIntent.intentFingerprint };
    let installed: unknown = profile;
    const settings = { database: f.database, domainWorkspaceId: f.domain, profileSource: { read: () => installed }, storageDirectory, sandboxRoot };
    return { ...f, task, profile, secondProfile, intent, secondIntent, authority, secondAuthority, session, ports, root, scratch, settings,
      request: (commandId: string) => ({ projectId: "project-a", projectTaskId: task.taskId, developmentRunId: profile.developmentRunId, commandId }),
      install(value: unknown) { installed = value; },
      facade: () => lifecycle.createSingleWorkerLifecycle(settings),
      async dispose() { await rm(root, { recursive: true, force: true }); await rm(scratch, { recursive: true, force: true }); },
    };
}
