import { lstat, readdir, realpath } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { WorkflowRuntimeDatabase } from "../db/workflow-runtime-store";
import type { WorktreeRepository } from "../sandbox/worktree-port";
// @ts-expect-error Direct Node TypeScript requires extension.
import { capturedMethod, exactOwnData } from "../db/executor-start-transaction.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { boundedData, freezeDeep } from "../local-handoff/local-handoff-policy.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createProjectOwnerAccess } from "../projects/project-owner-access.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { readDevelopmentControllerStateInTransaction } from "../db/development-controller-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockExecutorAuthority, executorAuthorityMatches } from "../db/executor-current-authority-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { deriveExecutorAuthorityFacts } from "../executors/executor-current-authority.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { directory, sameFile, validateRepository, verifyBaseline } from "../sandbox/git-worktree-driver.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { canonicalGitHubRepository } from "../projects/repository-binding.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { isProjectKey } from "../projects/project-registry.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { repositoryPathContains } from "../contracts/development-task-policy.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { ai044SubscriptionContextPath, ai044SubscriptionOwnData } from "../executors/ai044-subscription-context.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createAI044SubscriptionGitObjectReader } from "../executors/ai044-subscription-git-context.ts";

export type TrustedRuntimeProfile = Readonly<{
  schemaVersion: 1; status: "active"; workspaceId: string; ownerId: string; projectId: string;
  repositoryUrl: string; repositoryRevision: number; repository: WorktreeRepository; baseline: string;
  readPaths: readonly string[]; writePaths: readonly string[];
  projectTaskId: string; planId: string; planRevision: number; planFingerprint: string; approvalRequestId: string;
  developmentRunId: string; attemptNumber: number; authorityGeneration: number; intentFingerprint: string;
}>;
export type TrustedRuntimeProfileSource = Readonly<{ read(): Promise<unknown> | unknown }>;
const fields = ["schemaVersion", "status", "workspaceId", "ownerId", "projectId", "repositoryUrl", "repositoryRevision", "repository", "baseline", "readPaths", "writePaths", "projectTaskId", "planId", "planRevision", "planFingerprint", "approvalRequestId", "developmentRunId", "attemptNumber", "authorityGeneration", "intentFingerprint"];
const hash = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{64}$/u.test(v);
const uuid = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u.test(v);
const positive = (v: unknown) => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= 1000000;
const deny = () => Object.freeze({ status: "denied" as const, profile: null, binding: null, runtimeDispatchAllowed: false as const });
function parse(raw: unknown): TrustedRuntimeProfile {
  const p = exactOwnData(freezeDeep(boundedData(raw)), fields);
  if (!p || p.schemaVersion !== 1 || p.status !== "active" || ![p.workspaceId, p.projectId, p.projectTaskId, p.planId, p.developmentRunId].every(isProjectKey)
    || !uuid(p.ownerId) || !uuid(p.approvalRequestId) || ![p.planRevision, p.attemptNumber, p.authorityGeneration].every(positive)
    || (p.attemptNumber as number) > 3 || !hash(p.planFingerprint) || !hash(p.intentFingerprint)
    || typeof p.baseline !== "string" || !/^[a-f0-9]{40}$/u.test(p.baseline)
    || !Number.isSafeInteger(p.repositoryRevision) || (p.repositoryRevision as number) < 0
    || typeof p.repositoryUrl !== "string" || canonicalGitHubRepository(p.repositoryUrl) !== p.repositoryUrl) throw Error("trusted_profile_unavailable");
  const repository = exactOwnData(p.repository, ["workspaceId", "projectId", "repositoryId", "root", "commonDirectory", "rootIdentity", "commonIdentity", "protectedBranches"]);
  if (!repository || repository.workspaceId !== p.workspaceId || repository.projectId !== p.projectId || !isProjectKey(repository.repositoryId)
    || typeof repository.root !== "string" || repository.commonDirectory !== join(repository.root, ".git")
    || !Array.isArray(repository.protectedBranches) || !repository.protectedBranches.length || !repository.protectedBranches.every(isProjectKey)) throw Error("trusted_profile_unavailable");
  for (const identity of [repository.rootIdentity, repository.commonIdentity]) {
    const i = exactOwnData(identity, ["device", "inode"]);
    if (!i || !Number.isSafeInteger(i.device) || !Number.isSafeInteger(i.inode) || (i.device as number) < 0 || (i.inode as number) < 1) throw Error("trusted_profile_unavailable");
  }
  for (const paths of [p.readPaths, p.writePaths]) {
    if (!Array.isArray(paths) || !paths.length || paths.length > 20 || new Set(paths).size !== paths.length) throw Error("trusted_profile_unavailable");
    for (const path of paths) if (ai044SubscriptionContextPath(path) !== path) throw Error("trusted_profile_unavailable");
  }
  return p as unknown as TrustedRuntimeProfile;
}

