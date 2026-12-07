import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
const live=await import(new URL('./helpers/live-pg.ts',import.meta.url).href) as typeof import('./helpers/live-pg');
const fixtures=await import(new URL('../fixtures/roadmap.mts',import.meta.url).href) as typeof import('../fixtures/roadmap.mts');
const workflow=await import(new URL('../../lib/roadmap/owner-development-workflow.ts',import.meta.url).href) as typeof import('../../lib/roadmap/owner-development-workflow');
const db=await live.useLiveDatabase('owner_dev_ui'),f=await fixtures.roadmapFixture(db,'owner-dev-ui');
const subject='976521';
await db.admin.query("insert into auth_identities(user_id,provider,provider_subject,status) values($1,'github',$2,'active')",[f.ownerId,subject]);
const session={pacIdentity:{provider:'github',providerSubject:subject}};
const service=workflow.createOwnerDevelopmentWorkflow({database:f.database,domainWorkspaceId:f.domain,session});
type View = Extract<Awaited<ReturnType<typeof service.read>>,{status:'ok'}>['value'];
async function read(taskId:string){const r=await service.read('project-a',taskId);assert.equal(r.status,'ok');if(r.status!=='ok')throw Error('missing');return r.value;}
function intent(v:View,operation:import('../../lib/roadmap/owner-development-workflow').DevelopmentOwnerOperation){
 assert(v.plan);const a=v.approvals.find(a=>a.status==='pending')??v.approvals.find(a=>a.status==='approved');
 return {operation,commandId:randomUUID(),projectId:v.projectId,taskId:v.taskId,expectedVersion:v.version,expectedControllerRevision:v.controllerRevision,planId:v.plan.planId,revision:v.plan.revision,fingerprint:v.plan.fingerprint,approvalRequestId:a?.approvalRequestId??'',bindingFingerprint:a?.bindingFingerprint??''};
}
async function step(taskId:string,operation:import('../../lib/roadmap/owner-development-workflow').DevelopmentOwnerOperation){const c=intent(await read(taskId),operation),r=await service.submit(c);assert.equal(r.status,'applied',JSON.stringify({operation,r}));return c;}
async function pending(label:string){const t=await f.task(label);for(const op of ['enroll','ready','claim','wait','request'] as const)await step(t.taskId,op);return t;}
async function counts(taskId:string){return (await db.admin.query(`select
 (select count(*)::int from project_tasks where workspace_id=$1 and task_key=$2) tasks,
 (select count(*)::int from project_task_feature_plans where workspace_id=$1 and task_key=$2) plans,
 (select count(*)::int from roadmap_task_events where workspace_id=$1 and task_key=$2) events,
 (select count(*)::int from controller_operations where workspace_id=$1 and project_task_key=$2) operations,
 (select count(*)::int from roadmap_approval_bindings where workspace_id=$1 and task_key=$2) requests,
 (select count(*)::int from approval_decisions d join roadmap_approval_bindings b on b.workspace_id=d.workspace_id and b.approval_request_id=d.approval_request_id where b.workspace_id=$1 and b.task_key=$2) decisions`,[f.workspaceId,taskId])).rows[0];}

