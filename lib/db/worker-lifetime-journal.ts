import type { WorkflowRuntimeSqlClient } from "./workflow-runtime-store";
import type { SandboxExecutionConfiguration, SandboxExecutionSnapshot } from "../contracts/sandbox-execution";
import type { NormalizedExecutorInvocation } from "../contracts/executor-adapter";
import type { ExecutorControllerBinding } from "./executor-controller-binding";
import { isDeepStrictEqual } from "node:util";
// @ts-expect-error Direct Node TypeScript requires extension.
import { createSandboxExecutionContract } from "../contracts/sandbox-execution.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { workerStartFenceMatches } from "./worker-lifetime-start-fence.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { boundedData, freezeDeep } from "../local-handoff/local-handoff-policy.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFingerprint } from "../roadmap/roadmap-contract.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { exactOwnData } from "./executor-start-transaction.ts";

export type WorkerLifetime = Readonly<{
  lifetimeId: string; workerId: string; projectTaskId: string; developmentRunId: string; attemptNumber: number;
  authorityGeneration: number; intentFingerprint: string; profileFingerprint: string; ownerId: string;
  phase: "admitted" | "preparing" | "prepared" | "start_intent" | "start_committed" | "terminal" | "cleanup" | "released";
  terminal: "never_started" | "settled" | null; resultFingerprint: string | null;
  sandboxConfiguration: SandboxExecutionConfiguration; sandbox: SandboxExecutionSnapshot;
}>;
export type WorkerJournalEntry = Readonly<{ revision: number; commandId: string; requestFingerprint: string; previousFingerprint: string | null;
  lifetime: WorkerLifetime; fingerprint: string }>;
const equal = (a: unknown, b: unknown) => isDeepStrictEqual(boundedData(a), boundedData(b));
const eventType = "development.worker_lifetime.v1";
const enrollment = (projectId: string) => ({ schemaVersion: 1, kind: "worker_lifetime_enrollment", projectId });
const enrollmentKey = (projectId: string) => `worker-${roadmapFingerprint([projectId]).slice(0, 32)}`;
const hash = (v: unknown) => typeof v === "string" && /^[a-f0-9]{64}$/u.test(v);
function fact(v: unknown): asserts v { if (!v) throw Error("worker_lifetime_recovery_required"); }

/** Caller MUST own roadmap_project_guards UPDATE for this project. Complete bounded history,
 * contiguous hash chain; no timestamp ordering, silent truncation, TTL, PID or local lock.
 * All lifecycle writers use this one journal; direct DB-owner forgery is outside this boundary.
 */
