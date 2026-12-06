import type { WorkflowRuntimeSqlClient } from "../db/workflow-runtime-store";
import type { EpicCommand, EpicOperation, EpicResult, EpicSnapshot, EpicMembership, EpicMemberFact } from "./epic-contract";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { captureRoadmapConfig, lockRoadmapProject } from "../db/roadmap-store.ts";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { capturedMethod, exactOwnData, inTransaction } from "../db/executor-start-transaction.ts";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { resolveUserId, lockOwnerAuthority, Conflict, Unavailable } from "../tasks/owner-task-mutations.ts";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { isTaskKey } from "../tasks/project-task.ts";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { normalizeEpicCommand, epicHash, epicOutcome, epicTransitions, parseEpicSnapshot, parseEpicMembership, parseEpicMembers, parseEpicResult } from "./epic-contract.ts";

class Invalid extends Error {}
const sqlCode = (error: unknown): string | null => {
  try {
    const f = typeof error === "object" && error !== null ? Object.getOwnPropertyDescriptor(error, "code") : undefined;
    return f && "value" in f && typeof f.value === "string" && /^[A-Z0-9]{5}$/u.test(f.value) ? f.value : null;
  } catch { return null; }
};
export type EpicReadResult = Readonly<{ status: "available"; epic: EpicSnapshot; members: readonly EpicMemberFact[]; membersFingerprint: string }>
  | Readonly<{ status: "invalid_input" | "unauthenticated" | "unavailable" }>;
export type EpicMembershipReadResult = Readonly<{ status: "available"; membership: EpicMembership | null }> | Readonly<{ status: "invalid_input" | "unauthenticated" | "unavailable" }>;

