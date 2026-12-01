import { randomUUID } from "node:crypto";
import { join } from "node:path";
import type { WorkflowRuntimeDatabase, WorkflowRuntimeSqlClient } from "../db/workflow-runtime-store";
import type { ResolvedWorkflowRuntimeTenant } from "../db/workflow-runtime-tenant";
import type { TrustedRuntimeProfile, TrustedRuntimeProfileSource } from "./trusted-runtime-profile";
import type { WorkerLifetime } from "../db/worker-lifetime-journal";
import type { SandboxAction, SandboxAuthority, SandboxCleanupAuthority } from "../contracts/sandbox-execution";
import type { WorktreeIdentity, WorktreeOperation, WorktreeStoragePort } from "../sandbox/worktree-port";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createTrustedRuntimeProfileResolver } from "./trusted-runtime-profile.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createProjectOwnerAccess } from "../projects/project-owner-access.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { exactOwnData, capturedMethod } from "../db/executor-start-transaction.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockRoadmapProject } from "../db/roadmap-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { readDevelopmentControllerStateInTransaction } from "../db/development-controller-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { deriveExecutorAuthorityFacts } from "../executors/executor-current-authority.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockExecutorAuthority, executorAuthorityMatches } from "../db/executor-current-authority-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockExecutorControllerBinding } from "../db/executor-controller-binding.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createExecutorHistoricalOutcomeReader } from "../db/executor-start-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createWorkerLifetimeStartFence } from "../db/worker-lifetime-start-fence.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFingerprint } from "../roadmap/roadmap-contract.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { readWorkerJournal, appendWorkerJournal } from "../db/worker-lifetime-journal.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { boundedData } from "../local-handoff/local-handoff-policy.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createSandboxExecutionContract } from "../contracts/sandbox-execution.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { admitWorkerSandbox, workerSandboxAuthority } from "../sandbox/worker-lifetime-sandbox.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createLocalSingleWorkerWorktreeStorage } from "../sandbox/single-worker-worktree-storage.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createGitWorktreeAdapter } from "../sandbox/git-worktree-adapter.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { absent, inspectWorktrees, validateRepository } from "../sandbox/git-worktree-driver.ts";

type Settings = { database: WorkflowRuntimeDatabase; domainWorkspaceId: string; profileSource?: TrustedRuntimeProfileSource;
  storageDirectory: string; sandboxRoot: string;
  /** Optional protected deny-only recovery fence; borrowed client, no IO/connections.
   * It cannot grant ownership or start authority. Existing callers remain unchanged. */
  authorizeTerminal?(client: WorkflowRuntimeSqlClient, tenant: ResolvedWorkflowRuntimeTenant, owner: string): Promise<void>;
};
const id = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9][a-z0-9._-]{0,63}$/u.test(v);
const deny = () => Object.freeze({ status: "blocked" as const, lifetimeId: null, phase: null, revision: null, runtimeDispatchAllowed: false as const });
function fact(v: unknown): asserts v { if (!v) throw Error("worker_lifetime_blocked"); }
const publicState = (status: "applied" | "idempotent" | "observed", l: WorkerLifetime, revision: number) => Object.freeze({ status, lifetimeId: l.lifetimeId, phase: l.phase, revision, runtimeDispatchAllowed: false as const });
const identity = (l: WorkerLifetime): WorktreeIdentity => ({ workspaceId: l.sandbox.spec.workspaceId, projectId: l.sandbox.spec.projectId,
  executionId: l.sandbox.spec.executionId, resourceGeneration: l.sandbox.spec.checkout.resourceGeneration, specFingerprint: l.sandbox.specFingerprint });
