import { randomUUID } from "node:crypto";
import type { WorkflowRuntimeSqlClient } from "../db/workflow-runtime-store";
import type { ControllerPreparedFrame } from "./controller-preparation";
// @ts-expect-error Direct Node TypeScript requires extension.
import { exactOwnData, inTransaction } from "../db/executor-start-transaction.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { lockRoadmapProject } from "../db/roadmap-store.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { recordRoadmapOwnerCommand } from "../roadmap/roadmap-owner-commands.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFingerprint } from "../roadmap/roadmap-contract.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { freezeDeep, boundedData } from "../local-handoff/local-handoff-policy.ts";

export const financialRiskAcknowledgements = Object.freeze({ internalReservationIsNotInvoiceCap: true,
  sessionLimitIsBestEffort: true, actualChargesMayExceedSessionLimit: true,
  guaranteedMaximumChargeNotEstablished: true, timeoutDoesNotProveTermination: true });
const requireFact: (v: unknown) => asserts v = v => { if (!v) throw Error("financial_risk_consent_unavailable"); };
const name = (stage: string, value: unknown) => `fr-${stage}-${roadmapFingerprint(value).slice(0, 28)}`;
const blocked = () => Object.freeze({ status: "blocked" as const, runtimeDispatchAllowed: false as const });
/** A protected frame is a binding, never approval. Decision authority stays in the existing
 * approval tables. Journal anchors detect any request/decision/audit tampering. No IO here. */
