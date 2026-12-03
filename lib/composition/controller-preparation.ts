import { lstat } from "node:fs/promises";
import { join } from "node:path";
import type { WorkflowRuntimeDatabase, WorkflowRuntimeSqlClient } from "../db/workflow-runtime-store";
import type { DevelopmentControllerState } from "../db/development-controller-store";
import type { ResolvedWorkflowRuntimeTenant } from "../db/workflow-runtime-tenant";
import type { NormalizedExecutorInvocation, ExecutorAdapterConfiguration } from "../contracts/executor-adapter";
import type { ControllerPreparationGrantSource, ControllerPreparationGrant } from "./controller-preparation-grant";
import type { TrustedRuntimeProfile } from "./trusted-runtime-profile";
// @ts-expect-error Direct Node TypeScript requires extension.
import { captureControllerPreparationGrant, createPreparationAuthorizedDatabase, requirePreparation as fact } from "./controller-preparation-grant.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { exactOwnData, inTransaction } from "../db/executor-start-transaction.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { snapshotProjectSession } from "../projects/project-owner-access.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createPostgresWorkflowRuntimeTenantResolver } from "../db/workflow-runtime-tenant.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createDevelopmentController } from "../roadmap/development-controller.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { readDevelopmentControllerStateInTransaction } from "../db/development-controller-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createPostgresExecutorCurrentAuthorityStore, lockExecutorAuthority, executorAuthorityMatches } from "../db/executor-current-authority-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createPostgresExecutorStartStore } from "../db/executor-start-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { executorControllerExecutionPolicy, lockExecutorControllerBinding } from "../db/executor-controller-binding.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { deriveExecutorAuthorityFacts } from "../executors/executor-current-authority.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createOpenAIAgentsRequestPolicy } from "../executors/openai-agents-request.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { prepareExecutorProviderRequest } from "../executors/executor-provider-request.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createExecutorAdapterContract } from "../contracts/executor-adapter.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createAI044SubscriptionContextSource } from "../executors/ai044-subscription-context.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createAI044SubscriptionGitObjectReader } from "../executors/ai044-subscription-git-context.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { validateRepository, verifyBaseline, verifyWorktree, directory, sameFile } from "../sandbox/git-worktree-driver.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createLocalSingleWorkerWorktreeStorage } from "../sandbox/single-worker-worktree-storage.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { repositoryPathContains } from "../contracts/development-task-policy.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createSingleWorkerLifecycle } from "./single-worker-lifecycle.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createTrustedRuntimeProfileResolver } from "./trusted-runtime-profile.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { readWorkerJournal } from "../db/worker-lifetime-journal.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { replayRoadmapOwnerCommand, recordRoadmapOwnerCommand } from "../roadmap/roadmap-owner-commands.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFingerprint } from "../roadmap/roadmap-contract.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { freezeDeep } from "../local-handoff/local-handoff-policy.ts";

type Settings = { database: WorkflowRuntimeDatabase; domainWorkspaceId: string; grantSource?: ControllerPreparationGrantSource; storageDirectory: string; sandboxRoot: string };
const denied = () => Object.freeze({ status: "blocked" as const, runtimeDispatchAllowed: false as const });
const command = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9][a-z0-9._-]{0,39}$/u.test(v);
const summary = (s: DevelopmentControllerState | null) => s ? freezeDeep({ projectId: s.task.projectId, taskId: s.task.taskId,
  taskStatus: s.task.status, taskVersion: s.task.version, controllerRevision: s.revision,
  runs: s.runs.map(r => ({ developmentRunId: r.run.id, developmentTaskId: r.run.taskId, attemptNumber: r.run.currentAttemptNumber, runRevision: r.revision,
    intentFingerprint: s.attempts.find(a => a.developmentRunId === r.run.id && a.attemptNumber === r.run.currentAttemptNumber)?.intentFingerprint ?? null })) }) : null;

