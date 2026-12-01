import assert from "node:assert/strict";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
const domain = await import(process.env.PAC_LIFECYCLE_SANDBOX_MODULE ? pathToFileURL(process.env.PAC_LIFECYCLE_SANDBOX_MODULE).href : new URL("../lib/contracts/sandbox-execution.ts", import.meta.url).href) as typeof import("../lib/contracts/sandbox-execution");
test("preparation-only exact-file sandbox can prepare and cancel, and cannot start any local command", () => {
  const resources = { wallClockMs: 300000, cpuMillis: 1000, memoryMiB: 512, diskMiB: 1024, commandMs: 120000, outputBytes: 65536 };
  const repository = { id: "repo-a", baseline: "a".repeat(40) };
  const policy = { id: "policy-a", revision: 1, branchPrefix: "sandbox", readablePaths: ["src/a.ts"], writablePaths: ["src/a.ts"], forbiddenPaths: ["secrets"], commands: [],
    network: { mode: "deny_all", destinations: [] }, resources, ephemeralSecrets: [] };
  const spec = { schemaVersion: 1, executionId: "exec-a", workspaceId: "workspace-a", projectId: "project-a", repository,
    checkout: { branch: "sandbox/exec-a", worktreeId: "exec-a", resourceGeneration: 1 }, mode: "patch_proposal",
    filesystem: { readablePaths: ["src/a.ts"], writablePaths: ["src/a.ts"], forbiddenPaths: ["secrets"], hostAccess: "denied" }, commands: [], forbiddenActions: [...domain.sandboxForbiddenActions],
    network: policy.network, secrets: { mode: "none", refs: [], inheritEnvironment: false }, resources,
    artifacts: { maxFiles: 20, maxBytes: 1048576, maxLogBytes: 65536, requiredCommandIds: [] }, cleanup: { mode: "always", retainArtifacts: true }, policyRef: "policy-a", policyRevision: 1, approvalRef: "approval-a" };
  const c = domain.createSandboxExecutionContract({ workspaceId: "workspace-a", projects: [{ projectId: "project-a", repositoryId: "repo-a", baselines: [repository.baseline], protectedBranches: ["main"] }],
    grants: [{ executionId: "exec-a", projectId: "project-a", policyRef: "policy-a", approvalRef: "approval-a", policyRevision: 1, resourceGeneration: 1 }], policy });
  const a = { workspaceId: "workspace-a", projectId: "project-a", executionId: "exec-a", generation: 1, actorId: "worker-a", active: true, now: 1000, expiresAt: 1000000 };
  let d = c.create({ commandId: "create", spec }, a); assert.equal(d.verdict, "allow"); assert.ok(d.snapshot);
  let s = d.snapshot;
  for (const action of [{ type: "admit" }, { type: "claim" }, { type: "prepare" }, { type: "ready", evidence: { id: "ready", sha256: "b".repeat(64), sizeBytes: 1 } }]) {
    d = c.apply(s, { commandId: `step-${s.revision}`, expectedRevision: s.revision, fence: s.fence, action }, a); assert.ok(d.snapshot); s = d.snapshot;
  }
  for (const action of [{ type: "start" }, { type: "start_command", requestId: "one", commandPolicyId: "injected" }]) assert.equal(c.apply(s, { commandId: "bad", expectedRevision: s.revision, fence: s.fence, action }, a).verdict, "deny");
  assert.equal(c.apply(s, { commandId: "stop", expectedRevision: s.revision, fence: s.fence, action: { type: "cancel" } }, a).verdict, "allow");
  assert.equal(d.runtimeDispatchAllowed, false);
});
