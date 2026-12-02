import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chmod, lstat, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import type { LiveDatabase } from "../pg/helpers/live-pg";
import type { ControllerPreparationGrant } from "../../lib/composition/controller-preparation-grant";
import type { WorkflowRuntimeDatabase } from "../../lib/db/workflow-runtime-store";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFixture, roadmapMetadata, roadmapPlan } from "./roadmap.mts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { candidate, requirement } from "./executor-routing.mts";
const controllerCore = await import(new URL("../../lib/roadmap/development-controller.ts", import.meta.url).href) as typeof import("../../lib/roadmap/development-controller");
const owner = await import(new URL("../../lib/roadmap/roadmap-owner-commands.ts", import.meta.url).href) as typeof import("../../lib/roadmap/roadmap-owner-commands");
const approval = await import(new URL("../../lib/db/roadmap-approvals.ts", import.meta.url).href) as typeof import("../../lib/db/roadmap-approvals");
const runtime = await import(new URL("../../lib/composition/controller-preparation.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-preparation");

/** Synthetic authorization in a throwaway DB/repository only. No internal_fake ports,
 * direct intent/run inserts, manually approved plan status or real external calls.
 */
export async function controllerPreparationFixture(db: LiveDatabase, label: string, scope?: { readFiles: Readonly<Record<string, string>>; writePaths: readonly string[] }) {
  const scratch = await realpath(await mkdtemp(join(tmpdir(), "pac-controller-prep-"))), root = join(scratch, "repository");
  await mkdir(root, { mode: 0o700 });
  const gitAt = (cwd: string, ...args: string[]) => execFileSync("/usr/bin/git", ["-c", "core.hooksPath=/dev/null", ...args], { cwd, encoding: "utf8",
    env: { NODE_ENV: "test", PATH: "/usr/bin:/bin", LC_ALL: "C", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null", GIT_TERMINAL_PROMPT: "0" } }).trim();
  gitAt(root, "init", "--quiet"); await chmod(join(root, ".git"), 0o700);
  const readFiles = scope?.readFiles ?? { "src/a.ts": "export const factualContext = 7;\n" };
  const writePaths = scope?.writePaths ?? ["src/a.ts"];
  for (const [path, content] of Object.entries(readFiles)) { await mkdir(dirname(join(root, path)), { recursive: true }); await writeFile(join(root, path), content); }
  gitAt(root, "add", "--", ...Object.keys(readFiles)); gitAt(root, "-c", "user.name=Fixture", "-c", "user.email=fixture@pac.test", "commit", "--quiet", "-m", "synthetic baseline");
  const baseline = gitAt(root, "rev-parse", "HEAD"), f = await roadmapFixture(db, label), task = await f.task("pilot", "feature", false);
  const plan = roadmapPlan(); plan.tasks[0].allowedPaths = [...writePaths];
  assert.equal((await f.planWriter.saveDraftRevision({ idempotencyKey: `prep-${label}-plan-000`, taskId: task.taskId, plan })).status, "created");
  const subject = String(BigInt(`0x${randomBytes(6).toString("hex")}`));
  await db.admin.query("insert into auth_identities(user_id,provider,provider_subject,status) values($1,'github',$2,'active')", [f.ownerId, subject]);
  const session = { pacIdentity: { provider: "github", providerSubject: subject } };
  const writer = owner.createRoadmapOwnerCommands({ database: f.database, tenant: f.tenant, identitySource: f.identitySource });
  const base = { projectId: "project-a", taskId: task.taskId };
  assert.equal((await writer.createMilestone({ commandId: "milestone", projectId: "project-a", milestoneId: "m1", title: "Pilot", goal: "Preparation only", priority: 1 })).status, "applied");
  assert.equal((await writer.enroll({ ...base, commandId: "enroll", expectedVersion: 0, milestoneId: "m1", metadata: roadmapMetadata(), dependencyIds: [] })).status, "applied");
  assert.equal((await writer.changeState({ ...base, commandId: "ready", expectedVersion: 1, nextStatus: "ready" })).status, "applied");
  const never = async () => { throw Error("no external port in fixture bootstrap"); };
  // The original BLOCKED Controller only requests approval; it cannot prepare/execute.
  const blocked = controllerCore.createDevelopmentController({ database: f.database, tenant: f.tenant,
    repository: { repository: { id: "repo-a", baseline }, allowedPaths: writePaths }, routingSource: { read: () => null }, contextSource: { prepare: () => null },
    executorPort: { mode: "blocked", prepare: () => null, start: never, observe: never, reconcile: never }, qualityPort: { run: never }, securityPort: { run: never } });
  let approvalTaskVersion = 0;
  for (let i = 0; i < 5; i++) {
    const s = await blocked.inspect("project-a", task.taskId); assert.ok(s);
    const d = await blocked.advanceController({ ...base, commandId: `bootstrap-${i}`, expectedVersion: s.task.version, expectedControllerRevision: s.revision });
    if (d.status === "waiting_owner") { approvalTaskVersion = s.task.version; break; }
  }
  assert.ok(approvalTaskVersion);
  const binding = (await db.admin.query("select approval_request_id::text,binding_fingerprint from roadmap_approval_bindings where workspace_id=$1 and task_key=$2", [f.workspaceId, task.taskId])).rows[0]; assert.ok(binding);
  assert.equal((await approval.createRoadmapOwnerApprovalDecisions({ database: f.database, tenant: f.tenant, identitySource: f.identitySource }).decide({ ...base, commandId: "owner-approve", expectedVersion: approvalTaskVersion,
    approvalRequestId: binding.approval_request_id, bindingFingerprint: binding.binding_fingerprint, decision: "approved" })).status, "applied");
  const approved = await approval.readRoadmapPlanApproval(db.admin, f.tenant, "project-a", task.taskId, binding.approval_request_id, approvalTaskVersion); assert.ok(approved);
  const fileIdentity = async (path: string) => { const s = await lstat(path); return { device: s.dev, inode: s.ino }; };
  const grant: ControllerPreparationGrant = { schemaVersion: 1, status: "active", workspaceId: f.domain, ownerId: f.ownerId, projectId: "project-a", projectTaskId: task.taskId,
    developmentTaskId: "step-1", planId: approved.planId, planRevision: approved.revision, planFingerprint: approved.executionFingerprint, approvalRequestId: binding.approval_request_id, approvalTaskVersion,
    repositoryUrl: "https://github.com/pac/example", repositoryRevision: 0, baseline,
    repository: { workspaceId: f.domain, projectId: "project-a", repositoryId: "repo-a", root, commonDirectory: join(root, ".git"), rootIdentity: await fileIdentity(root), commonIdentity: await fileIdentity(join(root, ".git")), protectedBranches: ["main"] },
    readPaths: Object.keys(readFiles), writePaths: [...writePaths], routing: { candidates: [candidate()], policy: requirement().policy },
    target: { providerId: "openai", modelId: "explicit-test-model", accountId: "account-a" }, financialPolicy: { maximumExposureUsdMicros: 10000, totalExposureUsdMicros: 1000000, reservationTtlMs: 60000 } };
  const storageDirectory = join(scratch, "records"), sandboxRoot = join(scratch, "worktrees"); await mkdir(storageDirectory, { mode: 0o700 }); await mkdir(sandboxRoot, { mode: 0o700 });
  let installed: unknown = grant;
  const settings = { database: f.database, domainWorkspaceId: f.domain, grantSource: { read: () => installed }, storageDirectory, sandboxRoot };
  const createRuntime = (database: WorkflowRuntimeDatabase = f.database) => runtime.createControllerPreparationRuntime({ ...settings, database });
  async function toIntent(r: ReturnType<typeof createRuntime>) {
    for (let i = 0; i < 12; i++) {
      const d = await r.inspect(base, session); assert.ok("state" in d && d.state);
      const ready = d.state.runs.find(x => x.intentFingerprint); if (ready) return { ...base, developmentRunId: ready.developmentRunId, commandId: "prepare-pilot" };
      const result = await r.advanceController({ ...base, commandId: `real-tick-${i}`, expectedVersion: d.state.taskVersion, expectedControllerRevision: d.state.controllerRevision }, session);
      assert.ok(["applied", "replayed"].includes(result.status), JSON.stringify(result));
    }
    assert.fail("real preparation-only Controller did not persist intent");
  }
  return { ...f, task, base, grant, session, settings, root, scratch, baseline, binding, subject, createRuntime, toIntent,
    install(value: unknown) { installed = value; }, gitAt,
    async dispose() { await rm(scratch, { recursive: true, force: true }); } };
}
