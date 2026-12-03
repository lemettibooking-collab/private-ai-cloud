import type { ControllerPreparedFrame } from "./controller-preparation";
import type { ExecutorFetch } from "../executors/openai-agents-executor";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createControllerPreparationRuntime } from "./controller-preparation.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createDevelopmentController } from "../roadmap/development-controller.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { captureControllerPreparationGrant, requirePreparation as fact } from "./controller-preparation-grant.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { snapshotProjectSession, lockProjectOwner } from "../projects/project-owner-access.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { exactOwnData, inTransaction } from "../db/executor-start-transaction.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFingerprint } from "../roadmap/roadmap-contract.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { recordRoadmapOwnerCommand } from "../roadmap/roadmap-owner-commands.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createPostgresExecutorStartStore } from "../db/executor-start-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createOpenAIAgentsRequestPolicy } from "../executors/openai-agents-request.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createDurableOpenAIAgentsTransport } from "../executors/openai-agents-executor.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockExecutorAuthority, executorAuthorityMatches } from "../db/executor-current-authority-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { deriveExecutorAuthorityFacts } from "../executors/executor-current-authority.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockExecutorControllerBinding } from "../db/executor-controller-binding.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createTrustedRuntimeProfileResolver } from "./trusted-runtime-profile.ts";

// @ts-expect-error Direct Node TypeScript requires extension.
import { createOpenAIAgentsReconciler } from "../executors/openai-agents-reconciliation.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createOpenAIAgentsRetrievalClient } from "../executors/openai-agents-retrieval.ts";
import type { ExecutorRetrievalGet } from "../executors/openai-agents-retrieval";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createControllerFinancialRiskConsent } from "./controller-financial-risk-consent.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockRoadmapProject } from "../db/roadmap-store.ts";
import type { WorkflowRuntimeSqlClient } from "../db/workflow-runtime-store";
type Settings = Parameters<typeof createControllerPreparationRuntime>[0];
type IO = { post: ExecutorFetch; get?: ExecutorRetrievalGet; preparePost?(request: Readonly<{ requestFingerprint: string }>): Promise<boolean>; credential(): Promise<string> | string; timeoutMs: number };
const blocked = () => Object.freeze({ status: "blocked" as const, runtimeDispatchAllowed: false as const });
const key = (stage: string, binding: unknown) => `ce-${stage}-${roadmapFingerprint(binding).slice(0, 28)}`;
/** Closed server composition. No default project, profile, approval, credential or financial
 * grant. IO is the only replaceable test dependency. The original Controller owns its CAS. */