export function createControllerFinancialRiskConsent(f: ControllerPreparedFrame, authenticate: () => Promise<boolean>, locks: Readonly<{principal(c: WorkflowRuntimeSqlClient): Promise<void>; authority(c: WorkflowRuntimeSqlClient): Promise<void>}>) {
  requireFact(typeof locks?.principal === "function" && typeof locks?.authority === "function");
  const workspace = f.tenant.workspaceDatabaseId, owner = f.g.ownerId;
  const binding = freezeDeep({ version: 1, workspaceId: workspace, domainWorkspaceId: f.g.workspaceId, ownerId: owner,
    projectId: f.g.projectId, projectTaskId: f.g.projectTaskId, planId: f.profile.planId,
    planRevision: f.profile.planRevision, planFingerprint: f.profile.planFingerprint, planApprovalId: f.profile.approvalRequestId,
    developmentRunId: f.profile.developmentRunId, attemptNumber: f.profile.attemptNumber, authorityGeneration: f.profile.authorityGeneration,
    repositoryId: f.profile.repository.repositoryId, repositoryRevision: f.profile.repositoryRevision,
    repositoryUrl: f.profile.repositoryUrl, baseline: f.profile.baseline, profileFingerprint: roadmapFingerprint(f.profile),
    invocationFingerprint: roadmapFingerprint(f.invocation), requestFingerprint: f.request.requestFingerprint,
    target: { ...f.g.target }, financialPolicy: { ...f.g.financialPolicy }, providerRequestedLimitCents: f.request.providerBudgetDefenseEvidence.limitCents,
    scopeFingerprint: roadmapFingerprint([f.g.readPaths, f.g.writePaths]), receiptFingerprint: roadmapFingerprint(f.receipt) });
  const consentId = name("approve", [workspace, f.g.projectId, f.profile.developmentRunId, f.profile.attemptNumber]);
  const revokeId = name("revoke", consentId), consumeId = name("consume", [workspace, f.profile.developmentRunId, f.profile.attemptNumber]);
  const postId = name("post", consumeId);
  async function lock(c: WorkflowRuntimeSqlClient) {
    await locks.principal(c); await lockRoadmapProject(c, f.tenant, f.g.projectId); await locks.authority(c);
  }
  async function read(c: WorkflowRuntimeSqlClient, id: string) {
    const r = await c.query("select intent_fingerprint,result from roadmap_owner_commands where workspace_id=$1 and command_id=$2", [workspace, id]);
    requireFact(r.rowCount <= 1); if (!r.rowCount) return null;
    const value = r.rows[0].result as Record<string, unknown>;
    requireFact(value && r.rows[0].intent_fingerprint === roadmapFingerprint(value)); return value;
  }
  async function paired(c: WorkflowRuntimeSqlClient, event: string, value: Readonly<Record<string, unknown>>) {
    const r = await c.query("select metadata,actor_user_id::text from audit_events where workspace_id=$1 and event_type=$2 and metadata->>'consentId'=$3 limit 2", [workspace, event, consentId]);
    requireFact(r.rowCount === 1 && r.rows[0].actor_user_id === owner && roadmapFingerprint(r.rows[0].metadata) === roadmapFingerprint(value));
  }
  async function record(c: WorkflowRuntimeSqlClient, id: string, event: string, value: Readonly<Record<string, unknown>>) {
    await recordRoadmapOwnerCommand(c, f.tenant, id, roadmapFingerprint(value), value);
    const r = await c.query("insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata) values($1,$2,$3,'approval_request',$4,$5::jsonb) returning id",
      [workspace, owner, event, value.approvalRequestId, JSON.stringify(value)]); requireFact(r.rowCount === 1);
    await paired(c, event, value); // Contradictory/orphan audit must roll back this checkpoint, including final POST.
  }
  async function snapshots(c: WorkflowRuntimeSqlClient, approvalRequestId: unknown) {
    const r = await c.query(`select to_jsonb(r) as request,to_jsonb(d) as decision from approval_requests r
      join approval_decisions d on d.workspace_id=r.workspace_id and d.approval_request_id=r.id
      where r.workspace_id=$1 and r.id=$2`, [workspace, approvalRequestId]);
    requireFact(r.rowCount === 1); return r.rows[0];
  }
  async function valid(c: WorkflowRuntimeSqlClient, id: string) {
    requireFact(id === consentId); const anchor = await read(c, id); requireFact(anchor);
    requireFact(roadmapFingerprint(anchor.binding) === roadmapFingerprint(binding)
      && roadmapFingerprint(anchor.acknowledgements) === roadmapFingerprint(financialRiskAcknowledgements));
    const now = await c.query("select extract(epoch from clock_timestamp())*1000 as now");
    requireFact(Number(now.rows[0].now) < Number(anchor.expiresAt));
    const row = await snapshots(c, anchor.approvalRequestId);
    requireFact(roadmapFingerprint(row) === anchor.decisionFingerprint);
    await paired(c, "development.financial_risk_approved", anchor);
    requireFact(!await read(c, revokeId));
    const revoked = await c.query("select 1 from audit_events where workspace_id=$1 and event_type='development.financial_risk_revoked' and metadata->>'consentId'=$2", [workspace, consentId]);
    requireFact(revoked.rowCount === 0); return anchor;
  }
  async function approve(input: unknown) {
    try {
      requireFact(await authenticate());
      const r = exactOwnData(boundedData(input), ["commandId", "requestFingerprint", "expiresAt", "acknowledgements"]);
      requireFact(r && typeof r.commandId === "string" && /^[a-z0-9][a-z0-9._-]{0,39}$/u.test(r.commandId)
        && r.requestFingerprint === binding.requestFingerprint && Number.isSafeInteger(r.expiresAt)
        && roadmapFingerprint(r.acknowledgements) === roadmapFingerprint(financialRiskAcknowledgements));
      return await inTransaction(f.database, async c => {
        await lock(c);
        const prior = await read(c, consentId);
        if (prior) {
          requireFact(prior.commandId === r.commandId && prior.expiresAt === r.expiresAt); await valid(c, consentId);
          return Object.freeze({ status: "approved" as const, consentId, runtimeDispatchAllowed: false as const });
        }
        const clock = await c.query("select extract(epoch from clock_timestamp())*1000 as now");
        requireFact(Number(r.expiresAt) > Number(clock.rows[0].now) && Number(r.expiresAt) <= Number(clock.rows[0].now) + 60000);
        const approvalRequestId = randomUUID(), decisionId = randomUUID();
        const payload = { binding, acknowledgements: financialRiskAcknowledgements, expiresAt: r.expiresAt };
        await c.query(`insert into approval_requests(id,workspace_id,action_type,status,risk_level,requested_by,approved_by,allowed_approver_role_codes,original_payload,final_payload,resolved_at)
          values($1,$2,'development_financial_residual_risk','approved','critical',$3,$3,array['owner'],$4::jsonb,$4::jsonb,clock_timestamp())`, [approvalRequestId,workspace,owner,JSON.stringify(payload)]);
        await c.query("insert into approval_decisions(id,workspace_id,approval_request_id,decision,decided_by_actor_id,command_id) values($1,$2,$3,'approved',$4,$5)", [decisionId,workspace,approvalRequestId,owner,r.commandId]);
        const anchor = { consentId, approvalRequestId, binding, acknowledgements: financialRiskAcknowledgements, commandId: r.commandId, expiresAt: r.expiresAt,
          decisionFingerprint: roadmapFingerprint(await snapshots(c, approvalRequestId)) };
        await record(c, consentId, "development.financial_risk_approved", anchor);
        return Object.freeze({ status: "approved" as const, consentId, runtimeDispatchAllowed: false as const });
      });
    } catch { return blocked(); }
  }
  async function revoke(input: unknown) {
    try {
      requireFact(await authenticate()); const r = exactOwnData(boundedData(input),["consentId"]); requireFact(r?.consentId === consentId);
      return await inTransaction(f.database, async c => {
        await lock(c); const anchor = await read(c,consentId); requireFact(anchor && roadmapFingerprint(anchor.binding) === roadmapFingerprint(binding));
        const value = { consentId,approvalRequestId:anchor.approvalRequestId,bindingFingerprint:roadmapFingerprint(binding) };
        const old = await read(c,revokeId); if (old) { requireFact(roadmapFingerprint(old) === roadmapFingerprint(value)); await paired(c,"development.financial_risk_revoked",old); }
        else await record(c,revokeId,"development.financial_risk_revoked",value);
        return Object.freeze({ status:"revoked" as const,runtimeDispatchAllowed:false as const });
      });
    } catch { return blocked(); }
  }
  // Called in the SAME transaction as durable START, after the shared project guard.
  async function consume(c: WorkflowRuntimeSqlClient, id: string) {
    const anchor = await valid(c,id); requireFact(!await read(c,consumeId));
    await record(c,consumeId,"development.financial_risk_consumed",{consentId,approvalRequestId:anchor.approvalRequestId,bindingFingerprint:roadmapFingerprint(binding)});
  }
  // Last pre-POST fence consumes its own marker: lost ACK can never become another POST.
  async function beforePost(id: string, transmission: (c: WorkflowRuntimeSqlClient) => Promise<unknown>) {
    try { requireFact(await authenticate()); return await inTransaction(f.database,async c=>{
      await lock(c); await transmission(c); const anchor=await valid(c,id), used=await read(c,consumeId); requireFact(used);
      requireFact(roadmapFingerprint(used) === roadmapFingerprint({consentId,approvalRequestId:anchor.approvalRequestId,bindingFingerprint:roadmapFingerprint(binding)}));
      await paired(c,"development.financial_risk_consumed",used); requireFact(!await read(c,postId));
      await record(c,postId,"development.financial_risk_post_fenced",{consentId,approvalRequestId:anchor.approvalRequestId,bindingFingerprint:roadmapFingerprint(binding)});
      return true;
    }); } catch { return false; }
  }
  async function check(id: string) {
    requireFact(await authenticate()); return inTransaction(f.database,async c=>{await lock(c); await valid(c,id);requireFact(!await read(c,consumeId));return true;});
  }
  return Object.freeze({approve,revoke,lock,consume,beforePost,check,consentId,binding});
}
