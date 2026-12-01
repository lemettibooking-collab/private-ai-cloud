import type { WorkflowRuntimeDatabase, WorkflowRuntimeSqlClient } from "../db/workflow-runtime-store";
import type { ResolvedWorkflowRuntimeTenant } from "../db/workflow-runtime-tenant";
import type { WorktreeRepository } from "../sandbox/worktree-port";
import type { ExecutorRouteCandidate } from "../executors/executor-router";
import type { ExecutorTarget } from "../executors/executor-start-boundary";
import type { ExecutorFinancialPolicy } from "../db/executor-start-store";
import { join } from "node:path";
// @ts-expect-error Direct Node TypeScript requires extension.
import { exactOwnData, capturedMethod } from "../db/executor-start-transaction.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { freezeDeep, boundedData } from "../local-handoff/local-handoff-policy.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { isProjectKey } from "../projects/project-registry.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { canonicalGitHubRepository } from "../projects/repository-binding.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { ai044SubscriptionContextPath } from "../executors/ai044-subscription-context.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { normalizeExecutorTarget } from "../executors/executor-start-boundary.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { snapshotProjectSession, lockProjectOwner } from "../projects/project-owner-access.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockRoadmapProject } from "../db/roadmap-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { readRoadmapPlanApproval } from "../db/roadmap-approvals.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFingerprint } from "../roadmap/roadmap-contract.ts";

/** Protected pre-intent grant. No approved status/run/intent/generation is supplied here:
 * approval is read from existing DB decisions; execution identity comes from Controller CAS.
 * No default grant, public registration API or mutable global registry.
 */
export type ControllerPreparationGrant = Readonly<{
  schemaVersion: 1; status: "active"; workspaceId: string; ownerId: string; projectId: string; projectTaskId: string;
  developmentTaskId: string; planId: string; planRevision: number; planFingerprint: string;
  approvalRequestId: string; approvalTaskVersion: number;
  repositoryUrl: string; repositoryRevision: number; repository: WorktreeRepository; baseline: string;
  readPaths: readonly string[]; writePaths: readonly string[];
  routing: Readonly<{ candidates: readonly ExecutorRouteCandidate[]; policy: unknown }>;
  target: ExecutorTarget; financialPolicy: ExecutorFinancialPolicy;
}>;
export type ControllerPreparationGrantSource = Readonly<{ read(): unknown }>;
const uuid = (v: unknown) => typeof v === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u.test(v);
const positive = (v: unknown) => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= 1000000;
export function requirePreparation(value: unknown): asserts value { if (!value) throw Error("controller_preparation_denied"); }
export function captureControllerPreparationGrant(source: ControllerPreparationGrantSource | undefined): ControllerPreparationGrant {
  const read = capturedMethod(source, "read"); requirePreparation(read);
  const p = exactOwnData(freezeDeep(boundedData(Reflect.apply(read, undefined, []))), ["schemaVersion", "status", "workspaceId", "ownerId", "projectId", "projectTaskId", "developmentTaskId", "planId", "planRevision", "planFingerprint", "approvalRequestId", "approvalTaskVersion", "repositoryUrl", "repositoryRevision", "repository", "baseline", "readPaths", "writePaths", "routing", "target", "financialPolicy"]);
  requirePreparation(p && p.schemaVersion === 1 && p.status === "active" && [p.workspaceId, p.projectId, p.projectTaskId, p.developmentTaskId, p.planId].every(isProjectKey)
    && uuid(p.ownerId) && uuid(p.approvalRequestId) && positive(p.planRevision) && positive(p.approvalTaskVersion)
    && typeof p.planFingerprint === "string" && /^[a-f0-9]{64}$/u.test(p.planFingerprint)
    && canonicalGitHubRepository(p.repositoryUrl) === p.repositoryUrl && typeof p.repositoryUrl === "string"
    && Number.isSafeInteger(p.repositoryRevision) && (p.repositoryRevision as number) >= 0
    && typeof p.baseline === "string" && /^[a-f0-9]{40}$/u.test(p.baseline));
  const repository = exactOwnData(p.repository, ["workspaceId", "projectId", "repositoryId", "root", "commonDirectory", "rootIdentity", "commonIdentity", "protectedBranches"]);
  requirePreparation(repository && repository.workspaceId === p.workspaceId && repository.projectId === p.projectId && isProjectKey(repository.repositoryId)
    && typeof repository.root === "string" && repository.commonDirectory === join(repository.root, ".git"));
  for (const paths of [p.readPaths, p.writePaths]) {
    requirePreparation(Array.isArray(paths) && paths.length > 0 && paths.length <= 8 && new Set(paths).size === paths.length);
    for (const path of paths) requirePreparation(ai044SubscriptionContextPath(path) === path);
  }
  const routing = exactOwnData(p.routing, ["candidates", "policy"]), financial = exactOwnData(p.financialPolicy, ["maximumExposureUsdMicros", "totalExposureUsdMicros", "reservationTtlMs"]);
  requirePreparation(routing && Array.isArray(routing.candidates) && routing.candidates.length > 0 && routing.candidates.length <= 16);
  requirePreparation(financial && [financial.maximumExposureUsdMicros, financial.totalExposureUsdMicros].every(v => Number.isSafeInteger(v) && (v as number) >= 10000 && (v as number) <= 1000000000)
    && (financial.maximumExposureUsdMicros as number) <= (financial.totalExposureUsdMicros as number)
    && Number.isSafeInteger(financial.reservationTtlMs) && (financial.reservationTtlMs as number) > 0 && (financial.reservationTtlMs as number) <= 60000);
  const target = normalizeExecutorTarget(p.target); requirePreparation(target.providerId === "openai");
  return freezeDeep({ ...p, target }) as unknown as ControllerPreparationGrant;
}

