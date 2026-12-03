import type { WorkflowRuntimeSqlClient, WorkflowRuntimeDatabase } from "../db/workflow-runtime-store";
import type { ResolvedWorkflowRuntimeTenant } from "../db/workflow-runtime-tenant";
import type { ExecutorAdapterConfiguration } from "../contracts/executor-adapter";
import type { ControllerPreparationGrant } from "./controller-preparation-grant";
import type { TrustedRuntimeProfile } from "./trusted-runtime-profile";
import type { ExecutorRetrievalGet } from "../executors/openai-agents-retrieval";
// @ts-expect-error Direct Node TypeScript requires extension.
import { captureControllerPreparationGrant, createPreparationAuthorizedDatabase, requirePreparation as fact } from "./controller-preparation-grant.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { exactOwnData, inTransaction } from "../db/executor-start-transaction.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { snapshotProjectSession } from "../projects/project-owner-access.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createPostgresWorkflowRuntimeTenantResolver } from "../db/workflow-runtime-tenant.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { readDevelopmentControllerStateInTransaction } from "../db/development-controller-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { readRoadmapPlanApproval } from "../db/roadmap-approvals.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { readWorkerJournal } from "../db/worker-lifetime-journal.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFingerprint } from "../roadmap/roadmap-contract.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { recordRoadmapOwnerCommand } from "../roadmap/roadmap-owner-commands.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createPostgresExecutorStartStore } from "../db/executor-start-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockExecutorAuthority, executorAuthorityMatches } from "../db/executor-current-authority-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { deriveExecutorAuthorityFacts } from "../executors/executor-current-authority.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { executorControllerExecutionPolicy } from "../db/executor-controller-binding.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createExecutorAdapterContract } from "../contracts/executor-adapter.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createOpenAIAgentsRequestPolicy } from "../executors/openai-agents-request.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { prepareExecutorProviderRequest } from "../executors/executor-provider-request.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { validExecutorProviderId } from "../executors/executor-provider-identity.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createOpenAIAgentsRetrievalClient } from "../executors/openai-agents-retrieval.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createOpenAIAgentsReconciler } from "../executors/openai-agents-reconciliation.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { verifyTrustedRuntimeProfilePhysical } from "./trusted-runtime-profile.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createSingleWorkerLifecycle } from "./single-worker-lifecycle.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { freezeDeep } from "../local-handoff/local-handoff-policy.ts";

