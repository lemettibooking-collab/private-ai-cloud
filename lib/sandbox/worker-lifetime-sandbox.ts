import type { TrustedRuntimeProfile } from "../composition/trusted-runtime-profile";
import type { WorkerLifetime } from "../db/worker-lifetime-journal";
import type { SandboxAuthority, SandboxCleanupAuthority, SandboxExecutionSpec } from "../contracts/sandbox-execution";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createSandboxExecutionContract, sandboxForbiddenActions } from "../contracts/sandbox-execution.ts";

/** Internal derivation ONLY inside acknowledged project lifetime admission/current-authority
 * validation. A resolver snapshot alone is never passed to a WorktreePort as authority.
 * Commands are empty: this contract slice can prepare/clean resources, never run local code.
 */
export function admitWorkerSandbox(profile: TrustedRuntimeProfile, lifetimeId: string, workerId: string, now: number) {
  const executionId = `exec-${lifetimeId.slice(0, 40)}`;
  const resources = { wallClockMs: 3600000, cpuMillis: 1000, memoryMiB: 512, diskMiB: 1024, commandMs: 120000, outputBytes: 65536 };
  const readablePaths = [...new Set([...profile.readPaths, ...profile.writePaths])].sort();
  const config = { workspaceId: profile.workspaceId, projects: [{ projectId: profile.projectId, repositoryId: profile.repository.repositoryId, baselines: [profile.baseline], protectedBranches: [...profile.repository.protectedBranches] }],
    grants: [{ executionId, projectId: profile.projectId, policyRef: "worker-lifetime", approvalRef: profile.approvalRequestId, policyRevision: 1, resourceGeneration: profile.authorityGeneration }],
    policy: { id: "worker-lifetime", revision: 1, branchPrefix: "sandbox", readablePaths, writablePaths: [...profile.writePaths], forbiddenPaths: [".git", ".env", "secrets"],
      commands: [], network: { mode: "deny_all" as const, destinations: [] }, resources, ephemeralSecrets: [] } };
  const spec: SandboxExecutionSpec = { schemaVersion: 1, executionId, workspaceId: profile.workspaceId, projectId: profile.projectId,
    repository: { id: profile.repository.repositoryId, baseline: profile.baseline }, checkout: { branch: `sandbox/${executionId}`, worktreeId: executionId, resourceGeneration: profile.authorityGeneration }, mode: "patch_proposal",
    filesystem: { readablePaths, writablePaths: [...profile.writePaths], forbiddenPaths: [".git", ".env", "secrets"], hostAccess: "denied" }, commands: [], forbiddenActions: [...sandboxForbiddenActions],
    network: { mode: "deny_all", destinations: [] }, secrets: { mode: "none", refs: [], inheritEnvironment: false }, resources,
    artifacts: { maxFiles: 20, maxBytes: 1048576, maxLogBytes: 65536, requiredCommandIds: [] }, cleanup: { mode: "always", retainArtifacts: true },
    policyRef: "worker-lifetime", policyRevision: 1, approvalRef: profile.approvalRequestId };
  const contract = createSandboxExecutionContract(config), authority: SandboxAuthority = { workspaceId: profile.workspaceId, projectId: profile.projectId, executionId,
    generation: profile.authorityGeneration, actorId: workerId, active: true, now, expiresAt: now + resources.wallClockMs };
  let d = contract.create({ commandId: "sandbox-create", spec }, authority);
  for (const type of ["admit", "claim"] as const) {
    if (!d.snapshot) throw Error("worker_sandbox_admission_denied");
    d = contract.apply(d.snapshot, { commandId: `sandbox-${type}`, expectedRevision: d.snapshot.revision, fence: d.snapshot.fence, action: { type } }, authority);
  }
  if (!d.snapshot) throw Error("worker_sandbox_admission_denied");
  return { sandboxConfiguration: config, sandbox: d.snapshot };
}
export function workerSandboxAuthority(l: WorkerLifetime, now: number, cleanup = false): SandboxAuthority | SandboxCleanupAuthority {
  const s = l.sandbox, common = { workspaceId: s.spec.workspaceId, projectId: s.spec.projectId, executionId: s.spec.executionId,
    generation: s.authorityGeneration, actorId: l.workerId, now, expiresAt: now + s.spec.resources.wallClockMs };
  return cleanup ? { ...common, worktreeId: s.spec.checkout.worktreeId, resourceGeneration: s.spec.checkout.resourceGeneration, specFingerprint: s.specFingerprint }
    : { ...common, active: true };
}
