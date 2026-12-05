import type { WorkflowRuntimeDatabase, WorkflowRuntimeSqlClient } from '../db/workflow-runtime-store';
// @ts-expect-error Node TypeScript runtime extension.
import { createProjectOwnerAccess, snapshotProjectSession, lockProjectOwner } from '../projects/project-owner-access.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { createGitHubSessionIdentitySource } from '../auth/github-session-identity-source.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { createPostgresWorkflowRuntimeTenantResolver } from '../db/workflow-runtime-tenant.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { exactOwnData, resolveUserId, Conflict, Unavailable } from '../tasks/owner-task-mutations.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { isTaskKey } from '../tasks/project-task.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { isRoadmapCommandId, isRoadmapFingerprint, normalizeRoadmapMetadata, roadmapFingerprint } from './roadmap-contract.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { lockRoadmapProject } from '../db/roadmap-store.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { createRoadmapOwnerCommands } from './roadmap-owner-commands.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { readLatestRoadmapPlan, createRoadmapApprovalRequests, createRoadmapOwnerApprovalDecisions } from '../db/roadmap-approvals.ts';
// @ts-expect-error Node TypeScript runtime extension.
import { createDevelopmentControllerStore, readDevelopmentControllerStateInTransaction } from '../db/development-controller-store.ts';

export const developmentOwnerOperations = ['enroll','ready','claim','wait','request','approve','reject','consume'] as const;
export type DevelopmentOwnerOperation = typeof developmentOwnerOperations[number];
export type OwnerDevelopmentIntent = Readonly<{
 operation: DevelopmentOwnerOperation; commandId: string; projectId: string; taskId: string;
 expectedVersion: number; expectedControllerRevision: number; planId: string; revision: number;
 fingerprint: string; approvalRequestId: string; bindingFingerprint: string;
}>;
export function captureOwnerDevelopmentIntent(raw:unknown): OwnerDevelopmentIntent|null {
 const f=exactOwnData(raw,['operation','commandId','projectId','taskId','expectedVersion','expectedControllerRevision','planId','revision','fingerprint','approvalRequestId','bindingFingerprint']);
 if(!f || !developmentOwnerOperations.includes(f.operation as DevelopmentOwnerOperation) || !isRoadmapCommandId(f.commandId)
  || !isTaskKey(f.projectId)||!isTaskKey(f.taskId)||!isTaskKey(f.planId)||!isRoadmapFingerprint(f.fingerprint)
  || ![f.expectedVersion,f.expectedControllerRevision].every(v=>Number.isSafeInteger(v)&&(v as number)>=0)
  || !Number.isSafeInteger(f.revision)||(f.revision as number)<1 || typeof f.approvalRequestId!=='string'||typeof f.bindingFingerprint!=='string'
  || (['approve','reject','consume'].includes(f.operation as string) && (!/^[a-f0-9-]{36}$/u.test(f.approvalRequestId)||!isRoadmapFingerprint(f.bindingFingerprint))))return null;
 return Object.freeze({...f}) as OwnerDevelopmentIntent;
}

/** Request-local Owner mutation facade. There is deliberately no executor, provider,
 * financial/egress approval, run creation or generic controller tick in this surface. */