test('same manual task and immutable plan: enrollment → real Owner decision → Controller consumption, zero dispatch',async()=>{
 const t=await pending('full'),before=await read(t.taskId);assert.equal(before.status,'waiting_owner');assert.equal(before.approvals.length,1);
 assert.equal(before.approvals[0].status,'pending');const approved=await step(t.taskId,'approve');assert.equal((await read(t.taskId)).status,'waiting_owner');
 assert.equal((await service.submit(approved)).status,'replayed');await step(t.taskId,'consume');const v=await read(t.taskId);
 assert(v.approved);assert.equal(v.status,'approved');assert.equal(v.runtimeDispatchAllowed,false);assert.equal(v.plan?.planId,t.planId);
 assert.deepEqual(await counts(t.taskId),{tasks:1,plans:1,events:5,operations:0,requests:1,decisions:1});
 const unrelated={...intent(v,'request'),operation:'start' as const};assert.equal((await service.submit(unrelated)).status,'invalid_input');
});
test('enrollment is idempotent and changed intent cannot reuse command; no partial milestones',async()=>{
 const t=await f.task('replay'),c=intent(await read(t.taskId),'enroll');assert.equal((await service.submit(c)).status,'applied');
 assert.equal((await service.submit(c)).status,'replayed');assert.equal((await service.submit({...c,expectedVersion:1})).status,'conflict');
 const stale={...c,commandId:randomUUID(),expectedVersion:1};assert.equal((await service.submit(stale)).status,'conflict');
 assert.equal((await counts(t.taskId)).events,1);
});
test('unauthenticated/non-Owner and revoked original GitHub identity deny business reads and all writes',async()=>{
 const t=await f.task('denied'),c=intent(await read(t.taskId),'enroll');
 for(const deniedSession of [null,{pacIdentity:{provider:'github',providerSubject:'000001'}}]){
  const denied=workflow.createOwnerDevelopmentWorkflow({database:f.database,domainWorkspaceId:f.domain,session:deniedSession});
  const trace=live.installQueryInterceptor(),business:string[]=[];trace.observe(sql=>{if(/from project_tasks|roadmap_project_guards|roadmap_milestones|roadmap_owner_commands/iu.test(sql))business.push(sql);});
  try{assert.notEqual((await denied.read(t.projectId,t.taskId)).status,'ok');assert.notEqual((await denied.submit(c)).status,'applied');assert.deepEqual(business,[]);}finally{trace.restore();}
 }
 await db.admin.query("update auth_identities set status='disabled' where user_id=$1",[f.ownerId]);
 try{assert.notEqual((await service.submit(c)).status,'applied');}finally{await db.admin.query("update auth_identities set status='active' where user_id=$1",[f.ownerId]);}
 assert.equal((await counts(t.taskId)).events,0);
});
test('cross-project and cross-workspace selection fail closed',async()=>{
 const t=await f.task('isolation'),c=intent(await read(t.taskId),'enroll');assert.notEqual((await service.submit({...c,projectId:'project-b'})).status,'applied');
 const other=await fixtures.roadmapFixture(db,'owner-ui-other'),cross=workflow.createOwnerDevelopmentWorkflow({database:f.database,domainWorkspaceId:other.domain,session});
 assert.notEqual((await cross.read(t.projectId,t.taskId)).status,'ok');assert.notEqual((await cross.submit(c)).status,'applied');
 assert.equal((await counts(t.taskId)).events,0);
});
test('stale immutable revision/fingerprint rejected before any enrollment mutation',async()=>{
 const t=await f.task('stale'),c=intent(await read(t.taskId),'enroll');
 await f.planWriter.saveDraftRevision({idempotencyKey:'newer-plan-owner-ui',taskId:t.taskId,plan:fixtures.roadmapPlan()});
 assert.equal((await service.submit(c)).status,'conflict');assert.equal((await service.submit({...intent(await read(t.taskId),'enroll'),fingerprint:'a'.repeat(64)})).status,'conflict');
 assert.equal((await counts(t.taskId)).events,0);
});
test('concurrent enrollment: one committed event/milestone, exact replay succeeds',async()=>{
 const t=await f.task('race-enroll'),c=intent(await read(t.taskId),'enroll'),results=await Promise.all([service.submit(c),service.submit(c)]);
 assert.deepEqual(results.map(r=>r.status).sort(),['applied','replayed']);assert.equal((await counts(t.taskId)).events,1);
});
test('concurrent opposite decisions: one commits, changed/stale decision conflicts',async()=>{
 const t=await pending('race-decision'),c=intent(await read(t.taskId),'approve'),r=await Promise.all([service.submit(c),service.submit({...c,operation:'reject',commandId:randomUUID()})]);
 assert.equal(r.filter(x=>x.status==='applied').length,1);assert.equal(r.filter(x=>x.status==='conflict').length,1);assert.equal((await counts(t.taskId)).decisions,1);
});
test('rejection is respected; Controller cannot consume a rejected request',async()=>{
 const t=await pending('rejected'),v=await read(t.taskId),consume=intent(v,'consume');await step(t.taskId,'reject');
 assert.equal((await service.submit(consume)).status,'conflict');assert.equal((await read(t.taskId)).approved,false);assert.equal((await counts(t.taskId)).operations,0);
});
test('wait/request cannot expose a generic state transition on draft tasks',async()=>{
 const t=await f.task('early'),v=await read(t.taskId);for(const op of ['wait','request','claim','ready'] as const)assert.notEqual((await service.submit(intent(v,op))).status,'applied');
 assert.equal((await counts(t.taskId)).events,0);
});