type Settings = Parameters<typeof import("./controller-preparation").createControllerPreparationRuntime>[0];
type Selection = { projectId: string; taskId: string; developmentRunId: string; attemptNumber: number };
const key = (stage: string, value: unknown) => `cr-${stage}-${roadmapFingerprint(value).slice(0, 28)}`;
const oldKey = (stage: string, value: unknown) => `ce-${stage}-${roadmapFingerprint(value).slice(0, 28)}`;
const command = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9][a-z0-9._-]{0,39}$/u.test(v);
const purpose = "get_observe_settle_cleanup";
const denied = () => Object.freeze({ status: "blocked" as const, runtimeDispatchAllowed: false as const });
const policy = createOpenAIAgentsRequestPolicy();
async function paired(c: WorkflowRuntimeSqlClient, t: ResolvedWorkflowRuntimeTenant, event: string, field: string, id: unknown, value: unknown) {
  const q = await c.query("select metadata from audit_events where workspace_id=$1 and event_type=$2 and metadata->>$3=$4 limit 2", [t.workspaceDatabaseId, event, field, id]);
  fact(q.rowCount === 1 && roadmapFingerprint(q.rows[0].metadata) === roadmapFingerprint(value));
}
async function journal(c: WorkflowRuntimeSqlClient, t: ResolvedWorkflowRuntimeTenant, id: unknown) {
  const q = await c.query("select intent_fingerprint,result,extract(epoch from created_at)*1000 as created_ms from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [t.workspaceDatabaseId, id]);
  fact(q.rowCount === 1); return q.rows[0];
}
async function now(c: WorkflowRuntimeSqlClient) {
  const q = await c.query("select floor(extract(epoch from clock_timestamp())*1000)::text as now_ms");
  const n = Number(q.rows[0]?.now_ms); fact(Number.isSafeInteger(n)); return n;
}
/** Current Owner and project guard must already be locked by existing authorized access.
 * Reconstruct facts only; never register authority, claim a worker or mint capabilities. */
async function historical(c: WorkflowRuntimeSqlClient, t: ResolvedWorkflowRuntimeTenant, g: ControllerPreparationGrant, r: Selection) {
  const approved = await readRoadmapPlanApproval(c, t, g.projectId, g.projectTaskId, g.approvalRequestId, g.approvalTaskVersion);
  fact(approved && approved.planId === g.planId && approved.revision === g.planRevision && approved.executionFingerprint === g.planFingerprint);
  const project = await c.query("select repository_url,repository_revision from projects where workspace_id=$1 and project_key=$2", [t.workspaceDatabaseId, g.projectId]);
  fact(project.rowCount === 1 && project.rows[0].repository_url === g.repositoryUrl && Number(project.rows[0].repository_revision) === g.repositoryRevision);
  const s = await readDevelopmentControllerStateInTransaction(c, t, g.projectId, g.projectTaskId);
  const plan = s.approvedPlan, run = s.runs.find(a => a.run.id === r.developmentRunId), intent = s.attempts.find(a => a.developmentRunId === r.developmentRunId && a.attemptNumber === r.attemptNumber);
  fact(plan && run && intent && plan.planId === g.planId && plan.revision === g.planRevision && plan.executionFingerprint === g.planFingerprint
    && plan.approvalRequestId === g.approvalRequestId && run.run.taskId === g.developmentTaskId && run.run.currentAttemptNumber === r.attemptNumber);
  const configuration = intent.configuration as ExecutorAdapterConfiguration;
  const invocation = createExecutorAdapterContract(configuration).adapter?.validateInvocation(intent.invocation).normalizedInvocation; fact(invocation);
  fact(configuration.repository.id === g.repository.repositoryId && configuration.repository.baseline === g.baseline);
  const executionPolicy = executorControllerExecutionPolicy(configuration, intent.invocation, intent.context, policy, g.target, g.financialPolicy, t.workspaceDatabaseId);
  fact(executionPolicy && roadmapFingerprint(executionPolicy) === intent.executionPolicyFingerprint);
  const request = prepareExecutorProviderRequest(policy, invocation, intent.context, g.target, g.financialPolicy.maximumExposureUsdMicros, t.workspaceDatabaseId); fact(request);
  const l = (await readWorkerJournal(c, t.workspaceDatabaseId, g.projectId)).at(-1)?.lifetime;
  fact(l && l.ownerId === g.ownerId && l.projectTaskId === g.projectTaskId && l.developmentRunId === r.developmentRunId && l.attemptNumber === r.attemptNumber
    && l.intentFingerprint === intent.intentFingerprint && ["start_committed", "terminal", "cleanup", "released"].includes(l.phase));
  const profile: TrustedRuntimeProfile = freezeDeep({ schemaVersion: 1, status: "active", workspaceId: g.workspaceId, ownerId: g.ownerId, projectId: g.projectId,
    repositoryUrl: g.repositoryUrl, repositoryRevision: g.repositoryRevision, repository: g.repository, baseline: g.baseline, readPaths: g.readPaths,
    writePaths: [...configuration.developmentRun.admittedAllowedPaths], projectTaskId: g.projectTaskId, planId: plan.planId, planRevision: plan.revision,
    planFingerprint: plan.executionFingerprint, approvalRequestId: plan.approvalRequestId, developmentRunId: r.developmentRunId, attemptNumber: r.attemptNumber,
    authorityGeneration: l.authorityGeneration, intentFingerprint: intent.intentFingerprint });
  fact(roadmapFingerprint(profile) === l.profileFingerprint);
  const authority = await lockExecutorAuthority(c, t.workspaceDatabaseId, r.developmentRunId);
  fact(authority?.status === "active" && authority.generation === l.authorityGeneration && executorAuthorityMatches(authority, g.projectId, deriveExecutorAuthorityFacts(configuration)));
  const receipts = await c.query(`select metadata from audit_events where workspace_id=$1 and event_type='development.pre_transmission_prepared'
    and entity_id=(select id from projects where workspace_id=$1 and project_key=$2) and metadata->>'developmentRunId'=$3 and metadata->>'attemptNumber'=$4 limit 2`,
  [t.workspaceDatabaseId, g.projectId, r.developmentRunId, String(r.attemptNumber)]); fact(receipts.rowCount === 1);
  const receipt = receipts.rows[0].metadata as Record<string, unknown>;
  fact(receipt.projectId === r.projectId && receipt.taskId === r.taskId && receipt.lifetimeId === l.lifetimeId && receipt.intentFingerprint === intent.intentFingerprint
    && receipt.requestFingerprint === request.requestFingerprint && receipt.authorityGeneration === l.authorityGeneration && receipt.baseline === g.baseline
    && receipt.planId === plan.planId && receipt.planRevision === plan.revision && receipt.planFingerprint === plan.executionFingerprint
    && receipt.budgetPolicyFingerprint === roadmapFingerprint(g.financialPolicy));
  const receiptCommand = await journal(c, t, `np-receipt-${roadmapFingerprint([receipt.commandId]).slice(0, 28)}`);
  fact(roadmapFingerprint(receiptCommand.result) === roadmapFingerprint(receipt)
    && receiptCommand.intent_fingerprint === roadmapFingerprint(["controller-preparation.v1", { projectId: r.projectId, taskId: r.taskId, developmentRunId: r.developmentRunId, commandId: receipt.commandId }, l.profileFingerprint]));
  const consumed = await journal(c, t, oldKey("consume", [r.developmentRunId, r.attemptNumber]));
  const use = exactOwnData(consumed.result, ["authorizationId", "receiptFingerprint"]); fact(use && use.receiptFingerprint === roadmapFingerprint(receipt) && consumed.intent_fingerprint === roadmapFingerprint(use));
  await paired(c, t, "development.transmission_authorization_consumed", "authorizationId", use.authorizationId, use);
  const consentRow = await journal(c, t, use.authorizationId), consent = consentRow.result as Record<string, unknown>;
  fact(consentRow.intent_fingerprint === roadmapFingerprint(consent) && consent.status === "transmission_authorized" && consent.ownerId === g.ownerId
    && consent.authorizationId === use.authorizationId && consent.receiptFingerprint === roadmapFingerprint(receipt) && consent.requestFingerprint === request.requestFingerprint
    && consent.maximumExposureUsdMicros === g.financialPolicy.maximumExposureUsdMicros && consent.transmission === true && consent.egress === true
    && Number.isSafeInteger(consent.expiresAt) && Number(consumed.created_ms) <= Number(consent.expiresAt));
  await paired(c, t, "development.transmission_authorized", "authorizationId", use.authorizationId, consent);
  const revoked = await c.query("select 1 from roadmap_owner_commands where workspace_id=$1 and command_id=$2 union all select 1 from audit_events where workspace_id=$1 and event_type='development.transmission_revoked' and metadata->>'authorizationId'=$3 limit 1", [t.workspaceDatabaseId, oldKey("revoke", use.authorizationId), use.authorizationId]); fact(revoked.rowCount === 0);
  const q = await c.query(`select e.project_key,e.state,e.authority_generation,e.request_fingerprint,e.maximum_exposure_usd_micros::text,e.started_at,
    p.session_id,p.turn_id,p.base_request_fingerprint,p.correlation_fingerprint,p.provider_id,p.provider_model_id,p.account_id,p.executor_id,p.executor_version
    from executor_attempt_exposures e join executor_provider_executions p using(workspace_id,development_run_id,attempt_number)
    join executor_attempt_events ae on ae.workspace_id=e.workspace_id and ae.development_run_id=e.development_run_id and ae.attempt_number=e.attempt_number and ae.event_version=e.event_version and ae.state=e.state
    join executor_provider_identity_events pe on pe.workspace_id=p.workspace_id and pe.development_run_id=p.development_run_id and pe.attempt_number=p.attempt_number and pe.event_version=p.event_version
      and pe.identity_state=p.identity_state and pe.recovery_required=p.recovery_required and pe.session_id is not distinct from p.session_id and pe.turn_id is not distinct from p.turn_id
    where e.workspace_id=$1 and e.development_run_id=$2 and e.attempt_number=$3`, [t.workspaceDatabaseId, r.developmentRunId, r.attemptNumber]);
  fact(q.rowCount === 1); const e = q.rows[0];
  fact(e.project_key === g.projectId && e.authority_generation === l.authorityGeneration && e.request_fingerprint === request.requestFingerprint
    && Number(e.maximum_exposure_usd_micros) === g.financialPolicy.maximumExposureUsdMicros && e.started_at !== null && ["start_committed", "reconciliation_required", "settled"].includes(e.state as string)
    && validExecutorProviderId(e.session_id) && validExecutorProviderId(e.turn_id) && e.base_request_fingerprint === request.baseRequestFingerprint
    && e.correlation_fingerprint === request.correlationFingerprint && e.provider_id === g.target.providerId && e.provider_model_id === g.target.modelId && e.account_id === g.target.accountId
    && e.executor_id === invocation.identity.id && e.executor_version === invocation.identity.version);
  const identity = freezeDeep({ sessionId: e.session_id, turnId: e.turn_id, requestFingerprint: request.requestFingerprint, correlationFingerprint: request.correlationFingerprint,
    baseRequestFingerprint: request.baseRequestFingerprint, target: g.target, executorIdentity: invocation.identity });
  const binding = freezeDeep({ ...r, ownerId: g.ownerId, originalAuthorizationId: use.authorizationId, originalConsentFingerprint: consentRow.intent_fingerprint,
    consumptionFingerprint: consumed.intent_fingerprint, receiptFingerprint: roadmapFingerprint(receipt), intentFingerprint: intent.intentFingerprint,
    profileFingerprint: l.profileFingerprint, lifetimeId: l.lifetimeId, workerId: l.workerId, specFingerprint: l.sandbox.specFingerprint,
    identity, financialPolicyFingerprint: roadmapFingerprint(g.financialPolicy), authorityGeneration: l.authorityGeneration });
  return { binding, fingerprint: roadmapFingerprint(binding), profile, intent, configuration, invocation, request, lifetimeId: l.lifetimeId };
}

/** No POST dependency, no dispatch method, no issuer. The existing store is constructed
 * with authorizeStart=false and only its historical observation methods are used. */
export function createControllerExecutorRecovery(settings: Settings, io: { get: ExecutorRetrievalGet; credential(): Promise<string> | string }) {
  async function scope(selection: unknown, session: unknown) {
    fact(snapshotProjectSession(session)); const g = captureControllerPreparationGrant(settings.grantSource);
    const r = exactOwnData(selection, ["projectId", "taskId", "developmentRunId", "attemptNumber"]);
    fact(r && r.projectId === g.projectId && r.taskId === g.projectTaskId && typeof r.developmentRunId === "string" && /^[a-z0-9][a-z0-9._-]{0,63}$/u.test(r.developmentRunId)
      && [1, 2, 3].includes(r.attemptNumber as number) && g.workspaceId === settings.domainWorkspaceId);
    const tenant = await createPostgresWorkflowRuntimeTenantResolver(settings.database).resolve(settings.domainWorkspaceId); fact(tenant);
    const database = createPreparationAuthorizedDatabase(settings.database, tenant, g, settings.grantSource, session);
    const current = () => fact(roadmapFingerprint(captureControllerPreparationGrant(settings.grantSource)) === roadmapFingerprint(g));
    const read = (c: WorkflowRuntimeSqlClient) => { current(); return historical(c, tenant, g, r as Selection); };
    const ctx = await inTransaction(database, read);
    // Physical facts only after authenticated historical admission. Live run status is
    // deliberately not re-created: a settled run may already be awaiting quality.
    await verifyTrustedRuntimeProfilePhysical(ctx.profile);
    fact((await inTransaction(database, read)).fingerprint === ctx.fingerprint);
    const storeFor = (db: WorkflowRuntimeDatabase) => createPostgresExecutorStartStore({ database: db, tenant, projectId: g.projectId, configuration: ctx.configuration,
      target: g.target, financialPolicy: g.financialPolicy, requestPolicy: policy, authorizeStart: () => false });
    const identified = await storeFor(database).inspectProviderIdentity(ctx.intent.invocation);
    fact(identified.verdict === "allow" && identified.providerIdentity?.sessionId === ctx.binding.identity.sessionId && identified.providerIdentity.turnId === ctx.binding.identity.turnId);
    return { g, r: r as Selection, tenant, database, current, read, ctx, storeFor };
  }
  type Scope = Awaited<ReturnType<typeof scope>>;
  async function audit(c: WorkflowRuntimeSqlClient, f: Scope, event: string, data: Readonly<Record<string, unknown>>) {
    const q = await c.query(`insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata)
      select $1,$2,$3,'project',id,$5::jsonb from projects where workspace_id=$1 and project_key=$4 returning id`, [f.tenant.workspaceDatabaseId, f.g.ownerId, event, f.g.projectId, JSON.stringify(data)]); fact(q.rowCount === 1);
  }
  async function authorize(c: WorkflowRuntimeSqlClient, f: Scope, id: string) {
    const latest = await f.read(c); fact(latest.fingerprint === f.ctx.fingerprint);
    const row = await journal(c, f.tenant, id), a = row.result as Record<string, unknown>;
    fact(row.intent_fingerprint === roadmapFingerprint(a) && a.status === "recovery_authorized" && a.authorizationId === id && a.purpose === purpose
      && a.ownerId === f.g.ownerId && a.recoveryFingerprint === f.ctx.fingerprint && roadmapFingerprint(a.binding) === f.ctx.fingerprint && a.grantFingerprint === roadmapFingerprint(f.g)
      && Number.isSafeInteger(a.expiresAt) && Number(a.expiresAt) > await now(c));
    await paired(c, f.tenant, "development.recovery_authorized", "authorizationId", id, a);
    const rev = await c.query("select 1 from roadmap_owner_commands where workspace_id=$1 and command_id=$2 union all select 1 from audit_events where workspace_id=$1 and event_type='development.recovery_revoked' and metadata->>'authorizationId'=$3 limit 1", [f.tenant.workspaceDatabaseId, key("revoke", id), id]); fact(rev.rowCount === 0); f.current();
  }
  function guarded(f: Scope, id: string): WorkflowRuntimeDatabase {
    return { async connect() { const c = await f.database.connect(); return {
      async query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
        const statement = sql.replace(/\/\*[\s\S]*?\*\//gu, "").trim().toLowerCase();
        if (statement === "commit") await authorize(c, f, id);
        const result = await c.query<Row>(sql, values); if (statement === "begin") await authorize(c, f, id); return result;
      }, release: (destroy?: boolean) => c.release(destroy),
    }; } };
  }
  return Object.freeze({ runtimeDispatchAllowed: false as const,
    async inspectRecovery(selection: unknown, session: unknown) {
      try { const f = await scope(selection, session); return Object.freeze({ status: "observed" as const, recoveryFingerprint: f.ctx.fingerprint,
        originalAuthorizationId: f.ctx.binding.originalAuthorizationId, purpose, runtimeDispatchAllowed: false as const }); } catch { return denied(); }
    },
    async authorizeRecovery(input: unknown, session: unknown) {
      try {
        const r = exactOwnData(input, ["selection", "commandId", "recoveryFingerprint", "purpose", "expiresAt"]); fact(r && command(r.commandId) && r.purpose === purpose && Number.isSafeInteger(r.expiresAt));
        const f = await scope(r.selection, session); fact(r.recoveryFingerprint === f.ctx.fingerprint);
        const a = freezeDeep({ status: "recovery_authorized", authorizationId: key("approve", r.commandId), commandId: r.commandId, purpose,
          recoveryFingerprint: f.ctx.fingerprint, binding: f.ctx.binding, grantFingerprint: roadmapFingerprint(f.g), ownerId: f.g.ownerId, expiresAt: r.expiresAt });
        return await inTransaction(f.database, async c => {
          fact((await f.read(c)).fingerprint === f.ctx.fingerprint); const clock = await now(c); fact(Number(r.expiresAt) > clock && Number(r.expiresAt) <= clock + 60000);
          const old = await c.query("select intent_fingerprint,result from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [f.tenant.workspaceDatabaseId, a.authorizationId]);
          if (old.rowCount) { fact(old.rows[0].intent_fingerprint === roadmapFingerprint(a) && roadmapFingerprint(old.rows[0].result) === roadmapFingerprint(a)); await paired(c, f.tenant, "development.recovery_authorized", "authorizationId", a.authorizationId, a); }
          else { await recordRoadmapOwnerCommand(c, f.tenant, a.authorizationId, roadmapFingerprint(a), a); await audit(c, f, "development.recovery_authorized", a); }
          await authorize(c, f, a.authorizationId);
          return Object.freeze({ status: "authorized" as const, authorizationId: a.authorizationId, runtimeDispatchAllowed: false as const });
        });
      } catch { return denied(); }
    },
    async revokeRecovery(input: unknown, session: unknown) {
      try { const r = exactOwnData(input, ["selection", "authorizationId"]); fact(r && typeof r.authorizationId === "string" && /^cr-approve-[a-f0-9]{28}$/u.test(r.authorizationId));
        const f = await scope(r.selection, session);
        await inTransaction(f.database, async c => {
          const original = await journal(c, f.tenant, r.authorizationId), consent = original.result as Record<string, unknown>;
          fact(original.intent_fingerprint === roadmapFingerprint(consent) && consent.status === "recovery_authorized" && consent.authorizationId === r.authorizationId
            && consent.ownerId === f.g.ownerId && consent.purpose === purpose && consent.recoveryFingerprint === f.ctx.fingerprint && roadmapFingerprint(consent.binding) === f.ctx.fingerprint);
          await paired(c, f.tenant, "development.recovery_authorized", "authorizationId", r.authorizationId, consent);
          const commandId = key("revoke", r.authorizationId), result = { authorizationId: r.authorizationId, recoveryFingerprint: f.ctx.fingerprint };
          const old = await c.query("select intent_fingerprint from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [f.tenant.workspaceDatabaseId, commandId]);
          if (old.rowCount) { fact(old.rows[0].intent_fingerprint === roadmapFingerprint(result)); await paired(c, f.tenant, "development.recovery_revoked", "authorizationId", r.authorizationId, result); }
          else { await recordRoadmapOwnerCommand(c, f.tenant, commandId, roadmapFingerprint(result), result); await audit(c, f, "development.recovery_revoked", result); }
        }); return Object.freeze({ status: "revoked" as const, runtimeDispatchAllowed: false as const });
      } catch { return denied(); }
    },
    async recover(input: unknown, session: unknown) {
      try {
        const r = exactOwnData(input, ["selection", "authorizationId", "commandId"]); fact(r && typeof r.authorizationId === "string" && /^cr-approve-[a-f0-9]{28}$/u.test(r.authorizationId) && command(r.commandId));
        const f = await scope(r.selection, session), id = r.authorizationId, db = guarded(f, id), store = f.storeFor(db);
        await inTransaction(db, async c => {
          const commandId = key("observe", r.commandId), admission = { authorizationId: id, recoveryFingerprint: f.ctx.fingerprint, commandId: r.commandId };
          const old = await c.query("select intent_fingerprint,result from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [f.tenant.workspaceDatabaseId, commandId]);
          if (old.rowCount) { fact(old.rows[0].intent_fingerprint === roadmapFingerprint(admission) && roadmapFingerprint(old.rows[0].result) === roadmapFingerprint(admission)); await paired(c, f.tenant, "development.recovery_admitted", "commandId", r.commandId, admission); }
          else { await recordRoadmapOwnerCommand(c, f.tenant, commandId, roadmapFingerprint(admission), admission); await audit(c, f, "development.recovery_admitted", admission); }
        });
        let outcome = await store.inspectOutcome(f.ctx.intent.invocation);
        if (outcome.snapshot?.state !== "settled") {
          const client = createOpenAIAgentsRetrievalClient({ target: f.g.target, get: io.get, credential: io.credential,
            authorize: async () => { try { await inTransaction(db, async () => {}); return true; } catch { return false; } } });
          await createOpenAIAgentsReconciler({ configuration: f.ctx.configuration, target: f.g.target, store, retrievalClient: client }).reconcile(f.ctx.intent.invocation);
          outcome = await store.inspectOutcome(f.ctx.intent.invocation);
        }
        if (outcome.snapshot?.state !== "settled" || !outcome.normalizedResult || !outcome.resultFingerprint) return Object.freeze({ status: "recovery_required" as const, runtimeDispatchAllowed: false as const });
        const facade = await createSingleWorkerLifecycle({ database: settings.database, domainWorkspaceId: settings.domainWorkspaceId,
          storageDirectory: settings.storageDirectory, sandboxRoot: settings.sandboxRoot, profileSource: { read: () => { f.current(); return f.ctx.profile; } },
          authorizeTerminal: async (c, tenant, owner) => { fact(tenant.workspaceDatabaseId === f.tenant.workspaceDatabaseId && owner === f.g.ownerId); await authorize(c, f, id); } });
        const worker = { projectId: f.g.projectId, lifetimeId: f.ctx.lifetimeId, commandId: key("terminal", f.ctx.fingerprint) };
        const terminal = await facade.observeTerminal(worker, session); fact(terminal.phase === "terminal" || terminal.phase === "cleanup" || terminal.phase === "released");
        const cleanup = await facade.cleanup({ ...worker, commandId: key("cleanup", f.ctx.fingerprint) }, session);
        return Object.freeze({ status: cleanup.phase === "released" ? "released" as const : "settled_cleanup_blocked" as const,
          resultFingerprint: outcome.resultFingerprint, runtimeDispatchAllowed: false as const });
      } catch { return denied(); }
    },
  });
}