export function createOwnerDevelopmentWorkflow(config:{database:WorkflowRuntimeDatabase;domainWorkspaceId:string;session:unknown}) {
 const {database,domainWorkspaceId}=config,session=snapshotProjectSession(config.session);
 const access=createProjectOwnerAccess({database,domainWorkspaceId,session});
 const identitySource=createGitHubSessionIdentitySource({database,sessionResolver:{resolve:()=>session}});
 async function read(projectId:string,taskId:string){
  if(!session)return {status:'unauthenticated' as const};
  const tenant=await createPostgresWorkflowRuntimeTenantResolver(database).resolve(domainWorkspaceId);if(!tenant)return {status:'unavailable' as const};
  if(!isTaskKey(taskId))return {status:'invalid_input' as const};
  return access.run(projectId,false,async(client,c)=>{
   // Lock only existing guards on reads; rendering cannot enroll or tick.
   await client.query('select project_key from roadmap_project_guards where workspace_id=$1 and project_key=$2 for share',[c.workspaceId,projectId]);
   const q=await client.query('select status,state_version,milestone_key from project_tasks where workspace_id=$1 and project_key=$2 and task_key=$3',[c.workspaceId,projectId,taskId]);
   if(q.rowCount!==1)throw new Unavailable();
   const plan=await readLatestRoadmapPlan(client,tenant,projectId,taskId),row=q.rows[0];
   const state=row.milestone_key===null?null:await readDevelopmentControllerStateInTransaction(client,tenant,projectId,taskId,true,undefined,undefined,false);
   const approvals=await client.query(`select b.approval_request_id::text,b.binding_fingerprint,r.status from roadmap_approval_bindings b
    join approval_requests r on r.workspace_id=b.workspace_id and r.id=b.approval_request_id
    where b.workspace_id=$1 and b.project_key=$2 and b.task_key=$3 and b.expected_task_version=$4
    order by b.approval_request_id limit 17`,[c.workspaceId,projectId,taskId,row.state_version]);
   if(approvals.rowCount>16)throw new Unavailable();
   return {projectId,taskId,status:String(row.status),version:Number(row.state_version),enrolled:row.milestone_key!==null,
    controllerRevision:state?.revision??0,controllerPresent:(state?.revision??0)>0,approved:state?.approvedPlan!==null&&state!==null,
    plan:plan?{planId:plan.planId,revision:plan.revision,fingerprint:plan.draftFingerprint,executionFingerprint:plan.executionFingerprint,allowedPaths:plan.allowedPaths,title:plan.draft.title,goal:plan.draft.goal,steps:plan.draft.tasks.map(t=>({id:t.id,title:t.title,scope:t.scope,nonGoals:t.nonGoals,allowedPaths:t.allowedPaths,acceptanceCriteria:t.acceptanceCriteria,verificationCommands:t.verificationCommands,risk:t.riskLevel}))}:null,
    approvals:approvals.rows.map(r=>({approvalRequestId:String(r.approval_request_id),bindingFingerprint:String(r.binding_fingerprint),status:String(r.status)})),
    runtimeDispatchAllowed:false as const};
  });
 }
 // Tenant resolution is performed outside an owned transaction. No nested pooled connection.
 async function readView(projectId:string,taskId:string){
  try{return await read(projectId,taskId);}catch{return {status:'unavailable' as const};}
 }
 async function submit(raw:unknown):Promise<Readonly<{status:string}>>{
  const input=captureOwnerDevelopmentIntent(raw);if(!input)return{status:'invalid_input'};
  if(!session)return{status:'unauthenticated'};
  try{
   const userId=await resolveUserId(identitySource.resolve);if(!userId)return{status:'unauthenticated'};
   const tenant=await createPostgresWorkflowRuntimeTenantResolver(database).resolve(domainWorkspaceId);if(!tenant)return{status:'unavailable'};
   // Existing domain factories keep their transaction, CAS, audit, replay and uncertain-
   // COMMIT handling. Every transaction, including reconciliation, first reauthorizes
   // the original GitHub identity and locks the same project/guard/task/latest plan.
   let transactionNumber=0;
   const authorized:WorkflowRuntimeDatabase=Object.freeze({async connect(){
    const client=await database.connect(),reconciliation=++transactionNumber>1;let transaction=false;
    const wrapped:WorkflowRuntimeSqlClient={async query<Row extends Record<string,unknown>=Record<string,unknown>>(sql:string,values?:readonly unknown[]){
     const statement=sql.replace(/\/\*[\s\S]*?\*\//gu,'').trim().toLowerCase();
     if(statement==='begin'){
      const result=await client.query<Row>(sql,values);transaction=true;
      await lockProjectOwner(client,tenant,userId,session.pacIdentity);
      if(reconciliation){
       // A lost COMMIT can mean either commit or rollback. Reconciliation may
       // authorize and read durable evidence, but must never recreate work.
       const project=await client.query(`select p.project_key from projects p join workspaces w on w.id=p.workspace_id where p.workspace_id=$1 and p.project_key=$2 and p.status='active' and w.status in ('active','demo') for share of p,w`,[tenant.workspaceDatabaseId,input.projectId]);
       if(project.rowCount!==1)throw new Unavailable();
       await client.query('select project_key from roadmap_project_guards where workspace_id=$1 and project_key=$2 for update',[tenant.workspaceDatabaseId,input.projectId]);
      }else await lockRoadmapProject(client,tenant,input.projectId);
      // Same NOWAIT policy as Project Planning enrollment. Never wait on a FeaturePlan
      // writer while holding the project guard (task→project SHARE elsewhere).
      const task=await client.query('/* owner-development:task-lock */ select status,state_version,milestone_key from project_tasks where workspace_id=$1 and project_key=$2 and task_key=$3 for update nowait',[tenant.workspaceDatabaseId,input.projectId,input.taskId]);
      if(task.rowCount!==1)throw new Unavailable();
      const plan=await readLatestRoadmapPlan(client,tenant,input.projectId,input.taskId);
      if(!plan||plan.planId!==input.planId||plan.revision!==input.revision||plan.draftFingerprint!==input.fingerprint)throw new Conflict();
      if(['approve','reject','consume'].includes(input.operation)){
       const binding=await client.query('select binding_fingerprint from roadmap_approval_bindings where workspace_id=$1 and project_key=$2 and task_key=$3 and approval_request_id=$4 and expected_task_version=$5',[tenant.workspaceDatabaseId,input.projectId,input.taskId,input.approvalRequestId,input.expectedVersion]);
       if(binding.rowCount!==1||binding.rows[0].binding_fingerprint!==input.bindingFingerprint)throw new Conflict();
      }
      const uiCommand='owner-ui-'+roadmapFingerprint(input.commandId).slice(0,30),uiFingerprint=roadmapFingerprint(['pac.owner-development.v1',input]);
      const uiReplay=await client.query('select intent_fingerprint from roadmap_owner_commands where workspace_id=$1 and command_id=$2',[tenant.workspaceDatabaseId,uiCommand]);
      if(uiReplay.rowCount&&uiReplay.rows[0].intent_fingerprint!==uiFingerprint)throw new Conflict();
      if(!uiReplay.rowCount&&!reconciliation){
       if(task.rows[0].state_version!==input.expectedVersion||input.operation==='wait'&&task.rows[0].status!=='planning'||input.operation==='request'&&task.rows[0].status!=='waiting_owner')throw new Conflict();
       await client.query(`insert into roadmap_owner_commands(workspace_id,command_id,intent_fingerprint,result) values($1,$2,$3,'{"status":"intent_bound"}'::jsonb)`,[tenant.workspaceDatabaseId,uiCommand,uiFingerprint]);
       await client.query(`insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,metadata) values($1,$2,'owner.development_intent_bound','project_task',$3::jsonb)`,[tenant.workspaceDatabaseId,userId,JSON.stringify({projectId:input.projectId,taskId:input.taskId,operation:input.operation,planId:input.planId,revision:input.revision})]);
      }
      if(input.operation==='enroll'&&!reconciliation){
       const old=await client.query('select command_id,project_key,task_key from roadmap_task_events where workspace_id=$1 and command_id=$2',[tenant.workspaceDatabaseId,input.commandId]);
       if(old.rowCount&&(old.rows[0].project_key!==input.projectId||old.rows[0].task_key!==input.taskId))throw new Conflict();
       if(!old.rowCount){
        if(task.rows[0].status!=='draft'||task.rows[0].state_version!==input.expectedVersion||task.rows[0].milestone_key!==null)throw new Conflict();
        const linked=await client.query('select task_key from project_planning_task_links where workspace_id=$1 and project_key=$2 and task_key=$3',[tenant.workspaceDatabaseId,input.projectId,input.taskId]);
        if(linked.rowCount)throw new Conflict(); // use existing Project Planning admission
        const milestoneId='manual-'+roadmapFingerprint([input.projectId,input.taskId]).slice(0,32);
        await client.query(`insert into roadmap_milestones(workspace_id,project_key,milestone_key,title,goal,status,priority)
         values($1,$2,$3,'Manual task delivery','Owner-reviewed manual task','active',0)`,[tenant.workspaceDatabaseId,input.projectId,milestoneId]);
        await client.query(`insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,metadata) values($1,$2,'roadmap.milestone_created','roadmap_milestone',$3::jsonb)`,[tenant.workspaceDatabaseId,userId,JSON.stringify({projectId:input.projectId,milestoneId})]);
       }
      }
      return result;
     }
     if(!transaction)throw new Unavailable();
     const result=await client.query<Row>(sql,values);if(statement==='commit'||statement==='rollback')transaction=false;return result;
    },release(destroy=false){client.release(destroy||transaction);}};return wrapped;
   }});
   const command={commandId:input.commandId,projectId:input.projectId,taskId:input.taskId,expectedVersion:input.expectedVersion};
   const controllerCommand={...command,expectedControllerRevision:input.expectedControllerRevision};
   const owner=createRoadmapOwnerCommands({database:authorized,tenant,identitySource});
   const store=createDevelopmentControllerStore({database:authorized,tenant});
   let result:{status:string};
   if(input.operation==='enroll'){
    // Derive metadata from the exact immutable plan, never trust submitted scope.
    const plan=await access.run(input.projectId,false,async c=>readLatestRoadmapPlan(c,tenant,input.projectId,input.taskId));
    if(plan.status!=='ok'||!plan.value)return{status:'unavailable'};
    if(plan.value.planId!==input.planId||plan.value.revision!==input.revision||plan.value.draftFingerprint!==input.fingerprint)return{status:'conflict'};
    const metadata=normalizeRoadmapMetadata({scope:plan.value.plan.tasks.flatMap(t=>t.scope),nonGoals:plan.value.plan.tasks.flatMap(t=>t.nonGoals),acceptanceCriteria:plan.value.plan.tasks.flatMap(t=>t.acceptanceCriteria),artifacts:['Reviewed patch proposal and verification evidence'],requiredQuality:true,requiredSecurity:true,approvalPolicy:'owner',changeEvidence:`FeaturePlan ${input.planId} revision ${input.revision} ${input.fingerprint}`});
    if(!metadata)return{status:'invalid_input'};
    result=await owner.enroll({...command,milestoneId:'manual-'+roadmapFingerprint([input.projectId,input.taskId]).slice(0,32),metadata,dependencyIds:[]});
   }else if(input.operation==='ready')result=await owner.changeState({...command,nextStatus:'ready'});
   else if(input.operation==='claim')result=await store.claimReady(controllerCommand);
   else if(input.operation==='wait')result=await store.changeTaskState({...controllerCommand,nextStatus:'waiting_owner'});
   else if(input.operation==='request')result=await createRoadmapApprovalRequests({database:authorized,tenant}).requestPlanApproval(controllerCommand);
   else if(input.operation==='approve'||input.operation==='reject')result=await createRoadmapOwnerApprovalDecisions({database:authorized,tenant,identitySource}).decide({...command,approvalRequestId:input.approvalRequestId,bindingFingerprint:input.bindingFingerprint,decision:input.operation==='approve'?'approved':'rejected'});
   else result=await store.consumePlanApproval({...controllerCommand,approvalRequestId:input.approvalRequestId});
   return Object.freeze({status:result.status}); // no raw Controller snapshot or driver errors
  }catch(error){return{status:error instanceof Conflict?'conflict':'unavailable'};}
 }
 return Object.freeze({read:readView,submit});
}
export type OwnerDevelopmentView = Awaited<ReturnType<ReturnType<typeof createOwnerDevelopmentWorkflow>['read']>>;