/** Metadata-only inventory: never reads secret contents or executes repository code.
 * Conservative first profile: private, clean-of-secret-names, symlink-free standalone checkout.
 * This validates a protected source, not an OS sandbox or permission to expose root to a process.
 */
export async function verifyTrustedRuntimeProfilePhysical(profile: TrustedRuntimeProfile) {
  const r = profile.repository;
  for (const path of [r.root, r.commonDirectory]) {
    const s = await lstat(path);
    if (s.uid !== process.getuid?.() || (s.mode & 0o077) !== 0 || await realpath(path) !== path) throw Error("trusted_profile_unavailable");
  }
  await validateRepository(r); await verifyBaseline(r, profile.baseline);
  let count = 0;
  async function inventory(path: string, depth: number) {
    if (depth > 32) throw Error("trusted_profile_unavailable");
    for (const entry of await readdir(path, { withFileTypes: true })) {
      if (++count > 4096) throw Error("trusted_profile_unavailable");
      if (path === r.root && entry.name === ".git") continue;
      if (entry.isSymbolicLink() || /^(?:\.env(?:\..*)?|\.ssh|\.aws|\.codex|\.gnupg|\.npmrc|\.netrc|credentials?|secrets?|id_rsa|id_ed25519)$/iu.test(entry.name)
        || /\.(?:pem|p12|pfx)$/iu.test(entry.name)) throw Error("trusted_profile_unavailable");
      const full = join(path, entry.name), stat = await lstat(full);
      if (stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile()) || (stat.isFile() && stat.nlink !== 1)) throw Error("trusted_profile_unavailable");
      if (stat.isDirectory()) await inventory(full, depth + 1);
    }
  }
  await inventory(r.root, 0);
  const reader = createAI044SubscriptionGitObjectReader({ repositoryRoot: r.root, repositoryId: r.repositoryId });
  // Exact file grants only for this initial profile; directory/tree/submodule/symlink grants deny.
  for (const path of new Set([...profile.readPaths, ...profile.writePaths])) {
    const object = await reader.readExactObject({ repositoryId: r.repositoryId, baseline: profile.baseline, path });
    const kind = Object.getOwnPropertyDescriptor(object as object, "kind")?.value;
    if (kind !== "blob" && !(kind === "absent" && profile.writePaths.includes(path) && !profile.readPaths.includes(path))) throw Error("trusted_profile_unavailable");
  }
  if (!sameFile(await directory(r.root), r.rootIdentity) || !sameFile(await directory(r.commonDirectory), r.commonIdentity)) throw Error("trusted_profile_unavailable");
}

/** No installed/default grant. Protected source is re-read before AND after physical inspection.
 * Request accepts selectors only. Result conveys verified facts, never worker/start authority.
 * Existing DB writers do not join a filesystem lease: consumers MUST revalidate at their fence.
 */