export function createControllerExecutorRuntime(settings: Settings, io: IO) {
  let frame: ControllerPreparedFrame | null = null, preparedSession: string | null = null;
  let preparedIdentity: ReturnType<typeof snapshotProjectSession> = null;
  const preparation = createControllerPreparationRuntime(settings, f => { frame = f; });
  const policy = createOpenAIAgentsRequestPolicy();
  function current(session: unknown): ControllerPreparedFrame {
    fact(frame && snapshotProjectSession(session) && preparedSession === roadmapFingerprint(snapshotProjectSession(session)));
    fact(roadmapFingerprint(captureControllerPreparationGrant(settings.grantSource)) === roadmapFingerprint(frame!.g)); return frame!;
  }
  const makeStore = (f: ControllerPreparedFrame, fence?: object, startConsent?: object) => createPostgresExecutorStartStore({ database: f.database, tenant: f.tenant,
    projectId: f.g.projectId, configuration: f.configuration, target: f.g.target, requestPolicy: policy, financialPolicy: f.g.financialPolicy,
    authorizeStart: () => roadmapFingerprint(captureControllerPreparationGrant(settings.grantSource)) === roadmapFingerprint(f.g),
    controllerBinding: { projectTaskId: f.g.projectTaskId, intentFingerprint: f.intent.intentFingerprint }, ...(fence ? { workerStartFence: fence } : {}), ...(startConsent ? { startConsent } : {}) });
  async function audit(c: Parameters<Parameters<typeof inTransaction>[1]>[0], f: ControllerPreparedFrame, event: string, data: Readonly<Record<string, unknown>>) {
    const r = await c.query(`insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata)
      select $1,$2,$3,'project',id,$5::jsonb from projects where workspace_id=$1 and project_key=$4 returning id`,
    [f.tenant.workspaceDatabaseId, f.g.ownerId, event, f.g.projectId, JSON.stringify(data)]); fact(r.rowCount === 1);
  }
  async function requireAuthority(f:ControllerPreparedFrame,c:WorkflowRuntimeSqlClient) {
      // Existing project SHARE/guard prevents registry UPDATE crossing this checkpoint.
      const registered = await c.query("select repository_url,repository_revision from projects where workspace_id=$1 and project_key=$2",[f.tenant.workspaceDatabaseId,f.g.projectId]);
      fact(registered.rowCount === 1 && registered.rows[0].repository_url === f.profile.repositoryUrl && Number(registered.rows[0].repository_revision) === f.profile.repositoryRevision);
      fact(await lockExecutorControllerBinding(c, f.tenant, f.g.projectId, deriveExecutorAuthorityFacts(f.configuration), f.configuration,
        { projectTaskId: f.g.projectTaskId, intentFingerprint: f.intent.intentFingerprint },
        { target: f.g.target, financialPolicy: f.g.financialPolicy, requestPolicy: policy, invocation: f.invocation }));
      const arow = await lockExecutorAuthority(c, f.tenant.workspaceDatabaseId, f.profile.developmentRunId);
      fact(arow?.status === "active" && arow.generation === f.profile.authorityGeneration && executorAuthorityMatches(arow, f.g.projectId, deriveExecutorAuthorityFacts(f.configuration)));
  }
  async function approval(f: ControllerPreparedFrame, authorizationId: string, consume: boolean | "check", borrowed?: WorkflowRuntimeSqlClient) {
    const work = async (c: WorkflowRuntimeSqlClient) => {
      fact(preparedIdentity); await lockProjectOwner(c, f.tenant, f.g.ownerId, preparedIdentity!.pacIdentity); await lockRoadmapProject(c, f.tenant, f.g.projectId);
      const r = await c.query("select intent_fingerprint,result from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [f.tenant.workspaceDatabaseId, authorizationId]);
      fact(r.rowCount === 1); const a = r.rows[0].result as Record<string, unknown>;
      fact(a.status === "transmission_authorized" && a.receiptFingerprint === roadmapFingerprint(f.receipt)
        && a.requestFingerprint === f.request.requestFingerprint && a.maximumExposureUsdMicros === f.g.financialPolicy.maximumExposureUsdMicros
        && a.ownerId === f.g.ownerId && a.transmission === true && a.egress === true && r.rows[0].intent_fingerprint === roadmapFingerprint(a));
      const clock = await c.query("select extract(epoch from clock_timestamp())*1000 as now"); fact(Number(clock.rows[0].now) < Number(a.expiresAt));
      const paired = await c.query("select metadata from audit_events where workspace_id=$1 and event_type='development.transmission_authorized' and metadata->>'authorizationId'=$2 limit 2", [f.tenant.workspaceDatabaseId, authorizationId]);
      fact(paired.rowCount === 1 && roadmapFingerprint(paired.rows[0].metadata) === roadmapFingerprint(a));
      const revoked = await c.query("select 1 from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [f.tenant.workspaceDatabaseId, key("revoke", authorizationId)]); const revokedAudit = await c.query("select 1 from audit_events where workspace_id=$1 and event_type='development.transmission_revoked' and metadata->>'authorizationId'=$2 limit 1", [f.tenant.workspaceDatabaseId, authorizationId]);
      fact(revoked.rowCount === 0 && revokedAudit.rowCount === 0);
      const useKey = key("consume", [f.profile.developmentRunId, f.profile.attemptNumber]);
      const use = { authorizationId, receiptFingerprint: roadmapFingerprint(f.receipt) };
      const previous = await c.query("select intent_fingerprint from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [f.tenant.workspaceDatabaseId, useKey]);
      if (consume === true) {
        fact(previous.rowCount === 0); await recordRoadmapOwnerCommand(c, f.tenant, useKey, roadmapFingerprint(use), use);
        await audit(c, f, "development.transmission_authorization_consumed", use);
      } else if (consume === "check") { fact(previous.rowCount === 0);
      } else {
        fact(previous.rowCount === 1 && previous.rows[0].intent_fingerprint === roadmapFingerprint(use));
        const pairedUse = await c.query("select metadata from audit_events where workspace_id=$1 and event_type='development.transmission_authorization_consumed' and metadata->>'authorizationId'=$2 limit 2", [f.tenant.workspaceDatabaseId, authorizationId]);
        fact(pairedUse.rowCount === 1 && roadmapFingerprint(pairedUse.rows[0].metadata) === roadmapFingerprint(use));
      }
      await requireAuthority(f,c);
      return true;
    };
    return borrowed ? work(borrowed) : inTransaction(f.database, work);
  }
  async function authenticated(f: ControllerPreparedFrame, session: unknown) {
    try { fact(current(session) === f);
      const p = await createTrustedRuntimeProfileResolver({database:settings.database,domainWorkspaceId:settings.domainWorkspaceId,profileSource:{read:()=>{current(session);return f.profile;}}})
        .resolve({projectId:f.g.projectId,projectTaskId:f.g.projectTaskId,developmentRunId:f.profile.developmentRunId},session);
      return p.status === "resolved";
    } catch {return false;}
  }
  const risk = (f: ControllerPreparedFrame, session: unknown) => createControllerFinancialRiskConsent(f,()=>authenticated(f,session),{
    principal:async c=>{current(session);const s=snapshotProjectSession(session);fact(s);await lockProjectOwner(c,f.tenant,f.g.ownerId,s!.pacIdentity);},
    authority:c=>requireAuthority(f,c)
  });
  async function authorized(f: ControllerPreparedFrame, id: string, session: unknown) {
    try {
      fact(current(session) === f);
      const p = await createTrustedRuntimeProfileResolver({ database: settings.database, domainWorkspaceId: settings.domainWorkspaceId,
        profileSource: { read: () => { current(session); return f.profile; } } }).resolve({ projectId: f.g.projectId, projectTaskId: f.g.projectTaskId, developmentRunId: f.profile.developmentRunId }, session);
      fact(p.status === "resolved"); return await approval(f, id, false);
    } catch { return false; }
  }
  return Object.freeze({ ...preparation, runtimeDispatchAllowed: false as const,
    async prepareExecution(input: unknown, session: unknown) {
      const result = await preparation.prepareExecution(input, session);
      if (result.status === "pre_transmission_locked") { preparedIdentity = snapshotProjectSession(session); preparedSession = roadmapFingerprint(preparedIdentity); } return result;
    },
    async approveFinancialRisk(input: unknown, session: unknown) {
      try { return await risk(current(session),session).approve(input); } catch { return blocked(); }
    },
    async revokeFinancialRisk(input: unknown, session: unknown) {
      try { return await risk(current(session),session).revoke(input); } catch { return blocked(); }
    },
    async authorizeTransmission(input: unknown, session: unknown) {
      try {
        const f = current(session), r = exactOwnData(input, ["commandId", "receiptFingerprint", "requestFingerprint", "maximumExposureUsdMicros", "transmission", "egress", "expiresAt"]);
        fact(r && typeof r.commandId === "string" && /^[a-z0-9][a-z0-9._-]{0,39}$/u.test(r.commandId)
          && r.receiptFingerprint === roadmapFingerprint(f.receipt) && r.requestFingerprint === f.request.requestFingerprint
          && r.maximumExposureUsdMicros === f.g.financialPolicy.maximumExposureUsdMicros && r.transmission === true && r.egress === true && Number.isSafeInteger(r.expiresAt));
        const a = Object.freeze({ ...r, authorizationId: key("approve", r.commandId), ownerId: f.g.ownerId, status: "transmission_authorized" });
        return await inTransaction(f.database, async c => {
          fact(preparedIdentity); await lockProjectOwner(c,f.tenant,f.g.ownerId,preparedIdentity!.pacIdentity); await lockRoadmapProject(c,f.tenant,f.g.projectId);
          const clock = await c.query("select extract(epoch from clock_timestamp())*1000 as now"), now = Number(clock.rows[0].now);
          fact(Number(r.expiresAt) > now && Number(r.expiresAt) <= now + 60000);
          const prior = await c.query("select intent_fingerprint from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [f.tenant.workspaceDatabaseId, a.authorizationId]);
          // An uncertain approval ACK can be read, but never causes provider start itself.
          if (prior.rowCount) fact(prior.rows[0].intent_fingerprint === roadmapFingerprint(a));
          else { await recordRoadmapOwnerCommand(c, f.tenant, a.authorizationId, roadmapFingerprint(a), a); await audit(c, f, "development.transmission_authorized", a); }
          return Object.freeze({ status: "authorized" as const, authorizationId: a.authorizationId, runtimeDispatchAllowed: false as const });
        });
      } catch { return blocked(); }
    },
    async revokeTransmission(input: unknown, session: unknown) {
      try {
        const f = current(session), r = exactOwnData(input, ["authorizationId"]); fact(r && typeof r.authorizationId === "string" && /^ce-approve-[a-f0-9]{28}$/u.test(r.authorizationId));
        await inTransaction(f.database, async c => {
          fact(preparedIdentity); await lockProjectOwner(c,f.tenant,f.g.ownerId,preparedIdentity!.pacIdentity); await lockRoadmapProject(c,f.tenant,f.g.projectId);
          const commandId = key("revoke", r.authorizationId), prior = await c.query("select 1 from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [f.tenant.workspaceDatabaseId, commandId]);
          if (!prior.rowCount) { await recordRoadmapOwnerCommand(c, f.tenant, commandId, roadmapFingerprint(r), r); await audit(c, f, "development.transmission_revoked", r); }
        }); return Object.freeze({ status: "revoked" as const, runtimeDispatchAllowed: false as const });
      } catch { return blocked(); }
    },
    async advanceExecution(input: unknown, session: unknown) {
      try {
        const f = current(session), r = exactOwnData(input, ["authorizationId", "financialConsentId", "command"]); fact(r && typeof r.authorizationId === "string" && typeof r.financialConsentId === "string");
        const consent = risk(f,session), financialConsentId = r.financialConsentId as string;
        const id = r.authorizationId, c = exactOwnData(r.command, ["projectId", "taskId", "commandId", "expectedVersion", "expectedControllerRevision"]);
        fact(c && c.projectId === f.g.projectId && c.taskId === f.g.projectTaskId);
        const never = async () => { throw Error("executor_only_gate_unavailable"); };
        const store = makeStore(f);
        const controller = createDevelopmentController({ database: f.database, tenant: f.tenant,
          repository: { repository: f.configuration.repository, allowedPaths: f.g.writePaths, readContextPaths: f.g.readPaths }, routingSource: { read: () => { current(session); return f.g.routing; } },
          contextSource: { prepare: f.context }, executorPort: { mode: "durable_scoped", prepare: never,
            async start(intent: unknown) {
              fact(roadmapFingerprint(intent) === roadmapFingerprint(f.intent)); current(session);
              await approval(f, id, "check"); await consent.check(financialConsentId);
              fact((await store.reserve(f.intent.invocation, { maximumExposureUsdMicros: f.g.financialPolicy.maximumExposureUsdMicros })).verdict === "allow");
              const bound = await store.bindRequest(f.intent.invocation, f.intent.context); fact(bound.verdict === "allow" && bound.snapshot?.requestFingerprint === f.request.requestFingerprint);
              const worker = { projectId: f.g.projectId, lifetimeId: f.receipt.lifetimeId, commandId: key("arm", id) };
              fact((await f.facade.armStart(worker, session)).phase === "start_intent");
              const fence = await f.facade.createExecutorFence({ ...worker, commandId: key("fence", id) }, session); fact(fence);
              const fenced = makeStore(f, fence!, {lock:consent.lock,consume:async (client:WorkflowRuntimeSqlClient)=>{await approval(f,id,true,client);await consent.consume(client,financialConsentId);}}); const start = await fenced.commitProviderStart(f.intent.invocation, f.request.requestFingerprint); fact(start.startCapability);
              await createDurableOpenAIAgentsTransport({ configuration: f.configuration, invocation: f.intent.invocation, context: f.intent.context, target: f.g.target,
                maximumExposureUsdMicros: f.g.financialPolicy.maximumExposureUsdMicros, workspaceIdentity: f.tenant.workspaceDatabaseId, store: fenced, startCapability: start.startCapability,
                authorizeTransmission: () => authorized(f, id, session), preparePost: io.preparePost, financialRiskBeforePost:()=>consent.beforePost(financialConsentId,c=>approval(f,id,false,c)), credential: io.credential, post: io.post, timeoutMs: io.timeoutMs }).transmit();
            }, async observe() {
              const result = await store.inspectOutcome(f.intent.invocation);
              if (result.snapshot?.state === "settled" && result.normalizedResult) return { status: "settled", normalizedResult: result.normalizedResult };
              const identity = await store.inspectProviderIdentity(f.intent.invocation);
              return { status: identity.providerIdentity && io.get ? "known_identity" : "outcome_unknown" };
            }, async reconcile() {
              fact(io.get && await authorized(f, id, session));
              const client = createOpenAIAgentsRetrievalClient({ target: f.g.target, get: io.get!, credential: io.credential,
                authorize: () => authorized(f, id, session) });
              return createOpenAIAgentsReconciler({ configuration: f.configuration, target: f.g.target, store, retrievalClient: client }).reconcile(f.intent.invocation);
            } }, qualityPort: { run: never }, securityPort: { run: never } });
        const state = await controller.inspect(f.g.projectId, f.g.projectTaskId); fact(state);
        // This root drives only its exact persisted run, never another task/attempt or gate.
        fact(state.runs.some(run => run.run.id === f.profile.developmentRunId && run.run.currentAttemptNumber === f.profile.attemptNumber));
        const d = await controller.advanceController(c);
        return Object.freeze({ status: d.status, action: d.action, runtimeDispatchAllowed: false as const });
      } catch { return blocked(); }
    },
    async cleanup(input: unknown, session: unknown) {
      try { const f = current(session); fact(exactOwnData(input, []));
        const r = { projectId: f.g.projectId, lifetimeId: f.receipt.lifetimeId, commandId: key("terminal", f.receipt) };
        fact((await f.facade.observeTerminal(r, session)).phase === "terminal");
        return await f.facade.cleanup({ ...r, commandId: key("cleanup", f.receipt) }, session);
      } catch { return blocked(); }
    },
  });
}