export async function readWorkerJournal(client: WorkflowRuntimeSqlClient, workspace: string, projectId: string): Promise<readonly WorkerJournalEntry[]> {
  // Existing immutable command journal detects deletion of the complete mutable audit history.
  const marker = await client.query(`/* worker:enrollment */ select intent_fingerprint,result from roadmap_owner_commands where workspace_id=$1 and command_id=$2 limit 2`, [workspace, enrollmentKey(projectId)]);
  fact(marker.rowCount !== null && marker.rowCount <= 1 && marker.rows.length === marker.rowCount);
  if (marker.rowCount) fact(marker.rows[0].intent_fingerprint === roadmapFingerprint(enrollment(projectId)) && equal(marker.rows[0].result, enrollment(projectId)));
  const q = await client.query(`/* worker:journal */ select metadata from audit_events where workspace_id=$1
    and event_type=$2 and entity_type='project' and entity_id=(select id from projects where workspace_id=$1 and project_key=$3) limit 257`, [workspace, eventType, projectId]);
  fact(q.rowCount !== null && q.rowCount <= 256 && q.rows.length === q.rowCount);
  fact((q.rowCount === 0 && marker.rowCount === 0) || (q.rowCount > 0 && marker.rowCount === 1));
  const anchors = await client.query(`/* worker:checkpoints */ select intent_fingerprint,result from roadmap_owner_commands
    where workspace_id=$1 and result->>'kind'='worker_lifetime_checkpoint' and result->>'projectId'=$2 limit 257`, [workspace, projectId]);
  fact(anchors.rowCount === q.rowCount && anchors.rows.length === q.rows.length);
  const entries = q.rows.map(row => {
    const e = exactOwnData(boundedData(row.metadata), ["revision", "commandId", "requestFingerprint", "previousFingerprint", "lifetime", "fingerprint"]);
    fact(e && Number.isSafeInteger(e.revision) && (e.revision as number) > 0 && typeof e.commandId === "string" && /^[a-z0-9][a-z0-9._-]{0,63}$/u.test(e.commandId)
      && hash(e.requestFingerprint) && hash(e.fingerprint) && (e.previousFingerprint === null || hash(e.previousFingerprint)));
    const { fingerprint, ...payload } = e; fact(roadmapFingerprint(payload) === fingerprint);
    const l = exactOwnData(e.lifetime, ["lifetimeId", "workerId", "projectTaskId", "developmentRunId", "attemptNumber", "authorityGeneration", "intentFingerprint", "profileFingerprint", "ownerId", "phase", "terminal", "resultFingerprint", "sandboxConfiguration", "sandbox"]);
    fact(l && hash(l.lifetimeId) && hash(l.intentFingerprint) && hash(l.profileFingerprint) && typeof l.workerId === "string"
      && /^worker-[a-f0-9]{32}$/u.test(l.workerId) && Number.isSafeInteger(l.attemptNumber) && [1, 2, 3].includes(l.attemptNumber as number)
      && Number.isSafeInteger(l.authorityGeneration) && (l.authorityGeneration as number) >= 1
      && ["admitted", "preparing", "prepared", "start_intent", "start_committed", "terminal", "cleanup", "released"].includes(l.phase as string)
      && [null, "never_started", "settled"].includes(l.terminal as null)
      && (l.resultFingerprint === null || hash(l.resultFingerprint)));
    return freezeDeep(e) as unknown as WorkerJournalEntry;
  }).sort((a, b) => a.revision - b.revision);
  for (const e of entries) {
    const checkpoint = { schemaVersion: 1, kind: "worker_lifetime_checkpoint", projectId, revision: e.revision, fingerprint: e.fingerprint };
    fact(anchors.rows.filter(a => a.intent_fingerprint === roadmapFingerprint(checkpoint) && equal(a.result, checkpoint)).length === 1);
  }
  return validateWorkerHistory(entries, projectId);
}
function validateWorkerHistory(entries: readonly WorkerJournalEntry[], projectId: string) {
  let previous: WorkerJournalEntry | null = null;
  const commands = new Set<string>();
  for (const e of entries) {
    fact(e.revision === (previous?.revision ?? 0) + 1 && e.previousFingerprint === (previous?.fingerprint ?? null) && !commands.has(e.commandId));
    const l = e.lifetime, p = previous?.lifetime;
    const validated = createSandboxExecutionContract(l.sandboxConfiguration).validateSnapshot(l.sandbox);
    fact(validated.ok && l.sandbox.spec.projectId === projectId && l.sandbox.spec.executionId === `exec-${l.lifetimeId.slice(0, 40)}`);
    if (!p || p.lifetimeId !== l.lifetimeId) {
      fact((!p || p.phase === "released") && l.phase === "admitted" && l.terminal === null && l.resultFingerprint === null && l.sandbox.state === "admitted");
    } else {
      const immutable = (v: WorkerLifetime) => { const { phase: _phase, terminal: _terminal, resultFingerprint: _result, sandbox: _sandbox, ...rest } = v; void [_phase, _terminal, _result, _sandbox]; return rest; };
      fact(equal(immutable(p), immutable(l)) && equal(p.sandbox.spec, l.sandbox.spec));
      const transitions: Record<WorkerLifetime["phase"], readonly WorkerLifetime["phase"][]> = { admitted: ["preparing", "terminal"], preparing: ["prepared", "terminal"], prepared: ["start_intent", "terminal"], start_intent: ["start_committed", "terminal"], start_committed: ["terminal"], terminal: ["cleanup"], cleanup: ["cleanup", "released"], released: [] };
      fact(transitions[p.phase].includes(l.phase));
      fact(l.sandbox.revision >= p.sandbox.revision && equal(l.sandbox.events.slice(0, p.sandbox.events.length), p.sandbox.events));
      if (p.terminal !== null) fact(l.terminal === p.terminal && l.resultFingerprint === p.resultFingerprint);
      if (l.phase === "terminal") fact(l.terminal === "settled" ? hash(l.resultFingerprint) : l.terminal === "never_started" && l.resultFingerprint === null && !["start_intent", "start_committed"].includes(p.phase));
    }
    if (["admitted", "preparing", "prepared", "start_intent", "start_committed"].includes(l.phase)) fact(l.terminal === null && l.resultFingerprint === null);
    if (l.phase === "preparing") fact(l.sandbox.state === "preparing");
    if (["prepared", "start_intent", "start_committed"].includes(l.phase)) fact(l.sandbox.state === "ready");
    if (["terminal", "cleanup", "released"].includes(l.phase)) fact(l.terminal !== null && ["cancelled", "blocked", "failed", "completed"].includes(l.sandbox.state));
    if (l.phase === "released") fact(l.sandbox.cleanup.status === "completed" && l.sandbox.owner === null);
    commands.add(e.commandId); previous = e;
  }
  return freezeDeep(entries);
}
export async function appendWorkerJournal(client: WorkflowRuntimeSqlClient, workspace: string, projectId: string,
  history: readonly WorkerJournalEntry[], commandId: string, requestFingerprint: string, lifetime: WorkerLifetime): Promise<WorkerJournalEntry> {
  fact(history.length < 256 && !history.some(e => e.commandId === commandId) && /^[a-z0-9][a-z0-9._-]{0,63}$/u.test(commandId) && hash(requestFingerprint));
  const payload = { revision: history.length + 1, commandId, requestFingerprint, previousFingerprint: history.at(-1)?.fingerprint ?? null, lifetime };
  const entry = freezeDeep({ ...payload, fingerprint: roadmapFingerprint(payload) });
  validateWorkerHistory([...history, entry], projectId);
  if (!history.length) {
    const m = await client.query(`/* worker:enroll */ insert into roadmap_owner_commands(workspace_id,command_id,intent_fingerprint,result) values($1,$2,$3,$4::jsonb) on conflict do nothing returning command_id`,
      [workspace, enrollmentKey(projectId), roadmapFingerprint(enrollment(projectId)), JSON.stringify(enrollment(projectId))]);
    fact(m.rowCount === 1);
  }
  const r = await client.query(`/* worker:append */ insert into audit_events(workspace_id,event_type,entity_type,entity_id,metadata)
    select $1,$2,'project',id,$4::jsonb from projects where workspace_id=$1 and project_key=$3 returning id`, [workspace, eventType, projectId, JSON.stringify(entry)]);
  fact(r.rowCount === 1);
  const checkpoint = { schemaVersion: 1, kind: "worker_lifetime_checkpoint", projectId, revision: entry.revision, fingerprint: entry.fingerprint };
  const anchor = await client.query(`/* worker:checkpoint */ insert into roadmap_owner_commands(workspace_id,command_id,intent_fingerprint,result) values($1,$2,$3,$4::jsonb) on conflict do nothing returning command_id`,
    [workspace, `worker-evt-${roadmapFingerprint([projectId, entry.revision]).slice(0, 28)}`, roadmapFingerprint(checkpoint), JSON.stringify(checkpoint)]);
  fact(anchor.rowCount === 1); return entry;
}