const operation = (l: WorkerLifetime): WorktreeOperation => ({ ...identity(l), expectedRevision: l.sandbox.revision, fence: l.sandbox.fence });
const resourceKey = (i: WorktreeIdentity) => roadmapFingerprint([i.workspaceId, i.projectId, i.executionId, i.resourceGeneration]);
// Adapter resource key is SHA(JSON array), whereas roadmapFingerprint canonicalizes that same array.
function transition(l: WorkerLifetime, action: SandboxAction, now: number) {
  const c = createSandboxExecutionContract(l.sandboxConfiguration), s = l.sandbox;
  const command = { commandId: `sandbox-${s.revision}`, expectedRevision: s.revision, fence: s.fence, action };
  const d = action.type === "begin_cleanup" || action.type === "finish_cleanup"
    ? c.applyCleanup(s, command, workerSandboxAuthority(l, now, true) as SandboxCleanupAuthority)
    : c.apply(s, command, workerSandboxAuthority(l, now) as SandboxAuthority);
  fact(d.snapshot); return d.snapshot;
}

/** Internal trusted composition; no route/Action, provider transport or start capability.
 * Worker identity is generated per facade, persisted in PostgreSQL, never revived by restart.
 * Profile source MUST be protected synchronous deployment configuration at the commit fence.
 */
