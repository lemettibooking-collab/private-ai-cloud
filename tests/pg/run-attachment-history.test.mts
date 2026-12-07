import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
const live=await import(new URL('./helpers/live-pg.ts',import.meta.url).href) as typeof import('./helpers/live-pg');
const fixtures=await import(new URL('../fixtures/roadmap.mts',import.meta.url).href) as typeof import('../fixtures/roadmap.mts');
const runtime=await import(new URL('./helpers/runtime-fixtures.ts',import.meta.url).href) as typeof import('./helpers/runtime-fixtures');
const persistence=await import(new URL('../../lib/db/workflow-runtime-persistence.ts',import.meta.url).href) as typeof import('../../lib/db/workflow-runtime-persistence');
const tasks=await import(new URL('../../lib/tasks/owner-task-mutations.ts',import.meta.url).href) as typeof import('../../lib/tasks/owner-task-mutations');
const epics=await import(new URL('../../lib/roadmap/epic-owner-commands.ts',import.meta.url).href) as typeof import('../../lib/roadmap/epic-owner-commands');
const db=await live.useLiveDatabase('attachmenthistory'),f=await fixtures.roadmapFixture(db,'attachmenthistory');
const writer=tasks.createOwnerTaskMutations({database:f.database,domainWorkspaceId:f.domain,identitySource:f.identitySource});
const owner=epics.createEpicOwnerCommands({database:f.database,tenant:f.tenant,identitySource:f.identitySource});
let sequence=0;const key=(p='attachment')=>`${p}-${++sequence}`;
async function run(){
 const runId=key('run'),p=await persistence.createPostgresWorkflowRuntimePersistence({database:f.database,domainWorkspaceId:f.domain});assert.ok(p);
 const state=JSON.parse(JSON.stringify(runtime.transitionRuntimeState(runtime.createWorkflowRuntimeStateFixture(),'run_started')).replaceAll('"workspace-primary"',JSON.stringify(f.domain)).replaceAll('"run-one"',JSON.stringify(runId)).replaceAll('"project-one"','"project-a"'));
 await p.stateStore.create({state});return runId;
}
async function attached(){const t=await f.task(key('task'),'feature',false),runId=await run();assert.equal((await writer.attachRun({taskId:t.taskId,runId})).status,'attached');return {...t,runId};}
async function safe(taskId:string){return (await db.admin.query('select epic_prework($1,$2,$3) safe',[f.workspaceId,'project-a',taskId])).rows[0].safe;}
const count=async()=> (await db.admin.query("select (select count(*) from project_task_runs)::int links,(select count(*) from audit_events where event_type='task.run_attached')::int audits")).rows[0];
async function reject(sql:string,values:unknown[]=[]){await assert.rejects(db.admin.query(sql,values));}
async function pair(taskId:string,runId:string,audit=true){
 await db.admin.query('begin');
 try{
  const id=(await db.admin.query('insert into project_task_runs(workspace_id,project_key,task_key,run_id,attachment_recorded_transaction_id) values($1,$2,$3,$4,1) returning id',[f.workspaceId,'project-a',taskId,runId])).rows[0].id;
  if(audit)await db.admin.query("insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata,attachment_recorded_transaction_id) values($1,$2,'task.run_attached','project_task_run',$3,$4,2)",[f.workspaceId,f.ownerId,id,{taskId,runId,projectId:'project-a'}]);
  await db.admin.query('commit');return id;
 }catch(e){await db.admin.query('rollback');throw e;}
}
test('0030a fresh: genuine Owner pair preserves manual task version and exact replay',async()=>{
 const t=await attached();assert.equal(await safe(t.taskId),false);const before=await count();assert.equal((await writer.attachRun({taskId:t.taskId,runId:t.runId})).status,'already_attached');assert.deepEqual(await count(),before);
 const q=(await db.admin.query('select t.state_version,l.attachment_recorded_transaction_id::text tx,a.attachment_recorded_transaction_id::text ax from project_tasks t join project_task_runs l using(workspace_id,project_key,task_key) join audit_events a on a.entity_id=l.id and a.event_type=$3 where t.workspace_id=$1 and t.task_key=$2',[f.workspaceId,t.taskId,'task.run_attached'])).rows[0];assert.equal(q.state_version,0);assert.ok(q.tx);assert.equal(q.tx,q.ax);
});
for(const op of ['DELETE','UPDATE','TRUNCATE'])test(`GREEN ${op} cannot erase Run prework history`,async()=>{
 const t=await attached(),before=await count();
 await reject(op==='DELETE'?'delete from project_task_runs where workspace_id=$1 and task_key=$2':op==='UPDATE'?"update project_task_runs set task_key=task_key where workspace_id=$1 and task_key=$2":'truncate project_task_runs cascade',op==='TRUNCATE'?[]:[f.workspaceId,t.taskId]);
 assert.deepEqual(await count(),before);assert.equal(await safe(t.taskId),false);
});
test('audit immutability covers UPDATE DELETE TRUNCATE and event-type conversion',async()=>{
 const t=await attached();const a=(await db.admin.query("select id from audit_events where workspace_id=$1 and event_type='task.run_attached' and metadata->>'taskId'=$2",[f.workspaceId,t.taskId])).rows[0].id;
 await reject("update audit_events set event_type='ordinary' where id=$1",[a]);await reject('delete from audit_events where id=$1',[a]);await reject('truncate audit_events cascade');
 const id=randomUUID();await db.admin.query("insert into audit_events(id,workspace_id,actor_user_id,event_type) values($1,$2,$3,'ordinary')",[id,f.workspaceId,f.ownerId]);
 await reject("update audit_events set event_type='task.run_attached',entity_type='project_task_run',entity_id=$2,metadata=$3 where id=$1",[id,randomUUID(),{projectId:'project-a',taskId:t.taskId,runId:t.runId}]);assert.equal(await safe(t.taskId),false);
});
test('historical manual task identity and linked Run parent cascade are retained',async()=>{
 const t=await attached();for(const clause of ['id=gen_random_uuid()',"task_key='renamed'","project_key='project-b'"]){await reject(`update project_tasks set ${clause} where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId]);}
 await reject('delete from project_tasks where workspace_id=$1 and task_key=$2',[f.workspaceId,t.taskId]);await reject('delete from workflow_runs where workspace_id=$1 and runtime_id=$2',[f.workspaceId,t.runId]);await reject('truncate project_tasks cascade');
 await db.admin.query("update project_tasks set title='Retained factual task' where workspace_id=$1 and task_key=$2",[f.workspaceId,t.taskId]);assert.equal(await safe(t.taskId),false);
});
test('future direct SQL pair is atomic; missing audit and forged orphan audit roll back',async()=>{
 const t=await f.task(key('pair'),'feature',false),r=await run(),before=await count();await assert.rejects(pair(t.taskId,r,false));assert.deepEqual(await count(),before);assert.equal(await safe(t.taskId),true);
 const id=await pair(t.taskId,r);assert.ok(id);assert.equal(await safe(t.taskId),false);
 await reject("insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata) values($1,$2,'task.run_attached','project_task_run',$3,$4)",[f.workspaceId,f.ownerId,randomUUID(),{taskId:t.taskId,projectId:'project-a',runId:r}]);
});
for(const isolation of ['repeatable read','serializable'])test(`${isolation}: affected writes fail closed while historical reads remain`,async()=>{
 const t=await f.task(key('isolation'),'feature',false),r=await run();await db.admin.query(`begin isolation level ${isolation}`);
 try{assert.equal(await safe(t.taskId),false);await reject('delete from project_tasks where workspace_id=$1 and task_key=$2',[f.workspaceId,t.taskId]);}finally{await db.admin.query('rollback');}
 await db.admin.query(`begin isolation level ${isolation}`);try{await reject('insert into project_task_runs(workspace_id,project_key,task_key,run_id) values($1,$2,$3,$4)',[f.workspaceId,'project-a',t.taskId,r]);}finally{await db.admin.query('rollback');}
 assert.equal(await safe(t.taskId),true);
});
test('rollback and uncertain COMMIT destroy session and preserve only committed attachment facts',async()=>{
 for(const committed of [false,true]){
  const t=await f.task(key('ack'),'feature',false),r=await run(),trace=live.installQueryInterceptor(),reuse=live.installReuseMonitor();
  trace.rules.push(live.rule('uncertain attachment commit',s=>s.includes('task-mutation:commit'),async(_client,config,values,send)=>{await send(committed?config:'rollback',values);throw Error('private injected transport');}));
  try{assert.equal((await writer.attachRun({taskId:t.taskId,runId:r})).status,'unavailable');assert.equal(await safe(t.taskId),!committed);assert.ok(reuse.stats.destroyed>=1);assert.deepEqual(reuse.stats.violations,[]);}finally{trace.restore();reuse.restore();}
  if(committed)assert.equal((await writer.attachRun({taskId:t.taskId,runId:r})).status,'already_attached');
 }
});
test('denied Owner attach performs zero protected attachment reads',async()=>{
 const t=await f.task(key('deny'),'feature',false),r=await run(),trace=live.installQueryInterceptor();let reads=0;
 trace.observe(s=>{if(/attachment-project|attachment-capability|task-mutation:task-lock/.test(s))reads++;});
 try{const denied=tasks.createOwnerTaskMutations({database:f.database,domainWorkspaceId:f.domain,identitySource:{resolve:()=>({userId:randomUUID()})}});assert.equal((await denied.attachRun({taskId:t.taskId,runId:r})).status,'unavailable');assert.equal(reads,0);}finally{trace.restore();}
});
test('attachment permanently blocks later Epic membership using corrected SQL predicate',async()=>{
 const t=await attached(),epicId=key('epic');assert.equal((await owner.createEpic({commandId:key('create'),projectId:'project-a',epicId,metadata:{title:'Durable scope',objective:'Preserve history',description:null,acceptanceCriteria:['History retained'],nonGoals:[],priority:null}})).status,'applied');
 assert.equal((await owner.changeTaskEpicMembership({commandId:key('assign'),projectId:'project-a',taskId:t.taskId,sourceEpicId:null,destinationEpicId:epicId,expectedMembershipRevision:0,expectedTaskVersion:0,expectedSourceRevision:null,expectedDestinationRevision:1})).status,'conflict');
});

async function draftEpic(){const epicId=key('guard-epic');assert.equal((await owner.createEpic({commandId:key('create'),projectId:'project-a',epicId,metadata:{title:'Guard scope',objective:'Preserve factual history',description:null,acceptanceCriteria:['Locked history'],nonGoals:[],priority:null}})).status,'applied');return epicId;}
const rawMembership=`insert into roadmap_task_epic_memberships(workspace_id,project_key,task_key,epic_key,membership_revision,last_command_id,last_actor_id,intent_fingerprint,task_version_before)
 values($1,'project-a',$2,$3,1,$4,$5,$6,0)`;
for(const isolation of ['repeatable read','serializable'])test(`${isolation}: membership and task identity UPDATE deny before state or evidence changes`,async()=>{
 const t=await f.task(key('unsupported'),'feature',false),epicId=await draftEpic();
 await db.admin.query(`begin isolation level ${isolation}`);
 try{await assert.rejects(db.admin.query(rawMembership,[f.workspaceId,t.taskId,epicId,key('isolation-member'),f.ownerId,'0'.repeat(64)]),(e:unknown)=>typeof e==='object'&&e!==null&&(e as {code?:string;message?:string}).code==='23514'&&(e as {message?:string}).message==='Membership pre-work boundary unavailable.');}finally{await db.admin.query('rollback');}
 await db.admin.query(`begin isolation level ${isolation}`);
 try{await assert.rejects(db.admin.query('update project_tasks set id=gen_random_uuid() where workspace_id=$1 and task_key=$2',[f.workspaceId,t.taskId]),(e:unknown)=>typeof e==='object'&&e!==null&&(e as {code?:string;message?:string}).code==='23514'&&(e as {message?:string}).message==='Attachment isolation unavailable.');}finally{await db.admin.query('rollback');}
 assert.equal((await db.admin.query('select count(*)::int n from roadmap_task_epic_memberships where workspace_id=$1 and task_key=$2',[f.workspaceId,t.taskId])).rows[0].n,0);
});
async function waitForLock(observer:ReturnType<typeof live.adminClient>,pid:number){
 const deadline=Date.now()+10000;
 while(Date.now()<deadline){const row=(await observer.query('select wait_event_type from pg_stat_activity where pid=$1',[pid])).rows[0];if(row?.wait_event_type==='Lock')return;await new Promise(r=>setTimeout(r,10));}
 assert.fail('Expected real database lock waiter was not observed.');
}
for(const mutation of ['membership','identity'])test(`READ COMMITTED ${mutation} statement started before attachment COMMIT observes retained history after real lock wait`,async()=>{
 const t=await f.task(key('freshness'),'feature',false),runId=await run(),epicId=mutation==='membership'?await draftEpic():null;
 const waiter=live.adminClient(db.url),observer=live.adminClient(db.url);await waiter.connect();await observer.connect();
 const pid=Number((await waiter.query('select pg_backend_pid() pid')).rows[0].pid);let pending!:Promise<{error?:unknown;applied?:boolean}>;
 await waiter.query('begin');await db.admin.query('begin');
 try{
  await db.admin.query('insert into roadmap_project_guards(workspace_id,project_key) values($1,$2) on conflict do nothing',[f.workspaceId,'project-a']);
  await db.admin.query('select project_key from roadmap_project_guards where workspace_id=$1 and project_key=$2 for update',[f.workspaceId,'project-a']);
  // Attachment holds guard/task/Run locks and inserts source; audit is paired in this same transaction.
  const linkId=(await db.admin.query('insert into project_task_runs(workspace_id,project_key,task_key,run_id) values($1,$2,$3,$4) returning id',[f.workspaceId,'project-a',t.taskId,runId])).rows[0].id;
  await db.admin.query("insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata) values($1,$2,'task.run_attached','project_task_run',$3,$4)",[f.workspaceId,f.ownerId,linkId,{projectId:'project-a',taskId:t.taskId,runId}]);
  const statement=mutation==='membership'?waiter.query(rawMembership,[f.workspaceId,t.taskId,epicId,key('wait-member'),f.ownerId,'0'.repeat(64)]):waiter.query('update project_tasks set id=gen_random_uuid() where workspace_id=$1 and task_key=$2',[f.workspaceId,t.taskId]);
  pending=statement.then(()=>({applied:true}),(error:unknown)=>({error}));
  await waitForLock(observer,pid); // Statement snapshot exists and the backend is actually blocked.
  await db.admin.query('commit');const result=await pending;
  assert.ok(result.error&&!result.applied);const failure=result.error as {code?:string;message?:string};
  assert.equal(failure.code,mutation==='membership'?'23514':'55000');assert.equal(failure.message,mutation==='membership'?'Membership pre-work boundary unavailable.':'Historical task identity is durable.');
  await waiter.query('rollback');assert.equal(await safe(t.taskId),false);
 }finally{
  await db.admin.query('rollback');if(pending)await pending.catch(()=>({}));await waiter.query('rollback').catch(()=>{});await waiter.end();await observer.end();
 }
});