export function createTrustedRuntimeProfileResolver(config: {
  database: WorkflowRuntimeDatabase; domainWorkspaceId: string; profileSource?: TrustedRuntimeProfileSource;
}) {
  const read = capturedMethod(config.profileSource, "read");
  const domainWorkspaceId = config.domainWorkspaceId;
  const connect = capturedMethod(config.database, "connect");
  if (!connect || !isProjectKey(domainWorkspaceId)) throw Error("invalid_runtime_profile_configuration");
  const database: WorkflowRuntimeDatabase = Object.freeze({ connect: () => Reflect.apply(connect, undefined, []) as ReturnType<WorkflowRuntimeDatabase["connect"]> });
  return Object.freeze({ async resolve(input: unknown, session: unknown) {
    try {
      const request = ai044SubscriptionOwnData(input, ["projectId", "projectTaskId", "developmentRunId"]);
      if (![request.projectId, request.projectTaskId, request.developmentRunId].every(isProjectKey) || !read || !session) return deny();
      const profile = parse(await Reflect.apply(read, undefined, []));
      if (profile.workspaceId !== domainWorkspaceId || request.projectId !== profile.projectId || request.projectTaskId !== profile.projectTaskId || request.developmentRunId !== profile.developmentRunId) return deny();
      const access = createProjectOwnerAccess({ database, domainWorkspaceId, session });
      async function current() {
        return access.runActiveShare(profile.projectId, async (client, owner, tenant) => {
          if (owner.userId !== profile.ownerId || owner.project.repository_url !== profile.repositoryUrl || Number(owner.project.repository_revision) !== profile.repositoryRevision) throw Error("trusted_profile_unavailable");
          const s = await readDevelopmentControllerStateInTransaction(client, tenant, profile.projectId, profile.projectTaskId);
          const p = s.approvedPlan, run = s.runs.find(r => r.run.id === profile.developmentRunId);
          if (s.task.status !== "running" || !p || p.planId !== profile.planId || p.revision !== profile.planRevision || p.executionFingerprint !== profile.planFingerprint
            || p.approvalRequestId !== profile.approvalRequestId || !run || run.run.status !== "implementing" || run.run.currentAttemptNumber !== profile.attemptNumber) throw Error("trusted_profile_unavailable");
          const intent = s.attempts.find(i => i.developmentRunId === profile.developmentRunId && i.attemptNumber === profile.attemptNumber);
          if (!intent || intent.intentFingerprint !== profile.intentFingerprint) throw Error("trusted_profile_unavailable");
          const c = intent.configuration as { repository: { id: string; baseline: string }; developmentRun: unknown; admission: { plan: unknown }; readContextPaths?: readonly string[] };
          if ((Object.hasOwn(c, "readContextPaths") && !isDeepStrictEqual(c.readContextPaths, profile.readPaths))
            || c.repository.id !== profile.repository.repositoryId || c.repository.baseline !== profile.baseline
            || intent.runRevision !== run.revision || !isDeepStrictEqual(c.developmentRun, run.run) || !isDeepStrictEqual(c.admission.plan, p.plan)
            || run.run.admittedAllowedPaths.some(path => !profile.writePaths.some(grant => repositoryPathContains(grant, path)))) throw Error("trusted_profile_unavailable");
          const facts = deriveExecutorAuthorityFacts(c), authority = await lockExecutorAuthority(client, tenant.workspaceDatabaseId, profile.developmentRunId);
          if (!authority || authority.status !== "active" || authority.generation !== profile.authorityGeneration || !executorAuthorityMatches(authority, profile.projectId, facts)) throw Error("trusted_profile_unavailable");
          return freezeDeep({ workspaceId: tenant.workspaceId, projectId: profile.projectId, projectTaskId: profile.projectTaskId,
            developmentRunId: profile.developmentRunId, taskId: run.run.taskId, taskVersion: s.task.version, controllerRevision: s.revision,
            runRevision: run.revision, runFingerprint: run.fingerprint, authorityGeneration: authority.generation,
            intentFingerprint: intent.intentFingerprint, planId: p.planId, planRevision: p.revision, planFingerprint: p.executionFingerprint });
        });
      }
      const before = await current(); if (before.status !== "ok") return deny();
      await verifyTrustedRuntimeProfilePhysical(profile); // No open transaction or held pooled session here.
      const latest = parse(await Reflect.apply(read, undefined, []));
      if (JSON.stringify(latest) !== JSON.stringify(profile)) return deny();
      const after = await current();
      if (after.status !== "ok" || JSON.stringify(after.value) !== JSON.stringify(before.value)) return deny();
      return freezeDeep({ status: "resolved" as const, profile, binding: after.value, runtimeDispatchAllowed: false as const });
    } catch { return deny(); }
  } });
}