export async function createSingleWorkerLifecycle(config: Settings) {
  const workerId = `worker-${randomUUID().replaceAll("-", "")}`, readProfile = capturedMethod(config.profileSource, "read");
  const database = config.database, domainWorkspaceId = config.domainWorkspaceId;
  const resolver = createTrustedRuntimeProfileResolver({ database, domainWorkspaceId, profileSource: config.profileSource });
  const storage = await createLocalSingleWorkerWorktreeStorage({ directory: config.storageDirectory, platformRoot: config.sandboxRoot,
    async readContext() { throw Error("unbound_worker_context"); } });

  async function locked<T>(projectId: string, session: unknown, work: (client: WorkflowRuntimeSqlClient, tenant: ResolvedWorkflowRuntimeTenant,
    owner: string, history: Awaited<ReturnType<typeof readWorkerJournal>>, now: number) => Promise<T>) {
    const access = createProjectOwnerAccess({ database, domainWorkspaceId, session });
    const d = await access.runActiveShare(projectId, async (client, owner, tenant) => {
      await lockRoadmapProject(client, tenant, projectId);
      const h = await readWorkerJournal(client, tenant.workspaceDatabaseId, projectId);
      const clock = await client.query("select floor(extract(epoch from clock_timestamp())*1000)::text as now_ms");
      const now = Number(clock.rows[0]?.now_ms); fact(Number.isSafeInteger(now));
      await config.authorizeTerminal?.(client, tenant, owner.userId);
      const result = await work(client, tenant, owner.userId, h, now);
      await config.authorizeTerminal?.(client, tenant, owner.userId);
      return result;
    });
    fact(d.status === "ok"); return d.value;
  }
  async function active(client: WorkflowRuntimeSqlClient, tenant: ResolvedWorkflowRuntimeTenant, owner: string, p: TrustedRuntimeProfile) {
    fact(readProfile && owner === p.ownerId && p.workspaceId === tenant.workspaceId);
    // No await/thenable here. Async sources are unsuitable for a short DB commit fence.
    const current = boundedData(Reflect.apply(readProfile, undefined, []));
    fact(roadmapFingerprint(current) === roadmapFingerprint(p));
    const s = await readDevelopmentControllerStateInTransaction(client, tenant, p.projectId, p.projectTaskId), plan = s.approvedPlan;
    const intent = s.attempts.find(a => a.developmentRunId === p.developmentRunId && a.attemptNumber === p.attemptNumber);
    fact(s.task.status === "running" && plan && intent && plan.planId === p.planId && plan.revision === p.planRevision && plan.executionFingerprint === p.planFingerprint
      && plan.approvalRequestId === p.approvalRequestId && intent.intentFingerprint === p.intentFingerprint);
    const project = await client.query("select repository_url,repository_revision from projects where workspace_id=$1 and project_key=$2", [tenant.workspaceDatabaseId, p.projectId]);
    fact(project.rowCount === 1 && project.rows[0].repository_url === p.repositoryUrl && Number(project.rows[0].repository_revision) === p.repositoryRevision);
    const facts = deriveExecutorAuthorityFacts(intent.configuration);
    fact(await lockExecutorControllerBinding(client, tenant, p.projectId, facts, intent.configuration, { projectTaskId: p.projectTaskId, intentFingerprint: p.intentFingerprint }));
    const a = await lockExecutorAuthority(client, tenant.workspaceDatabaseId, p.developmentRunId);
    fact(a && a.status === "active" && a.generation === p.authorityGeneration && executorAuthorityMatches(a, p.projectId, facts));
  }
  async function resolve(l: Pick<WorkerLifetime, "projectTaskId" | "developmentRunId">, projectId: string, session: unknown) {
    const r = await resolver.resolve({ projectId, projectTaskId: l.projectTaskId, developmentRunId: l.developmentRunId }, session);
    fact(r.status === "resolved"); return r.profile;
  }
  async function noPriorExecution(client: WorkflowRuntimeSqlClient, workspace: string, projectId: string) {
    const q = await client.query(`/* worker:prior-execution */ select 1 from executor_attempt_exposures where workspace_id=$1 and project_key=$2 and state not in ('settled','cancelled')
      union all select 1 from ai044_subscription_approval_bindings where workspace_id=$1 and project_key=$2 and consumed_at is not null and state not in ('completed','failed')
      union all select 1 from ai044_api_approval_bindings where workspace_id=$1 and project_key=$2 and consumed_at is not null and state not in ('completed','failed') limit 1`, [workspace, projectId]);
    fact(q.rowCount === 0);
  }
  async function terminalProof(c: WorkflowRuntimeSqlClient, t: ResolvedWorkflowRuntimeTenant, projectId: string, l: WorkerLifetime) {
    if (l.terminal === "settled" || ["start_intent", "start_committed"].includes(l.phase)) {
      const q = await c.query(`select configuration_json,invocation_json,execution_policy_json,intent_fingerprint from controller_attempt_intents where workspace_id=$1 and development_run_id=$2 and attempt_number=$3`, [t.workspaceDatabaseId, l.developmentRunId, l.attemptNumber]);
      fact(q.rowCount === 1 && q.rows[0].intent_fingerprint === l.intentFingerprint);
      const row = q.rows[0], policy = row.execution_policy_json as { target: unknown; financialPolicy: unknown };
      const reader = createExecutorHistoricalOutcomeReader({ tenant: t, projectId, configuration: row.configuration_json, target: policy.target, financialPolicy: policy.financialPolicy });
      const outcome = await reader.inspectOutcomeInTransaction(c, row.invocation_json);
      fact(outcome.status === "observed" && outcome.snapshot?.state === "settled" && outcome.resultFingerprint && outcome.normalizedResult);
      if (l.resultFingerprint !== null) fact(l.resultFingerprint === outcome.resultFingerprint);
      return { terminal: "settled" as const, resultFingerprint: outcome.resultFingerprint };
    }
    await noPriorExecution(c, t.workspaceDatabaseId, projectId);
    const current = await c.query("select 1 from executor_attempt_exposures where workspace_id=$1 and development_run_id=$2 and attempt_number=$3 and (started_at is not null or state <> 'cancelled') limit 1", [t.workspaceDatabaseId, l.developmentRunId, l.attemptNumber]);
    fact(current.rowCount === 0); return { terminal: "never_started" as const, resultFingerprint: null };
  }
  async function get(input: unknown, session: unknown) {
    const r = exactOwnData(input, ["projectId", "lifetimeId", "commandId"]);
    fact(r && id(r.projectId) && typeof r.lifetimeId === "string" && /^[a-f0-9]{64}$/u.test(r.lifetimeId) && id(r.commandId) && !r.commandId.startsWith("sys."));
    const l = await locked(r.projectId, session, async (_c, _t, _o, h) => { const l = h.at(-1)?.lifetime; fact(l && l.lifetimeId === r.lifetimeId); return l; });
    return { r: r as { projectId: string; lifetimeId: string; commandId: string }, l };
  }
  function port(session: unknown): WorktreeStoragePort {
    return Object.freeze<WorktreeStoragePort>({ withExclusive: (root, action) => storage.withExclusive(root, async lease => action({ ...lease,
      async context(i, purpose) {
        let p: TrustedRuntimeProfile | null = null;
        if (purpose === "create") {
          const l = await locked(i.projectId, session, async (_c, _t, _o, h) => { const l = h.at(-1)?.lifetime; fact(l); return l; });
          p = await resolve(l, i.projectId, session);
        }
        const record = purpose === "create" ? null : await lease.read(resourceKey(i));
        return locked(i.projectId, session, async (c, t, owner, h, now) => {
          const l = h.at(-1)?.lifetime; fact(l && roadmapFingerprint(identity(l)) === roadmapFingerprint(i));
          if (purpose === "create") { fact(p && l.workerId === workerId && ["preparing", "prepared"].includes(l.phase) && roadmapFingerprint(p) === l.profileFingerprint); await active(c, t, owner, p); }
          else { fact(l.phase === "cleanup" && l.terminal !== null && record && record.identity.specFingerprint === i.specFingerprint); await terminalProof(c, t, i.projectId, l); }
          return { contract: createSandboxExecutionContract(l.sandboxConfiguration), snapshot: l.sandbox,
            authority: workerSandboxAuthority(l, now, purpose !== "create"), repository: p?.repository ?? record!.repository };
        });
      },
    })) });
  }
  return Object.freeze({
    runtimeDispatchAllowed: false as const,
    async createExecutorFence(input: unknown, session: unknown) {
      try {
        const { r, l } = await get(input, session), p = await resolve(l, r.projectId, session);
        return await locked(r.projectId, session, async (c, t, owner, h) => {
          const current = h.at(-1)!.lifetime;
          fact(current.lifetimeId === l.lifetimeId && current.workerId === workerId && current.phase === "start_intent" && current.profileFingerprint === roadmapFingerprint(p));
          await active(c, t, owner, p);
          return createWorkerLifetimeStartFence(workerId, p, session, config.profileSource);
        });
      } catch { return null; }
    },
    async claim(input: unknown, session: unknown) {
      try {
        const r = exactOwnData(input, ["projectId", "projectTaskId", "developmentRunId", "commandId"]);
        fact(r && [r.projectId, r.projectTaskId, r.developmentRunId, r.commandId].every(id) && !(r.commandId as string).startsWith("sys."));
        const p = await resolve(r as unknown as { projectTaskId: string; developmentRunId: string }, r.projectId as string, session);
        return await locked(p.projectId, session, async (c, t, owner, h, now) => {
          await active(c, t, owner, p);
          const fingerprint = roadmapFingerprint(["worker-claim.v1", r, roadmapFingerprint(p)]), replay = h.find(e => e.commandId === r.commandId);
          if (replay) { fact(replay.requestFingerprint === fingerprint); return publicState("idempotent", replay.lifetime, replay.revision); }
          fact(!h.length || h.at(-1)!.lifetime.phase === "released");
          await noPriorExecution(c, t.workspaceDatabaseId, p.projectId);
          const lifetimeId = roadmapFingerprint([t.workspaceId, p.projectId, p.developmentRunId, p.attemptNumber, p.authorityGeneration, p.intentFingerprint]);
          fact(!h.some(e => e.lifetime.lifetimeId === lifetimeId));
          const l: WorkerLifetime = { lifetimeId, workerId, projectTaskId: p.projectTaskId, developmentRunId: p.developmentRunId, attemptNumber: p.attemptNumber,
            authorityGeneration: p.authorityGeneration, intentFingerprint: p.intentFingerprint, profileFingerprint: roadmapFingerprint(p), ownerId: owner,
            phase: "admitted", terminal: null, resultFingerprint: null, ...admitWorkerSandbox(p, lifetimeId, workerId, now) };
          const e = await appendWorkerJournal(c, t.workspaceDatabaseId, p.projectId, h, r.commandId as string, fingerprint, l);
          return publicState("applied", l, e.revision);
        });
      } catch { return deny(); }
    },
    async prepare(input: unknown, session: unknown) {
      try {
        const { r, l } = await get(input, session), p = await resolve(l, r.projectId, session);
        const prepared = await locked(r.projectId, session, async (c, t, owner, h, now) => {
          await active(c, t, owner, p); const current = h.at(-1)!.lifetime;
          fact(current.lifetimeId === l.lifetimeId && current.workerId === workerId && current.profileFingerprint === roadmapFingerprint(p));
          const prior = h.find(e => e.commandId === r.commandId); if (prior) fact(prior.requestFingerprint === roadmapFingerprint(["prepare", r]));
          if (current.phase === "prepared") return current;
          fact(["admitted", "preparing"].includes(current.phase));
          if (current.phase === "preparing") return current;
          const next: WorkerLifetime = { ...current, phase: "preparing", sandbox: transition(current, { type: "prepare" }, now) };
          await appendWorkerJournal(c, t.workspaceDatabaseId, r.projectId, h, r.commandId, roadmapFingerprint(["prepare", r]), next); return next;
        });
        if (prepared.phase !== "prepared") {
          const adapter = await createGitWorktreeAdapter({ sandboxRoot: config.sandboxRoot, storage: port(session) });
          const d = await adapter.create(operation(prepared)); fact(d.verdict === "allow" && d.resource);
          return await locked(r.projectId, session, async (c, t, owner, h, now) => {
            await active(c, t, owner, p); const current = h.at(-1)!.lifetime; fact(current.lifetimeId === l.lifetimeId && current.phase === "preparing" && current.workerId === workerId);
            const next: WorkerLifetime = { ...current, phase: "prepared", sandbox: transition(current, { type: "ready", evidence: { id: "worktree-ready", sha256: roadmapFingerprint(d.resource), sizeBytes: 1 } }, now) };
            const e = await appendWorkerJournal(c, t.workspaceDatabaseId, r.projectId, h, `sys.ready.${h.length}`, roadmapFingerprint(["ready", r]), next); return publicState("applied", next, e.revision);
          });
        }
        return await locked(r.projectId, session, async (_c, _t, _o, h) => publicState(h.some(e => e.commandId === r.commandId) ? "idempotent" : "observed", prepared, h.length));
      } catch { return deny(); }
    },
    async armStart(input: unknown, session: unknown) {
      try {
        const { r, l } = await get(input, session), p = await resolve(l, r.projectId, session);
        return await locked(r.projectId, session, async (c, t, owner, h) => {
          await active(c, t, owner, p); const current = h.at(-1)!.lifetime;
          fact(current.lifetimeId === l.lifetimeId && current.workerId === workerId && current.profileFingerprint === roadmapFingerprint(p));
          const digest = roadmapFingerprint(["start-intent", r]), replay = h.find(e => e.commandId === r.commandId);
          if (replay) { fact(replay.requestFingerprint === digest); return publicState("idempotent", replay.lifetime, replay.revision); }
          fact(current.phase === "prepared");
          const next: WorkerLifetime = { ...current, phase: "start_intent" };
          const e = await appendWorkerJournal(c, t.workspaceDatabaseId, r.projectId, h, r.commandId, digest, next); return publicState("applied", next, e.revision);
        });
      } catch { return deny(); }
    },
    async observeTerminal(input: unknown, session: unknown) {
      try {
        const { r, l } = await get(input, session);
        return await locked(r.projectId, session, async (c, t, _owner, h, now) => {
          const current = h.at(-1)!.lifetime; fact(current.lifetimeId === l.lifetimeId);
          const prior = h.find(e => e.commandId === r.commandId); if (prior) fact(prior.requestFingerprint === roadmapFingerprint(["terminal", r]));
          if (["terminal", "cleanup", "released"].includes(current.phase)) return publicState("observed", current, h.length);
          const { terminal, resultFingerprint } = await terminalProof(c, t, r.projectId, current);
          const next: WorkerLifetime = { ...current, phase: "terminal", terminal, resultFingerprint, sandbox: transition(current, { type: "cancel" }, now) };
          const e = await appendWorkerJournal(c, t.workspaceDatabaseId, r.projectId, h, r.commandId, roadmapFingerprint(["terminal", r]), next); return publicState("applied", next, e.revision);
        });
      } catch { return deny(); }
    },
    async cleanup(input: unknown, session: unknown) {
      try {
        const { r, l } = await get(input, session);
        const pending = await locked(r.projectId, session, async (c, t, _o, h, now) => {
          const current = h.at(-1)!.lifetime; fact(current.lifetimeId === l.lifetimeId);
          const prior = h.find(e => e.commandId === r.commandId); if (prior) fact(prior.requestFingerprint === roadmapFingerprint(["cleanup", r]));
          if (current.phase === "released") return current;
          fact(current.terminal && ["terminal", "cleanup"].includes(current.phase));
          await terminalProof(c, t, r.projectId, current);
          if (current.sandbox.cleanup.status === "running") return current;
          const next: WorkerLifetime = { ...current, phase: "cleanup", sandbox: transition(current, { type: "begin_cleanup" }, now) };
          await appendWorkerJournal(c, t.workspaceDatabaseId, r.projectId, h, r.commandId, roadmapFingerprint(["cleanup", r]), next); return next;
        });
        if (pending.phase === "released") return await locked(r.projectId, session, async (_c, _t, _o, h) => publicState(h.some(e => e.commandId === r.commandId) ? "idempotent" : "observed", pending, h.length));
        const empty = await storage.withExclusive(config.sandboxRoot, async lease => {
          if (await lease.read(resourceKey(identity(pending)))) return null;
          fact(readProfile);
          const p = boundedData(Reflect.apply(readProfile, undefined, [])) as TrustedRuntimeProfile;
          fact(roadmapFingerprint(p) === pending.profileFingerprint);
          await validateRepository(p.repository);
          const slot = join(config.sandboxRoot, resourceKey(identity(pending)));
          fact(await absent(slot) && !(await inspectWorktrees(p.repository)).some(w => w.path === slot || w.path.startsWith(`${slot}/`)));
          return locked(r.projectId, session, async (c, t, _o, h, now) => {
            const current = h.at(-1)!.lifetime; fact(current.lifetimeId === l.lifetimeId && current.phase === "cleanup" && current.terminal === "never_started");
            await terminalProof(c, t, r.projectId, current);
            const next: WorkerLifetime = { ...current, phase: "released", sandbox: transition(current, { type: "finish_cleanup", worktreeId: current.sandbox.spec.checkout.worktreeId, outcome: "completed" }, now) };
            const e = await appendWorkerJournal(c, t.workspaceDatabaseId, r.projectId, h, `sys.release.${h.length}`, roadmapFingerprint(["release-empty", r]), next); return publicState("applied", next, e.revision);
          });
        });
        if (empty) return empty;
        const adapter = await createGitWorktreeAdapter({ sandboxRoot: config.sandboxRoot, storage: port(session) });
        const decision = await adapter.cleanup(operation(pending));
        // No resource was ever prepared: absence of a record is insufficient if preparation
        // might have run. A crashed/unknown callback retains storage lock; no auto takeover.
        fact(decision.verdict === "allow" && decision.resource && decision.resource.state === "removed");
        return await storage.withExclusive(config.sandboxRoot, async lease => {
          const record = await lease.read(resourceKey(identity(pending))); fact(record && record.state === "removed" && record.cleanup === "completed");
          await validateRepository(record.repository); fact(await absent(record.path) && !(await inspectWorktrees(record.repository)).some(w => w.path === record.path));
          return locked(r.projectId, session, async (c, t, _o, h, now) => {
            const current = h.at(-1)!.lifetime; fact(current.lifetimeId === l.lifetimeId && current.phase === "cleanup");
            await terminalProof(c, t, r.projectId, current);
            const next: WorkerLifetime = { ...current, phase: "released", sandbox: transition(current, { type: "finish_cleanup", worktreeId: current.sandbox.spec.checkout.worktreeId, outcome: "completed" }, now) };
            const e = await appendWorkerJournal(c, t.workspaceDatabaseId, r.projectId, h, `sys.release.${h.length}`, roadmapFingerprint(["release", r]), next); return publicState("applied", next, e.revision);
          });
        });
      } catch { return deny(); }
    },
  });
}
