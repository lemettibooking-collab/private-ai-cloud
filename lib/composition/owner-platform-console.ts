import type { WorkflowRuntimeDatabase } from '../db/workflow-runtime-store';
// @ts-expect-error Node TypeScript runtime extension.
import { createGitHubSessionIdentitySource } from '../auth/github-session-identity-source.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { snapshotProjectSession, lockProjectOwner } from '../projects/project-owner-access.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { createPostgresWorkflowRuntimeTenantResolver } from '../db/workflow-runtime-tenant.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { inTransaction, resolveUserId, Unavailable } from '../tasks/owner-task-mutations.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { parseProjectSelector } from '../projects/project-context.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { projectSummaryFromRow } from '../projects/project-registry.ts';
export type PlatformFilters = Readonly<{project?:unknown;model?:unknown;period?:unknown;status?:unknown}>;
const invocationStatuses=['running','succeeded','failed','outcome_unknown'];
const exposureStates=['reserved','prepared','start_committed','cancelled','reconciliation_required','settled'];
export function platformFilters(raw:PlatformFilters){
 const project=parseProjectSelector(raw.project),model=raw.model??'',period=raw.period??'30',status=raw.status??'';
 if(project.kind==='invalid'||typeof model!=='string'||model.length>128||!/^[a-zA-Z0-9._:/-]*$/u.test(model)
  ||!['1','7','30','90','all'].includes(period as string)||typeof status!=='string'||status!==''&&![...invocationStatuses,...exposureStates].includes(status))return null;
 return {project,model,period:period as string,status};
}
function count(raw:unknown){const n=typeof raw==='string'&&/^\d{1,16}$/u.test(raw)?Number(raw):raw;if(!Number.isSafeInteger(n)||(n as number)<0)throw new Unavailable();return n as number;}
function nullableCount(raw:unknown){return raw===null?null:count(raw);}
function safeLabel(raw:unknown){if(typeof raw!=='string'||raw.length>256||/[\u0000-\u001f\u007f]/u.test(raw)||/(sk-[a-z0-9_-]{8}|gh[pousr]_|github_pat_|bearer\s|private key|password\s*[:=])/iu.test(raw))throw new Unavailable();return raw;}
/** Request-scoped explicit public projections, SELECT only. No raw audit payloads,
 * model inputs/outputs, host paths, provider session IDs, credential or profile files. */