/** One internal preparation slice per factory. Process-local caching merely preserves the
 * facade's worker identity; PostgreSQL remains sole lifetime ownership authority. Restart
 * cannot claim/resume an old worker. No provider, SDK, credential, reserve/bind/start issuer.
 */
export function createControllerPreparationRuntime(settings: Settings, onPrepared?: (frame: ControllerPreparedFrame) => void) {
  let lifetime: { profileFingerprint: string; source: { read(): TrustedRuntimeProfile | null }; facade: Promise<Awaited<ReturnType<typeof createSingleWorkerLifecycle>>> } | null = null;
  const policy = createOpenAIAgentsRequestPolicy();
  const current = (g: ControllerPreparationGrant) => fact(roadmapFingerprint(captureControllerPreparationGrant(settings.grantSource)) === roadmapFingerprint(g));
  async function replayPreparation(c: WorkflowRuntimeSqlClient, tenant: ResolvedWorkflowRuntimeTenant, key: string, digest: string,
    result: Readonly<Record<string, unknown>>, eventType: string) {
    const old = await replayRoadmapOwnerCommand(c, tenant, key, digest); if (!old) return false;
    // Existing helper reports transport replay status, not the stored boundary's status.
    fact(old.status === "replayed" && roadmapFingerprint({ ...old, status: result.status }) === roadmapFingerprint(result));
    const audit = await c.query("select metadata from audit_events where workspace_id=$1 and event_type=$2 and metadata->>'commandId'=$3 limit 2", [tenant.workspaceDatabaseId, eventType, result.commandId]);
    fact(audit.rowCount === 1 && roadmapFingerprint(audit.rows[0].metadata) === roadmapFingerprint(result)); return true;
  }
  async function scope(input: unknown, session: unknown, kind: "inspect" | "advance" | "prepare") {
    fact(snapshotProjectSession(session));
    const g = captureControllerPreparationGrant(settings.grantSource); fact(g.workspaceId === settings.domainWorkspaceId);
    const keys = kind === "advance" ? ["projectId", "taskId", "commandId", "expectedVersion", "expectedControllerRevision"] : kind === "prepare" ? ["projectId", "taskId", "developmentRunId", "commandId"] : ["projectId", "taskId"];
    const r = exactOwnData(input, keys); fact(r && r.projectId === g.projectId && r.taskId === g.projectTaskId && (kind === "inspect" || command(r.commandId)));
    const tenant = await createPostgresWorkflowRuntimeTenantResolver(settings.database).resolve(settings.domainWorkspaceId); fact(tenant);
    const database = createPreparationAuthorizedDatabase(settings.database, tenant, g, settings.grantSource, session);
    return { g, r, tenant, database };
  }
  function matching(s: DevelopmentControllerState, g: ControllerPreparationGrant) {
    fact(s.task.projectId === g.projectId && s.task.taskId === g.projectTaskId);
    if (s.approvedPlan) fact(s.approvedPlan.planId === g.planId && s.approvedPlan.revision === g.planRevision && s.approvedPlan.executionFingerprint === g.planFingerprint && s.approvedPlan.approvalRequestId === g.approvalRequestId);
  }
  async function context(raw: unknown, g: ControllerPreparationGrant) {
    const r = exactOwnData(raw, ["projectId", "taskId", "configuration"]); fact(r && r.projectId === g.projectId && r.taskId === g.projectTaskId);
    const c = r.configuration as ExecutorAdapterConfiguration, run = c.developmentRun;
    fact(c.repository.id === g.repository.repositoryId && c.repository.baseline === g.baseline && run.taskId === g.developmentTaskId && run.planId === g.planId
      && run.admittedAllowedPaths.every(p => g.writePaths.some(grant => repositoryPathContains(grant, p)))
      && (Object.hasOwn(c, "readContextPaths")
        ? roadmapFingerprint(c.readContextPaths) === roadmapFingerprint(g.readPaths)
        : g.readPaths.every(p => run.admittedAllowedPaths.some(grant => repositoryPathContains(grant, p)))));
    current(g);
    for (const path of [g.repository.root, g.repository.commonDirectory]) {
      const stat = await lstat(path); fact(stat.uid === process.getuid?.() && (stat.mode & 0o077) === 0);
    }
    await validateRepository(g.repository); await verifyBaseline(g.repository, g.baseline);
    const source = createAI044SubscriptionContextSource(createAI044SubscriptionGitObjectReader({ repositoryRoot: g.repository.root, repositoryId: g.repository.repositoryId }));
    const d = await source.prepare({ repository: c.repository, projectTaskId: g.projectTaskId, planId: g.planId, planRevision: g.planRevision, planFingerprint: g.planFingerprint,
      taskId: run.taskId, attempt: { developmentRunId: run.id, number: run.currentAttemptNumber, kind: run.currentAttemptNumber === 1 ? "initial" : "corrective" },
      allowedWritePaths: [...run.admittedAllowedPaths], readContextPaths: [...g.readPaths] }, g.readPaths);
    fact(d.context); current(g);
    return freezeDeep({ files: d.context.files.flatMap(f => f.kind === "blob" ? [{ path: f.path, content: f.text }] : []) });
  }
  function controller(database: WorkflowRuntimeDatabase, tenant: ResolvedWorkflowRuntimeTenant, g: ControllerPreparationGrant) {
    const never = async () => { throw Error("preparation_only_external_operation_denied"); };
    return createDevelopmentController({ database, tenant, repository: { repository: { id: g.repository.repositoryId, baseline: g.baseline }, allowedPaths: g.writePaths, readContextPaths: g.readPaths },
      routingSource: Object.freeze({ read: () => { current(g); return g.routing; } }), contextSource: Object.freeze({ prepare: (raw: unknown) => context(raw, g) }),
      executorPort: Object.freeze({ mode: "preparation_only", prepare(raw: unknown) {
        const r = exactOwnData(raw, ["configuration", "invocation", "route", "context"]); fact(r); current(g);
        const route = r.route as { decision: { selectedRoute: { providerId: string } | null } }; fact(route.decision.selectedRoute?.providerId === "openai");
        return executorControllerExecutionPolicy(r.configuration, r.invocation, r.context, policy, g.target, g.financialPolicy, tenant.workspaceDatabaseId);
      }, start: never, observe: never, reconcile: never }), qualityPort: Object.freeze({ run: never }), securityPort: Object.freeze({ run: never }) });
  }
  return Object.freeze({
    runtimeDispatchAllowed: false as const,
    async inspect(input: unknown, session: unknown) {
      try { const { g, tenant, database } = await scope(input, session, "inspect"); const s = await controller(database, tenant, g).inspect(g.projectId, g.projectTaskId); fact(s); matching(s, g); return { status: "observed" as const, state: summary(s), runtimeDispatchAllowed: false as const }; }
      catch { return denied(); }
    },
    async advanceController(input: unknown, session: unknown) {
      try {
        const { g, r, tenant, database } = await scope(input, session, "advance");
        const d = await controller(database, tenant, g).advanceController(r); if (d.state) matching(d.state, g);
        return Object.freeze({ status: d.status, action: d.action, state: summary(d.state), runtimeDispatchAllowed: false as const });
      } catch { return denied(); }
    },
    async prepareExecution(input: unknown, session: unknown) {
      try {
        const { g, r, tenant, database } = await scope(input, session, "prepare");
        const state = await inTransaction(database, c => readDevelopmentControllerStateInTransaction(c, tenant, g.projectId, g.projectTaskId)); matching(state, g);
        const run = state.runs.find(x => x.run.id === r.developmentRunId), intent = state.attempts.find(x => x.developmentRunId === r.developmentRunId && x.attemptNumber === run?.run.currentAttemptNumber);
        fact(state.approvedPlan && run && run.run.taskId === g.developmentTaskId && run.run.status === "implementing" && intent);
        const configuration = intent.configuration as ExecutorAdapterConfiguration, invocation = createExecutorAdapterContract(configuration).adapter?.validateInvocation(intent.invocation).normalizedInvocation; fact(invocation);
        const factualContext = await context({ projectId: g.projectId, taskId: g.projectTaskId, configuration }, g);
        const executionPolicy = executorControllerExecutionPolicy(configuration, intent.invocation, factualContext, policy, g.target, g.financialPolicy, tenant.workspaceDatabaseId);
        fact(roadmapFingerprint(factualContext) === intent.contextFingerprint && executionPolicy && roadmapFingerprint(executionPolicy) === intent.executionPolicyFingerprint);
        const key = (stage: string) => `np-${stage}-${roadmapFingerprint([r.commandId]).slice(0, 28)}`;
        // Bind the caller's command BEFORE authority/resource effects. Changing the selected
        // task, run or protected source with the same key conflicts even after process restart.
        await inTransaction(database, async c => {
          const digest = roadmapFingerprint(["controller-preparation-admission.v1", r, roadmapFingerprint(g), intent.intentFingerprint]);
          const admission = { status: "preparation_admitted", commandId: r.commandId, projectId: g.projectId, taskId: g.projectTaskId, developmentRunId: run.run.id,
            attemptNumber: run.run.currentAttemptNumber, intentFingerprint: intent.intentFingerprint, grantFingerprint: roadmapFingerprint(g) };
          if (await replayPreparation(c, tenant, key("admit"), digest, admission, "development.preparation_admitted")) return;
          await recordRoadmapOwnerCommand(c, tenant, key("admit"), digest, admission);
          const audit = await c.query(`insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata)
            select $1,$2,'development.preparation_admitted','project',id,$4::jsonb from projects where workspace_id=$1 and project_key=$3 returning id`,
          [tenant.workspaceDatabaseId, g.ownerId, g.projectId, JSON.stringify(admission)]); fact(audit.rowCount === 1);
        });
        const authority = await createPostgresExecutorCurrentAuthorityStore({ database, tenant, projectId: g.projectId, configuration: intent.configuration,
          controllerBinding: { projectTaskId: g.projectTaskId, intentFingerprint: intent.intentFingerprint } }).registerCurrentAuthority();
        fact(authority.verdict === "allow" && authority.snapshot?.status === "active");
        const p: TrustedRuntimeProfile = freezeDeep({ schemaVersion: 1, status: "active", workspaceId: g.workspaceId, ownerId: g.ownerId, projectId: g.projectId,
          repositoryUrl: g.repositoryUrl, repositoryRevision: g.repositoryRevision, repository: g.repository, baseline: g.baseline, readPaths: g.readPaths, writePaths: [...run.run.admittedAllowedPaths],
          projectTaskId: g.projectTaskId, planId: state.approvedPlan.planId, planRevision: state.approvedPlan.revision, planFingerprint: state.approvedPlan.executionFingerprint,
          approvalRequestId: state.approvedPlan.approvalRequestId, developmentRunId: run.run.id, attemptNumber: run.run.currentAttemptNumber,
          authorityGeneration: authority.snapshot.generation, intentFingerprint: intent.intentFingerprint });
        const source = { read: () => { current(g); return p; } };
        const resolved = await createTrustedRuntimeProfileResolver({ database: settings.database, domainWorkspaceId: settings.domainWorkspaceId, profileSource: source }).resolve({ projectId: g.projectId, projectTaskId: g.projectTaskId, developmentRunId: run.run.id }, session);
        fact(resolved.status === "resolved");
        const profileFingerprint = roadmapFingerprint(p);
        if (!lifetime) lifetime = { profileFingerprint, source, facade: createSingleWorkerLifecycle({ database: settings.database, domainWorkspaceId: settings.domainWorkspaceId,
          profileSource: source, storageDirectory: settings.storageDirectory, sandboxRoot: settings.sandboxRoot }) };
        fact(lifetime.profileFingerprint === profileFingerprint); current(g);
        const facade = await lifetime.facade, digest = roadmapFingerprint(["controller-preparation.v1", r, profileFingerprint]);
        const claim = await facade.claim({ projectId: g.projectId, projectTaskId: g.projectTaskId, developmentRunId: run.run.id, commandId: key("claim") }, session); fact(claim.lifetimeId);
        const prepared = await facade.prepare({ projectId: g.projectId, lifetimeId: claim.lifetimeId, commandId: key("worktree") }, session); fact(prepared.phase === "prepared");
        const request = prepareExecutorProviderRequest(policy, invocation, intent.context, g.target, g.financialPolicy.maximumExposureUsdMicros, tenant.workspaceDatabaseId); fact(request);
        // Constructor + historical inspection exercise existing request/budget validation;
        // initialize=false reads only. NEVER reserve, bindRequest, armStart or issue capability.
        const executor = createPostgresExecutorStartStore({ database, tenant, projectId: g.projectId, configuration, target: g.target, requestPolicy: policy,
          financialPolicy: g.financialPolicy, authorizeStart: () => false, controllerBinding: { projectTaskId: g.projectTaskId, intentFingerprint: intent.intentFingerprint } });
        const unreserved = await executor.inspect(intent.invocation); fact(unreserved.verdict === "deny" && unreserved.status === "denied" && unreserved.snapshot === null && unreserved.startCapability === null);
        const owned = await inTransaction(database, async c => {
          const l = (await readWorkerJournal(c, tenant.workspaceDatabaseId, g.projectId)).at(-1)?.lifetime;
          fact(l && l.lifetimeId === claim.lifetimeId && l.phase === "prepared" && l.profileFingerprint === profileFingerprint); return l;
        });
        const storage = await createLocalSingleWorkerWorktreeStorage({ directory: settings.storageDirectory, platformRoot: settings.sandboxRoot,
          async readContext() { throw Error("preparation_read_only_resource_boundary"); } });
        const receipt = await storage.withExclusive(settings.sandboxRoot, async lease => {
          const s = owned.sandbox, resourceId = roadmapFingerprint([s.spec.workspaceId, s.spec.projectId, s.spec.executionId, s.spec.checkout.resourceGeneration]);
          const record = await lease.read(resourceId);
          fact(record && record.resourceId === resourceId && record.state === "ready" && record.reason === null && record.cleanup === "not_started"
            && record.worktreeId === s.spec.checkout.worktreeId && record.identity.specFingerprint === s.specFingerprint
            && record.path === join(settings.sandboxRoot, resourceId, "checkout") && record.baselineCommit === g.baseline && record.actualHead === g.baseline
            && roadmapFingerprint(record.repository) === roadmapFingerprint(g.repository) && record.slotIdentity && record.directoryIdentity);
          fact(sameFile(await directory(join(settings.sandboxRoot, resourceId)), record.slotIdentity) && sameFile(await directory(record.path), record.directoryIdentity));
          await validateRepository(record.repository); fact(await verifyWorktree(record.repository, record.path) === g.baseline);
          // Physical exclusion remains held through the final short receipt transaction.
          // No transaction is open during the Git/inode checks above.
          return inTransaction(database, async c => {
            const latest = await readDevelopmentControllerStateInTransaction(c, tenant, g.projectId, g.projectTaskId); matching(latest, g);
            const actual = latest.attempts.find(i => i.developmentRunId === run.run.id && i.attemptNumber === run.run.currentAttemptNumber); fact(actual?.intentFingerprint === intent.intentFingerprint);
            const facts = deriveExecutorAuthorityFacts(configuration);
            fact(await lockExecutorControllerBinding(c, tenant, g.projectId, facts, configuration, { projectTaskId: g.projectTaskId, intentFingerprint: intent.intentFingerprint },
              { target: g.target, financialPolicy: g.financialPolicy, requestPolicy: policy, invocation }));
            const a = await lockExecutorAuthority(c, tenant.workspaceDatabaseId, run.run.id);
            fact(a && a.status === "active" && a.generation === p.authorityGeneration && executorAuthorityMatches(a, g.projectId, facts));
            const budget = await c.query("select maximum_exposure_usd_micros::text,total_exposure_usd_micros::text,reservation_ttl_ms from executor_exposure_budgets where workspace_id=$1 for update", [tenant.workspaceDatabaseId]);
            fact(budget.rowCount === 0 || (budget.rowCount === 1 && Number(budget.rows[0].maximum_exposure_usd_micros) === g.financialPolicy.maximumExposureUsdMicros
              && Number(budget.rows[0].total_exposure_usd_micros) === g.financialPolicy.totalExposureUsdMicros && budget.rows[0].reservation_ttl_ms === g.financialPolicy.reservationTtlMs));
            const h = await readWorkerJournal(c, tenant.workspaceDatabaseId, g.projectId), l = h.at(-1)?.lifetime;
            fact(l && l.lifetimeId === claim.lifetimeId && l.phase === "prepared" && l.profileFingerprint === profileFingerprint && l.sandbox.specFingerprint === record.identity.specFingerprint);
            const exposure = await c.query("select 1 from executor_attempt_exposures where workspace_id=$1 and development_run_id=$2 and attempt_number=$3 limit 1", [tenant.workspaceDatabaseId, run.run.id, run.run.currentAttemptNumber]); fact(exposure.rowCount === 0);
            const receipt = freezeDeep({ status: "pre_transmission_locked" as const, commandId: r.commandId, projectId: g.projectId, taskId: g.projectTaskId, developmentRunId: run.run.id,
              attemptNumber: run.run.currentAttemptNumber, planId: p.planId, planRevision: p.planRevision, planFingerprint: p.planFingerprint,
              intentFingerprint: intent.intentFingerprint, authorityGeneration: p.authorityGeneration, lifetimeId: claim.lifetimeId,
              baseline: g.baseline, requestFingerprint: request.requestFingerprint, budgetPolicyFingerprint: roadmapFingerprint(g.financialPolicy),
              budgetStatus: "not_reserved" as const, providerStartCapability: null, transmissionAvailable: false as const, publicationAvailable: false as const, runtimeDispatchAllowed: false as const });
            if (await replayPreparation(c, tenant, key("receipt"), digest, receipt, "development.pre_transmission_prepared")) return receipt;
            await recordRoadmapOwnerCommand(c, tenant, key("receipt"), digest, receipt);
            const audit = await c.query(`insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata)
              select $1,$2,'development.pre_transmission_prepared','project',id,$4::jsonb from projects where workspace_id=$1 and project_key=$3 returning id`,
            [tenant.workspaceDatabaseId, g.ownerId, g.projectId, JSON.stringify(receipt)]); fact(audit.rowCount === 1); return receipt;
          });
        });
        onPrepared?.({ g, tenant, database, intent, configuration, invocation, request, facade, profile: p, receipt, context: raw => context(raw, g) });
        return receipt;
      } catch { return denied(); }
    },
  });
}

/** Internal composition handoff. This callback is trusted server configuration, never
 * browser data. It preserves the SAME facade/worker; rows cannot recreate its capability. */
export type ControllerPreparedFrame = {
  g: ControllerPreparationGrant; tenant: ResolvedWorkflowRuntimeTenant; database: WorkflowRuntimeDatabase;
  intent: DevelopmentControllerState["attempts"][number]; configuration: ExecutorAdapterConfiguration;
  invocation: NormalizedExecutorInvocation;
  request: NonNullable<ReturnType<typeof prepareExecutorProviderRequest>>;
  facade: Awaited<ReturnType<typeof createSingleWorkerLifecycle>>; profile: TrustedRuntimeProfile;
  receipt: Readonly<Record<string, unknown>>; context(raw: unknown): Promise<unknown>;
};