/** Project enrollment is sticky even after RELEASE. Existing legacy/fake fixtures with no
 * enrollment keep their existing semantics. Every enrolled project's real start path is fenced.
 * Called under existing Controller project guard and accepted budget/exposure locks; no external work.
 */
export async function workerLifetimeStartPermission(client: WorkflowRuntimeSqlClient, workspace: string, projectId: string,
  invocation: NormalizedExecutorInvocation, binding: ExecutorControllerBinding | null, generation: number, startFence: unknown): Promise<boolean> {
  const h = await readWorkerJournal(client, workspace, projectId), l = h.at(-1)?.lifetime;
  if (!l) return true;
  return l.phase === "start_intent" && l.developmentRunId === invocation.attempt.developmentRunId
    && l.attemptNumber === invocation.attempt.number && l.authorityGeneration === generation
    && binding?.projectTaskId === l.projectTaskId && binding.intentFingerprint === l.intentFingerprint && workerStartFenceMatches(startFence, l);
}

export async function recordWorkerProviderStart(client: WorkflowRuntimeSqlClient, workspace: string, projectId: string, requestFingerprint: string) {
  const h = await readWorkerJournal(client, workspace, projectId), l = h.at(-1)?.lifetime;
  if (!l) return;
  fact(l.phase === "start_intent");
  await appendWorkerJournal(client, workspace, projectId, h, `sys.start.${h.length}`, requestFingerprint, { ...l, phase: "start_committed" });
}

/** Legacy direct model smoke ports cannot bypass an enrolled worker lifetime. */
export async function workerProjectUnenrolled(client: WorkflowRuntimeSqlClient, workspace: string, projectId: string) {
  return (await readWorkerJournal(client, workspace, projectId)).length === 0;
}