export function createOwnerPlatformConsole(config:{database:WorkflowRuntimeDatabase;domainWorkspaceId:string;session:unknown}){
 const {database,domainWorkspaceId}=config,session=snapshotProjectSession(config.session);
 const source=createGitHubSessionIdentitySource({database,sessionResolver:{resolve:()=>session}});
 async function read(raw:PlatformFilters={}){
  const filters=platformFilters(raw);if(!filters)return{state:'invalid_filter' as const};
  if(!session)return{state:'unauthenticated' as const};
  try{
   const user=await resolveUserId(source.resolve);if(!user)return{state:'unauthenticated' as const};
   const tenant=await createPostgresWorkflowRuntimeTenantResolver(database).resolve(domainWorkspaceId);if(!tenant)return{state:'unavailable' as const};
   return await inTransaction(database,async client=>{
    await lockProjectOwner(client,tenant,user,session.pacIdentity);
    const w=tenant.workspaceDatabaseId;
    const workspace=await client.query('select name from workspaces where id=$1',[w]);if(workspace.rowCount!==1)throw new Unavailable();
    const registry=await client.query(`select project_key,display_name,status,repository_url,default_branch from projects where workspace_id=$1 and status in ('active','paused') order by project_key limit 101`,[w]);
    if(registry.rowCount>100)throw new Unavailable();
    const projects=registry.rows.map(r=>{const p=projectSummaryFromRow(r);if(!p)throw new Unavailable();return p;});
    const selected=filters.project.kind==='candidate'?projects.find(p=>filters.project.kind==='candidate'&&p.projectId===filters.project.projectId):null;
    if(filters.project.kind==='candidate'&&!selected)return{state:'project_unavailable' as const};
    const ids=(selected?[selected]:projects).map(p=>p.projectId),days=filters.period==='all'?null:Number(filters.period);
    const values=[w,ids,filters.model,days,filters.status];
    const usage=await client.query(`/* platform:usage */ select i.project_id,i.invocation_id,i.provider_model_id,i.status,i.input_tokens::text,i.output_tokens::text,i.total_tokens::text,i.cost_usd_micros::text,
     i.created_at::text,b.status as reservation_status,b.reserved_total_tokens::text,b.reserved_cost_usd_micros::text
     from workflow_model_invocations i left join workflow_model_budget_reservations b on b.workspace_id=i.workspace_id and b.model_invocation_id=i.id
     where i.workspace_id=$1 and i.project_id=any($2::text[]) and ($3='' or i.provider_model_id=$3) and ($4::int is null or i.created_at>=current_timestamp-make_interval(days=>$4::int)) and ($5='' or i.status=$5)
     order by i.created_at desc,i.id limit 101`,values);
    const exposures=await client.query(`/* platform:exposures */ select r.project_key,e.state,e.reconciliation,e.maximum_exposure_usd_micros::text,e.observed_input_tokens::text,e.observed_output_tokens::text,e.observed_total_tokens::text,e.provider_consumed_cents::text,e.created_at::text,
     e.provider_model_id as model
     from executor_attempt_exposures e join controller_development_runs r on r.workspace_id=e.workspace_id and r.development_run_id=e.development_run_id
      where e.workspace_id=$1 and r.project_key=any($2::text[]) and ($3='' or e.provider_model_id=$3)
     and ($4::int is null or e.created_at>=current_timestamp-make_interval(days=>$4::int)) and ($5='' or e.state=$5)
     order by e.created_at desc,e.development_run_id limit 101`,values);
    const approvals=await client.query(`/* platform:approvals */ select b.project_key,b.task_key,b.approval_request_id::text,b.plan_revision,b.draft_fingerprint,b.binding_fingerprint,b.expected_task_version,r.status,
     (b.expected_task_version=t.state_version and exists(select 1 from project_task_feature_plans p where p.workspace_id=b.workspace_id and p.project_key=b.project_key and p.task_key=b.task_key and p.revision=b.plan_revision and p.plan_fingerprint=b.draft_fingerprint and not exists(select 1 from project_task_feature_plans newer where newer.workspace_id=p.workspace_id and newer.task_key=p.task_key and newer.revision>p.revision))) as current
     from roadmap_approval_bindings b join approval_requests r on r.workspace_id=b.workspace_id and r.id=b.approval_request_id
     join project_tasks t on t.workspace_id=b.workspace_id and t.project_key=b.project_key and t.task_key=b.task_key
     where b.workspace_id=$1 and b.project_key=any($2::text[]) order by b.created_at desc,b.approval_request_id limit 101`,[w,ids]);
    const security=await client.query(`/* platform:security */ select
     (select count(*)::text from project_tasks where workspace_id=$1 and project_key=any($2::text[]) and status='recovery_required') recovery_tasks,
     (select count(*)::text from controller_operations where workspace_id=$1 and project_key=any($2::text[]) and status='pending') pending_gates,
     (select count(*)::text from executor_attempt_exposures e join controller_development_runs r on r.workspace_id=e.workspace_id and r.development_run_id=e.development_run_id where e.workspace_id=$1 and r.project_key=any($2::text[]) and e.state='reconciliation_required') recovery_exposures,
     (select count(*)::text from executor_attempt_exposures e join controller_development_runs r on r.workspace_id=e.workspace_id and r.development_run_id=e.development_run_id where e.workspace_id=$1 and r.project_key=any($2::text[]) and e.state in ('start_committed','settled','reconciliation_required')) fenced_attempts`,[w,ids]);
    const audit=await client.query(`/* platform:audit */ select event_type,created_at::text from audit_events where workspace_id=$1 and (metadata->>'projectId'=any($2::text[]) or runtime_run_id in (select runtime_id from workflow_runs where workspace_id=$1 and project_id=any($2::text[]))) order by created_at desc,id desc limit 51`,[w,ids]);
    const sec=security.rows[0];if(security.rowCount!==1)throw new Unavailable();
    return {state:'available' as const,workspaceName:safeLabel(workspace.rows[0].name),projects,selected:selected??null,filters:{model:filters.model,period:filters.period,status:filters.status},
     invocations:usage.rows.slice(0,100).map(r=>({projectId:safeLabel(r.project_id),invocationId:safeLabel(r.invocation_id),model:safeLabel(r.provider_model_id),status:safeLabel(r.status),inputTokens:nullableCount(r.input_tokens),outputTokens:nullableCount(r.output_tokens),totalTokens:nullableCount(r.total_tokens),estimatedCostUsdMicros:nullableCount(r.cost_usd_micros),createdAt:safeLabel(r.created_at),reservationStatus:r.reservation_status===null?null:safeLabel(r.reservation_status),reservedTokens:nullableCount(r.reserved_total_tokens),reservedCostUsdMicros:nullableCount(r.reserved_cost_usd_micros)})),
     exposures:exposures.rows.slice(0,100).map(r=>({projectId:safeLabel(r.project_key),state:safeLabel(r.state),reconciliation:safeLabel(r.reconciliation),maximumExposureUsdMicros:count(r.maximum_exposure_usd_micros),inputTokens:nullableCount(r.observed_input_tokens),outputTokens:nullableCount(r.observed_output_tokens),totalTokens:nullableCount(r.observed_total_tokens),providerObservedCents:nullableCount(r.provider_consumed_cents),createdAt:safeLabel(r.created_at),model:r.model===null?null:safeLabel(r.model)})),
     approvals:approvals.rows.slice(0,100).map(r=>({projectId:safeLabel(r.project_key),taskId:safeLabel(r.task_key),approvalRequestId:safeLabel(r.approval_request_id),revision:count(r.plan_revision),fingerprint:safeLabel(r.draft_fingerprint),bindingFingerprint:safeLabel(r.binding_fingerprint),taskVersion:count(r.expected_task_version),status:safeLabel(r.status),current:r.current===true})),
     security:{recoveryTasks:count(sec.recovery_tasks),pendingGates:count(sec.pending_gates),recoveryExposures:count(sec.recovery_exposures),fencedAttempts:count(sec.fenced_attempts),pilotReceipt:'not_inspected' as const},
     audit:audit.rows.slice(0,50).map(r=>({eventType:/^(?:roadmap\.|controller\.|project\.|task\.|workflow\.|executor\.)[a-z0-9_.-]{1,100}$/u.test(String(r.event_type))?String(r.event_type):'other_event',createdAt:safeLabel(r.created_at)})),
     truncated:{invocations:usage.rowCount>100,exposures:exposures.rowCount>100,approvals:approvals.rowCount>100,audit:audit.rowCount>50},runtimeDispatchAllowed:false as const,providerBilling:'not_integrated' as const};
   });
  }catch{return{state:'unavailable' as const};}
 }
 return Object.freeze({read});
}
export type OwnerPlatformView=Awaited<ReturnType<ReturnType<typeof createOwnerPlatformConsole>['read']>>;