/** Wrap the existing DB contract rather than duplicating Controller transitions. Each real
 * Controller/authority transaction locks the fresh authenticated Owner and rechecks original
 * approved plan/source under the same project guard before any domain read/write. No second
 * connection or physical/provider work occurs in a transaction. COMMIT checks source again.
 */
export function createPreparationAuthorizedDatabase(database: WorkflowRuntimeDatabase, tenant: ResolvedWorkflowRuntimeTenant,
  grant: ControllerPreparationGrant, source: ControllerPreparationGrantSource | undefined, session: unknown): WorkflowRuntimeDatabase {
  const snapshot = snapshotProjectSession(session); requirePreparation(snapshot && tenant.workspaceId === grant.workspaceId);
  const digest = roadmapFingerprint(grant);
  const sourceCurrent = () => requirePreparation(roadmapFingerprint(captureControllerPreparationGrant(source)) === digest);
  return Object.freeze({ async connect() {
    const client = await database.connect(); let transaction = false;
    const wrapped: WorkflowRuntimeSqlClient = {
      async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
        const statement = sql.replace(/\/\*[\s\S]*?\*\//gu, "").trim().toLowerCase();
        if (statement === "begin") {
          const result = await client.query<Row>(sql, values); transaction = true;
          sourceCurrent(); await lockProjectOwner(client, tenant, grant.ownerId, snapshot.pacIdentity);
          await lockRoadmapProject(client, tenant, grant.projectId);
          const project = await client.query("select repository_url,repository_revision from projects where workspace_id=$1 and project_key=$2", [tenant.workspaceDatabaseId, grant.projectId]);
          requirePreparation(project.rowCount === 1 && project.rows[0].repository_url === grant.repositoryUrl && Number(project.rows[0].repository_revision) === grant.repositoryRevision);
          const plan = await readRoadmapPlanApproval(client, tenant, grant.projectId, grant.projectTaskId, grant.approvalRequestId, grant.approvalTaskVersion);
          requirePreparation(plan && plan.planId === grant.planId && plan.revision === grant.planRevision && plan.executionFingerprint === grant.planFingerprint);
          return result;
        }
        requirePreparation(transaction);
        if (statement === "commit") sourceCurrent();
        const result = await client.query<Row>(sql, values);
        if (statement === "commit" || statement === "rollback") transaction = false;
        return result;
      },
      release(destroy = false) { client.release(destroy || transaction); },
    }; return wrapped;
  } });
}