/** Server-internal, request-scoped Owner boundary. No HTTP, UI, runtime or executor operation. */
export function createEpicOwnerCommands(raw: unknown) {
  const { database, tenant, fields } = captureRoadmapConfig(raw, ["identitySource"]);
  const resolve = capturedMethod(fields.identitySource, "resolve");
  if (!resolve) throw new Error("Invalid Epic Owner identity source.");
  async function identity(): Promise<string | null> { return typeof window === "undefined" ? resolveUserId(resolve!) : null; }
  async function readAuthority(c: WorkflowRuntimeSqlClient, actor: string, projectId: string, activeOnly = false) {
    await lockOwnerAuthority(c, tenant, actor);
    const r = await c.query(`/* epic:read-project */ select p.project_key from projects p join workspaces w on w.id=p.workspace_id where p.workspace_id=$1 and p.project_key=$2 and p.status=any($3::text[]) and w.status in ('active','demo') for share of p,w`, [tenant.workspaceDatabaseId, projectId, activeOnly ? ["active"] : ["active", "paused"]]);
    if (r.rowCount !== 1) throw new Unavailable();
  }
  async function replay(c: WorkflowRuntimeSqlClient, command: EpicCommand, fp: string): Promise<EpicResult | null> {
    const q = await c.query(`/* epic:replay */ select intent_fingerprint,result from roadmap_owner_commands where workspace_id=$1 and command_id=$2`, [tenant.workspaceDatabaseId, command.commandId]);
    if (!q.rowCount) return null;
    if (q.rows[0].intent_fingerprint !== fp) throw new Conflict();
    await c.query(`/* epic:verify-command */ select epic_validate_command($1,$2)`, [tenant.workspaceDatabaseId, command.commandId]);
    const result = parseEpicResult(q.rows[0].result);
    if (!result || result.projectId !== command.projectId) throw new Unavailable();
    const evidence = await c.query(`select semantic_payload,semantic_fingerprint,result_fingerprint from roadmap_epic_command_evidence where workspace_id=$1 and command_id=$2`, [tenant.workspaceDatabaseId, command.commandId]);
    const e = evidence.rows[0];
    if (evidence.rowCount !== 1 || epicHash(["pac.epic.evidence.v1", e.semantic_payload]) !== result.semanticEvidenceFingerprint || e.semantic_fingerprint !== result.semanticEvidenceFingerprint || epicHash(["pac.epic.result.v1", result]) !== e.result_fingerprint) throw new Unavailable();
    return Object.freeze({ ...result, status: "replayed" });
  }
  async function lockEpic(c: WorkflowRuntimeSqlClient, projectId: string, epicId: string): Promise<EpicSnapshot> {
    const r = await c.query(`/* epic:lock */ select epic_snapshot(e) as snapshot from roadmap_epics e where workspace_id=$1 and project_key=$2 and epic_key=$3 for update`, [tenant.workspaceDatabaseId, projectId, epicId]);
    const e = r.rowCount === 1 && parseEpicSnapshot(r.rows[0].snapshot, tenant.workspaceDatabaseId);
    if (!e) throw new Unavailable();
    return e;
  }
  async function finish(c: WorkflowRuntimeSqlClient, actor: string, operation: EpicOperation, command: EpicCommand): Promise<EpicResult> {
    const r = await c.query(`/* epic:finish */ select epic_finish_command($1,$2,$3,$4,$5,$6::jsonb) as result`, [tenant.workspaceDatabaseId, command.projectId, command.commandId, actor, operation, JSON.stringify(command)]);
    const result = r.rowCount === 1 && parseEpicResult(r.rows[0].result);
    if (!result) throw new Unavailable();
    await c.query(`select epic_validate_command($1,$2)`, [tenant.workspaceDatabaseId, command.commandId]);
    return result;
  }
  async function mutate(operation: EpicOperation, input: unknown): Promise<EpicResult> {
    const command = normalizeEpicCommand(operation, input); if (!command) return epicOutcome("invalid_input");
    const actor = await identity(); if (!actor) return epicOutcome("unauthenticated");
    const fp = epicHash(["pac.epic.intent.v1", tenant.workspaceDatabaseId, actor, operation, command]);
    let finished = false;
    try {
      return await inTransaction(database, async c => {
        await lockOwnerAuthority(c, tenant, actor); await lockRoadmapProject(c, tenant, command.projectId);
        const old = await replay(c, command, fp); if (old) { finished = true; return old; }
        if (operation === "createEpic") {
          const exists = await c.query(`select epic_key from roadmap_epics where workspace_id=$1 and project_key=$2 and epic_key=$3`, [tenant.workspaceDatabaseId, command.projectId, command.epicId]);
          if (exists.rowCount) throw new Conflict();
          await c.query(`insert into roadmap_epics(workspace_id,project_key,epic_key,metadata,status,revision,last_command_id,last_actor_id,intent_fingerprint) values($1,$2,$3,$4::jsonb,'draft',1,$5,$6,$7)`, [tenant.workspaceDatabaseId, command.projectId, command.epicId, JSON.stringify(command.metadata), command.commandId, actor, fp]);
        } else if (operation === "changeTaskEpicMembership") {
          for (const id of [...new Set([command.sourceEpicId, command.destinationEpicId].filter((x): x is string => typeof x === "string"))].sort()) {
            const e = await lockEpic(c, command.projectId, id);
            if (e.revision !== (id === command.sourceEpicId ? command.expectedSourceRevision : command.expectedDestinationRevision) || e.status === "completed" || e.status === "cancelled") throw new Conflict();
          }
          const t = await c.query(`/* epic:task-lock */ select status,state_version from project_tasks where workspace_id=$1 and project_key=$2 and task_key=$3 for update`, [tenant.workspaceDatabaseId, command.projectId, command.taskId]);
          if (t.rowCount !== 1) throw new Unavailable();
          if (t.rows[0].state_version !== command.expectedTaskVersion || !["draft", "ready"].includes(t.rows[0].status as string)) throw new Conflict();
          const safe = await c.query(`select epic_prework($1,$2,$3) as safe`, [tenant.workspaceDatabaseId, command.projectId, command.taskId]);
          if (safe.rows[0]?.safe !== true) throw new Conflict();
          const r = await c.query(`select membership_revision,epic_key from roadmap_task_epic_memberships where workspace_id=$1 and project_key=$2 and task_key=$3 for update`, [tenant.workspaceDatabaseId, command.projectId, command.taskId]);
          if (r.rowCount ? r.rows[0].membership_revision !== command.expectedMembershipRevision || r.rows[0].epic_key !== command.sourceEpicId : command.expectedMembershipRevision !== 0 || command.sourceEpicId !== null) throw new Conflict();
          const values = [tenant.workspaceDatabaseId, command.projectId, command.taskId, command.destinationEpicId, command.commandId, actor, fp, command.expectedTaskVersion];
          if (!r.rowCount) await c.query(`insert into roadmap_task_epic_memberships(workspace_id,project_key,task_key,epic_key,membership_revision,last_command_id,last_actor_id,intent_fingerprint,task_version_before) values($1,$2,$3,$4,1,$5,$6,$7,$8)`, values);
          else await c.query(`update roadmap_task_epic_memberships set epic_key=$4,membership_revision=membership_revision+1,last_command_id=$5,last_actor_id=$6,intent_fingerprint=$7,task_version_before=$8 where workspace_id=$1 and project_key=$2 and task_key=$3`, values);
        } else {
          const e = await lockEpic(c, command.projectId, command.epicId as string);
          if (e.revision !== command.expectedEpicRevision) throw new Conflict();
          if (operation === "editEpicMetadata") {
            if (epicHash(e.metadata) === epicHash(command.metadata)) throw new Invalid();
            if (e.status === "completed" || e.status === "cancelled") throw new Conflict();
            await c.query(`update roadmap_epics set metadata=$4::jsonb,revision=revision+1,last_command_id=$5,last_actor_id=$6,intent_fingerprint=$7 where workspace_id=$1 and project_key=$2 and epic_key=$3`, [tenant.workspaceDatabaseId, command.projectId, command.epicId, JSON.stringify(command.metadata), command.commandId, actor, fp]);
          } else {
            if (command.expectedEpicFingerprint !== e.fingerprint) throw new Conflict();
            if (command.nextStatus === e.status) throw new Invalid();
            if (!epicTransitions[e.status].includes(command.nextStatus as EpicSnapshot["status"])) throw new Conflict();
            const completion = command.nextStatus === "completed" ? JSON.stringify({ statement: command.attestation, expectedMembersFingerprint: command.expectedMembersFingerprint }) : null;
            await c.query(`update roadmap_epics set status=$4,blocker_reason=$5,completion=$6::jsonb,revision=revision+1,last_command_id=$7,last_actor_id=$8,intent_fingerprint=$9 where workspace_id=$1 and project_key=$2 and epic_key=$3`, [tenant.workspaceDatabaseId, command.projectId, command.epicId, command.nextStatus, command.nextStatus === "blocked" ? command.reason : null, completion, command.commandId, actor, fp]);
          }
        }
        const result = await finish(c, actor, operation, command); finished = true; return result;
      });
    } catch (error) {
      if (error instanceof Invalid) return epicOutcome("invalid_input");
      if (error instanceof Conflict) return epicOutcome("conflict");
      // Unique key races across projects and lost COMMIT acknowledgments reconcile evidence ONLY.
      if (finished || sqlCode(error) === "23505") {
        try {
          return await inTransaction(database, async c => { await readAuthority(c, actor, command.projectId, true); return await replay(c, command, fp) ?? epicOutcome("recovery_required"); });
        } catch (reconcile) { return epicOutcome(reconcile instanceof Conflict ? "conflict" : "recovery_required"); }
      }
      return epicOutcome(["23514", "23503"].includes(sqlCode(error) ?? "") ? "conflict" : "unavailable");
    }
  }
  async function getEpic(input: unknown): Promise<EpicReadResult> {
    const f = exactOwnData(input, ["projectId", "epicId"]); if (!f || !isTaskKey(f.projectId) || !isTaskKey(f.epicId)) return epicOutcome("invalid_input");
    const actor = await identity(); if (!actor) return epicOutcome("unauthenticated");
    try {
      return await inTransaction(database, async c => {
        await readAuthority(c, actor, f.projectId as string);
        await c.query(`/* epic:read-guard */ select project_key from roadmap_project_guards where workspace_id=$1 and project_key=$2 for share`, [tenant.workspaceDatabaseId, f.projectId]);
        const r = await c.query(`select epic_snapshot(e) as snapshot from roadmap_epics e where workspace_id=$1 and project_key=$2 and epic_key=$3 for share`, [tenant.workspaceDatabaseId, f.projectId, f.epicId]);
        const epic = r.rowCount === 1 && parseEpicSnapshot(r.rows[0].snapshot, tenant.workspaceDatabaseId); if (!epic) throw new Unavailable();
        const history = await c.query(`select after_snapshot from roadmap_epic_events where workspace_id=$1 and project_key=$2 and epic_key=$3 and next_revision=$4`, [tenant.workspaceDatabaseId, f.projectId, f.epicId, epic.revision]);
        if (history.rowCount !== 1 || epicHash(history.rows[0].after_snapshot) !== epicHash(epic)) throw new Unavailable();
        await c.query(`select t.task_key from roadmap_task_epic_memberships m join project_tasks t on t.workspace_id=m.workspace_id and t.project_key=m.project_key and t.task_key=m.task_key where m.workspace_id=$1 and m.project_key=$2 and m.epic_key=$3 order by t.task_key collate "C" limit 257 for share of t`, [tenant.workspaceDatabaseId, f.projectId, f.epicId]);
        const members = await c.query(`select epic_members($1,$2,$3) as members`, [tenant.workspaceDatabaseId, f.projectId, f.epicId]);
        const facts = parseEpicMembers(members.rows[0]?.members); if (!facts) throw new Unavailable();
        return Object.freeze({ status: "available", epic, members: facts, membersFingerprint: epicHash(["pac.epic.members.v1", facts]) });
      });
    } catch { return epicOutcome("unavailable"); }
  }
  async function getTaskEpicMembership(input: unknown): Promise<EpicMembershipReadResult> {
    const f = exactOwnData(input, ["projectId", "taskId"]); if (!f || !isTaskKey(f.projectId) || !isTaskKey(f.taskId)) return epicOutcome("invalid_input");
    const actor = await identity(); if (!actor) return epicOutcome("unauthenticated");
    try {
      return await inTransaction(database, async c => {
        await readAuthority(c, actor, f.projectId as string);
        await c.query(`select project_key from roadmap_project_guards where workspace_id=$1 and project_key=$2 for share`, [tenant.workspaceDatabaseId, f.projectId]);
        const task = await c.query(`select task_key from project_tasks where workspace_id=$1 and project_key=$2 and task_key=$3 for share`, [tenant.workspaceDatabaseId, f.projectId, f.taskId]);
        if (task.rowCount !== 1) throw new Unavailable();
        const r = await c.query(`select epic_member_snapshot(m) as membership from roadmap_task_epic_memberships m where workspace_id=$1 and project_key=$2 and task_key=$3`, [tenant.workspaceDatabaseId, f.projectId, f.taskId]);
        if (!r.rowCount) return Object.freeze({ status: "available", membership: null });
        const membership = parseEpicMembership(r.rows[0].membership); if (!membership) throw new Unavailable();
        const e = await c.query(`select after_snapshot from roadmap_epic_membership_events where workspace_id=$1 and project_key=$2 and task_key=$3 and next_membership_revision=$4`, [tenant.workspaceDatabaseId, f.projectId, f.taskId, membership.revision]);
        if (e.rowCount !== 1 || epicHash(e.rows[0].after_snapshot) !== epicHash(membership)) throw new Unavailable();
        return Object.freeze({ status: "available", membership });
      });
    } catch { return epicOutcome("unavailable"); }
  }
  return Object.freeze({ createEpic: (input: unknown) => mutate("createEpic", input), editEpicMetadata: (input: unknown) => mutate("editEpicMetadata", input), transitionEpic: (input: unknown) => mutate("transitionEpic", input), changeTaskEpicMembership: (input: unknown) => mutate("changeTaskEpicMembership", input), getEpic, getTaskEpicMembership });
}
