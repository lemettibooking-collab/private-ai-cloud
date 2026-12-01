import type { WorkflowRuntimeDatabase } from "../db/workflow-runtime-store";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { exactOwnData, capturedMethod } from "../db/executor-start-transaction.ts";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { createProjectOwnerAccess } from "../projects/project-owner-access.ts";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { readDevelopmentControllerStateInTransaction } from "../db/development-controller-store.ts";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { readLatestRoadmapPlan } from "../db/roadmap-approvals.ts";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { controllerAdmission } from "../roadmap/development-controller-policy.ts";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { evaluateDevelopmentTaskAdmission } from "../contracts/development-task-policy.ts";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { boundedData, freezeDeep } from "../local-handoff/local-handoff-policy.ts";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { isProjectKey } from "../projects/project-registry.ts";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { canonicalGitHubRepository } from "../projects/repository-binding.ts";
// @ts-expect-error Direct Node TypeScript requires the extension.
import { ai044SubscriptionContextPath } from "../executors/ai044-subscription-context.ts";

/** Protected host configuration only. No default profile, registry or request registration.
 * Paths are an independent Owner-installed grant, never copied from a FeaturePlan.
 * Pre-admission only: an already active task is denied by the existing admission contract.
 * This preflight issues no execution/cleanup/start authority and performs no filesystem work.
 */
export type TrustedDevelopmentProfile = Readonly<{
  ownerId: string; projectId: string; repositoryId: string; repositoryUrl: string;
  repositoryRevision: number; baseline: string; allowedPaths: readonly string[];
}>;
const denied = () => Object.freeze({ status: "unavailable" as const, context: null, runtimeDispatchAllowed: false as const });

export function createTrustedDevelopmentPreparation(config: {
  database: WorkflowRuntimeDatabase; domainWorkspaceId: string; profile: TrustedDevelopmentProfile;
}) {
  const p = exactOwnData(freezeDeep(boundedData(config.profile)), ["ownerId", "projectId", "repositoryId", "repositoryUrl", "repositoryRevision", "baseline", "allowedPaths"]);
  if (!p || typeof p.ownerId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u.test(p.ownerId)
    || !isProjectKey(p.projectId) || !isProjectKey(p.repositoryId) || canonicalGitHubRepository(p.repositoryUrl) !== p.repositoryUrl
    || typeof p.baseline !== "string" || !/^[a-f0-9]{40}$/u.test(p.baseline) || !Number.isSafeInteger(p.repositoryRevision) || (p.repositoryRevision as number) < 0
    || !Array.isArray(p.allowedPaths) || !p.allowedPaths.length || p.allowedPaths.length > 32
    || new Set(p.allowedPaths).size !== p.allowedPaths.length) throw Error("invalid_trusted_development_profile");
  const profile = p as unknown as TrustedDevelopmentProfile;
  for (const path of profile.allowedPaths) if (ai044SubscriptionContextPath(path) !== path) throw Error("invalid_trusted_development_profile");
  const connect = capturedMethod(config.database, "connect"), domainWorkspaceId = config.domainWorkspaceId;
  if (!connect || !isProjectKey(domainWorkspaceId)) throw Error("invalid_trusted_development_profile");
  const database: WorkflowRuntimeDatabase = Object.freeze({ connect: () => Reflect.apply(connect, undefined, []) as ReturnType<WorkflowRuntimeDatabase["connect"]> });
  return Object.freeze({
    // Fresh server-authenticated session per call. This is an internal function, not an Action.
    async prepare(input: unknown, session: unknown) {
      const r = exactOwnData(input, ["projectId", "projectTaskId", "developmentTaskId", "planId", "planRevision", "planFingerprint", "taskVersion", "controllerRevision"]);
      if (!r || r.projectId !== profile.projectId || ![r.projectTaskId, r.developmentTaskId, r.planId].every(isProjectKey)
        || !Number.isSafeInteger(r.planRevision) || !Number.isSafeInteger(r.taskVersion) || !Number.isSafeInteger(r.controllerRevision)
        || typeof r.planFingerprint !== "string" || !/^[a-f0-9]{64}$/u.test(r.planFingerprint)) return denied();
      try {
        const access = createProjectOwnerAccess({ database, domainWorkspaceId, session });
        const decision = await access.runActiveShare(profile.projectId, async (client, owner, tenant) => {
          if (owner.userId !== profile.ownerId || owner.project.repository_url !== profile.repositoryUrl
            || Number(owner.project.repository_revision) !== profile.repositoryRevision) throw Error("trusted_profile_unavailable");
          const state = await readDevelopmentControllerStateInTransaction(client, tenant, profile.projectId, r.projectTaskId as string);
          const plan = state.approvedPlan;
          if (!plan || !["approved", "running"].includes(state.task.status) || state.task.version !== r.taskVersion || state.revision !== r.controllerRevision
            || plan.planId !== r.planId || plan.revision !== r.planRevision || plan.executionFingerprint !== r.planFingerprint) throw Error("trusted_profile_unavailable");
          const latest = await readLatestRoadmapPlan(client, tenant, profile.projectId, state.task.taskId);
          if (!latest || latest.planId !== plan.planId || latest.revision !== plan.revision || latest.draftFingerprint !== plan.draftFingerprint) throw Error("trusted_profile_unavailable");
          const admission = controllerAdmission(state, r.developmentTaskId as string, profile.allowedPaths);
          if (!admission || evaluateDevelopmentTaskAdmission(admission).verdict !== "allow") throw Error("trusted_profile_unavailable");
          const task = plan.plan.tasks.find(t => t.id === r.developmentTaskId);
          if (!task) throw Error("trusted_profile_unavailable");
          return freezeDeep({ workspaceId: tenant.workspaceId, projectId: profile.projectId, ownerId: owner.userId,
            projectTaskId: state.task.taskId, developmentTaskId: task.id, taskVersion: state.task.version, controllerRevision: state.revision,
            planId: plan.planId, planRevision: plan.revision, planFingerprint: plan.executionFingerprint, approvalRequestId: plan.approvalRequestId,
            repository: { id: profile.repositoryId, baseline: profile.baseline }, allowedPaths: [...task.allowedPaths],
            preparationOnly: true as const, runtimeDispatchAllowed: false as const });
        });
        return decision.status === "ok" ? Object.freeze({ status: "prepared" as const, context: decision.value, runtimeDispatchAllowed: false as const }) : denied();
      } catch { return denied(); }
    },
  });
}