test('enrollment metadata cannot be substituted by a predicted future FeaturePlan revision',async()=>{
 const t=await f.task('predicted'),old=await read(t.taskId),submitted={...intent(old,'enroll'),revision:2};
 // The current metadata is from revision1. A mismatched client revision must fail
 // before it can ever be carried into an eventual transaction for revision2.
 assert.equal((await service.submit(submitted)).status,'conflict');assert.equal((await counts(t.taskId)).events,0);
});
test('actual FeaturePlan-first lock conflict is SQLSTATE 55P03; fresh retry uses latest plan with no duplicate enrollment',async()=>{
 const t=await f.task('lock-order'),c=intent(await read(t.taskId),'enroll');
 let unlock!:()=>void,seen!:()=>void;const blocked=new Promise<void>(r=>unlock=r),locked=new Promise<void>(r=>seen=r),codes:string[]=[];
 const interceptor=live.installQueryInterceptor();
 interceptor.rules.push(live.rule('hold feature plan task',live.sqlTag('feature-plan-mutation:task-lock'),async(_client,sql,v,send)=>{const r=await send(sql,v);seen();await blocked;return r;}));
 interceptor.rules.push(live.rule('observe exact enrollment SQLSTATE',live.sqlTag('owner-development:task-lock'),async(_client,sql,v,send)=>{try{return await send(sql,v);}catch(error){const code=(error as {code?:unknown}).code;if(typeof code==='string')codes.push(code);throw error;}}));
 try{
  const save=f.planWriter.saveDraftRevision({idempotencyKey:'feature-wins-owner-ui',taskId:t.taskId,plan:fixtures.roadmapPlan()});
  await locked;assert.equal((await service.submit(c)).status,'unavailable');assert.deepEqual(codes,['55P03']);assert.equal((await counts(t.taskId)).events,0);
  unlock();assert.equal((await save).status,'created');
 }finally{unlock();interceptor.restore();}
 await step(t.taskId,'enroll');assert.equal((await counts(t.taskId)).events,1);assert.equal((await read(t.taskId)).plan?.revision,2);
});
test('enrollment-first holds exact plan; later FeaturePlan writer cannot replace enrolled metadata',async()=>{
 const t=await f.task('enrollment-order'),c=intent(await read(t.taskId),'enroll');let unlock!:()=>void,seen!:()=>void;
 const blocked=new Promise<void>(r=>unlock=r),locked=new Promise<void>(r=>seen=r),interceptor=live.installQueryInterceptor();
 interceptor.rules.push(live.rule('hold enrollment task',live.sqlTag('owner-development:task-lock'),async(_client,sql,v,send)=>{const r=await send(sql,v);seen();await blocked;return r;}));
 try{const enroll=service.submit(c);await locked;
  const save=f.planWriter.saveDraftRevision({idempotencyKey:'enroll-wins-owner-ui',taskId:t.taskId,plan:fixtures.roadmapPlan()});
  unlock();assert.equal((await enroll).status,'applied');assert.equal((await save).status,'created');
 }finally{unlock();interceptor.restore();}
 const row=(await db.admin.query('select roadmap_metadata from project_tasks where workspace_id=$1 and task_key=$2',[f.workspaceId,t.taskId])).rows[0];
 assert.match(row.roadmap_metadata.changeEvidence,new RegExp(`revision 1 ${c.fingerprint}$`));assert.equal((await counts(t.taskId)).events,1);
 assert.equal((await service.submit({...c,operation:'ready',commandId:randomUUID(),expectedVersion:1})).status,'conflict');
});
test('enrollment derivation fences old metadata even when predicted revision commits before transaction BEGIN',async()=>{
 const t=await f.task('metadata-race'),old=await read(t.taskId),submitted={...intent(old,'enroll'),revision:2};
 const trace=live.installQueryInterceptor();trace.rules.push(live.rule('advance after metadata snapshot',sql=>sql.includes('select plan_key,revision,plan_json,plan_fingerprint from project_task_feature_plans'),async(_client,sql,v,send)=>{
  const r=await send(sql,v);assert.equal(r.rows[0].revision,1);
  assert.equal((await f.planWriter.saveDraftRevision({idempotencyKey:'metadata-race-new-plan',taskId:t.taskId,plan:fixtures.roadmapPlan()})).status,'created');
  return r;
 }));
 try{assert.equal((await service.submit(submitted)).status,'conflict');}finally{trace.restore();}
 assert.equal((await read(t.taskId)).plan?.revision,2);assert.equal((await counts(t.taskId)).events,0);
});
test('audit failure rolls back task, UI intent, milestone and journal; lost COMMIT replays durable result without repeating work',async()=>{
 for(const phase of ['audit','lost']){
  const t=await f.task(`atomic-${phase}`),c=intent(await read(t.taskId),'enroll'),trace=live.installQueryInterceptor();
  let mutated=false;trace.observe(sql=>{if(sql.includes('roadmap:journal'))mutated=true;});
  trace.rules.push(live.rule(phase,sql=>phase==='audit'?live.sqlTag('roadmap:journal')(sql):mutated&&live.sqlTag('executor-transaction:commit')(sql),async(_client,sql,v,send)=>{if(phase==='lost')await send(sql,v);throw new Error('test-only injected failure');}));
  try{const r=await service.submit(c);assert.equal(r.status,phase==='lost'?'replayed':'unavailable');}finally{trace.restore();}
  assert.equal((await counts(t.taskId)).events,phase==='lost'?1:0);
  if(phase==='lost')assert.equal((await service.submit(c)).status,'replayed');
 }
});
test('legacy domain command collision cannot commit an orphan milestone or poison fresh enrollment',async()=>{
 const commands=await import(new URL('../../lib/roadmap/roadmap-owner-commands.ts',import.meta.url).href) as typeof import('../../lib/roadmap/roadmap-owner-commands');
 const writer=commands.createRoadmapOwnerCommands({database:f.database,tenant:f.tenant,identitySource:f.identitySource});
 const a=await f.task('legacy-a'),b=await f.task('legacy-b');
 assert.equal((await writer.createMilestone({commandId:'legacy-milestone',projectId:a.projectId,milestoneId:'legacy-ms',title:'Legacy',goal:'Existing accepted domain operation',priority:0})).status,'applied');
 const commandId='legacy-enroll-collision';assert.equal((await writer.enroll({commandId,projectId:a.projectId,taskId:a.taskId,expectedVersion:0,milestoneId:'legacy-ms',metadata:fixtures.roadmapMetadata(),dependencyIds:[]})).status,'applied');
 const before=(await db.admin.query('select count(*)::int n from roadmap_milestones where workspace_id=$1',[f.workspaceId])).rows[0].n;
 assert.equal((await service.submit({...intent(await read(b.taskId),'enroll'),commandId})).status,'conflict');
 assert.equal((await db.admin.query('select count(*)::int n from roadmap_milestones where workspace_id=$1',[f.workspaceId])).rows[0].n,before);
 await step(b.taskId,'enroll');assert.equal((await counts(b.taskId)).events,1);
});
test('lost COMMIT before server commit reconciles read-only without orphan milestone/intent or fresh-command poisoning',async()=>{
 const t=await f.task('commit-before'),c=intent(await read(t.taskId),'enroll'),trace=live.installQueryInterceptor();let mutated=false;
 trace.observe(sql=>{if(sql.includes('roadmap:journal'))mutated=true;});
 trace.rules.push(live.rule('COMMIT never reached server',sql=>mutated&&live.sqlTag('executor-transaction:commit')(sql),async()=>{throw new Error('test-only dropped COMMIT');}));
 const before=(await db.admin.query('select count(*)::int n from roadmap_milestones where workspace_id=$1',[f.workspaceId])).rows[0].n;
 try{assert.equal((await service.submit(c)).status,'recovery_required');}finally{trace.restore();}
 assert.equal((await counts(t.taskId)).events,0);assert.equal((await read(t.taskId)).enrolled,false);
 assert.equal((await db.admin.query('select count(*)::int n from roadmap_milestones where workspace_id=$1',[f.workspaceId])).rows[0].n,before);
 assert.equal((await db.admin.query("select count(*)::int n from audit_events where workspace_id=$1 and metadata->>'taskId'=$2 and event_type='owner.development_intent_bound'",[f.workspaceId,t.taskId])).rows[0].n,0);
 await step(t.taskId,'enroll');assert.equal((await counts(t.taskId)).events,1);
});
