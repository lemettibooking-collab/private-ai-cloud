import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {test,type TestContext} from 'node:test';
const live=await import(new URL('./helpers/live-pg.ts',import.meta.url).href) as typeof import('./helpers/live-pg');
const fixtures=await import(new URL('../fixtures/roadmap.mts',import.meta.url).href) as typeof import('../fixtures/roadmap.mts');
const runtime=await import(new URL('./helpers/runtime-fixtures.ts',import.meta.url).href) as typeof import('./helpers/runtime-fixtures');
const persistence=await import(new URL('../../lib/db/workflow-runtime-persistence.ts',import.meta.url).href) as typeof import('../../lib/db/workflow-runtime-persistence');
const tasks=await import(new URL('../../lib/tasks/owner-task-mutations.ts',import.meta.url).href) as typeof import('../../lib/tasks/owner-task-mutations');
const migration=readFileSync(new URL('../../db/migrations/0030a_run_attachment_history_integrity.sql',import.meta.url),'utf8');
async function legacy(t:TestContext){
 const maintenance=live.adminClient(live.databaseUrl('postgres'));await maintenance.connect();const name='aipc_pgtest_attachmentupgrade_'+randomUUID().replaceAll('-','');await maintenance.query(`create database "${name}"`);
 const admin=live.adminClient(live.databaseUrl(name));await admin.connect();const names=readdirSync(new URL('../../db/migrations/',import.meta.url)).filter(x=>/^\d{4}_.*\.sql$/.test(x)&&Number(x.slice(0,4))<=30).sort();assert.equal(names.length,30);
 for(const x of names)await admin.query(readFileSync(new URL('../../db/migrations/'+x,import.meta.url),'utf8'));
 const db={name,url:live.databaseUrl(name),serverVersion:'16',migrations:names,admin};const f=await fixtures.roadmapFixture(db,'legacy-'+name.slice(-8));
 t.after(async()=>{await admin.end();await maintenance.query(`drop database "${name}" with(force)`);await maintenance.end();});
 let sequence=0;
 async function run(){const runId='legacy-run-'+(++sequence),p=await persistence.createPostgresWorkflowRuntimePersistence({database:f.database,domainWorkspaceId:f.domain});assert.ok(p);await p.stateStore.create({state:JSON.parse(JSON.stringify(runtime.transitionRuntimeState(runtime.createWorkflowRuntimeStateFixture(),'run_started')).replaceAll('"workspace-primary"',JSON.stringify(f.domain)).replaceAll('"run-one"',JSON.stringify(runId)).replaceAll('"project-one"','"project-a"'))});return runId;}
 async function audit(taskId:string,runId:string,id=randomUUID()) {return admin.query("insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata) values($1,$2,'task.run_attached','project_task_run',$3,$4) returning id",[f.workspaceId,f.ownerId,id,{projectId:'project-a',taskId,runId}]);}
 return {db,f,run,audit};
}
test('populated0030→0030a retains link-only/audit-only history and permits genuine same-task reattachment',async t=>{
 const {db,f,run,audit}=await legacy(t),a=await f.task('audit-only','feature',false),b=await f.task('link-only','feature',false),c=await f.task('missing-run','feature',false),runA=await run(),runB=await run();
 const original=(await audit(a.taskId,runA)).rows[0].id;await audit(c.taskId,'legacy-missing-run');await db.admin.query('insert into project_task_runs(workspace_id,project_key,task_key,run_id) values($1,$2,$3,$4)',[f.workspaceId,'project-a',b.taskId,runB]);
 const before=(await db.admin.query("select id,metadata,created_at from audit_events where event_type='task.run_attached' order by id")).rows;
 await db.admin.query(migration);assert.deepEqual((await db.admin.query("select id,metadata,created_at from audit_events where event_type='task.run_attached' order by id")).rows,before);
 for(const task of [a,b,c])assert.equal((await db.admin.query('select epic_prework($1,$2,$3) safe',[f.workspaceId,'project-a',task.taskId])).rows[0].safe,false);
 const writer=tasks.createOwnerTaskMutations({database:f.database,domainWorkspaceId:f.domain,identitySource:f.identitySource});
 assert.equal((await writer.attachRun({taskId:b.taskId,runId:runA})).status,'conflict');assert.equal((await writer.attachRun({taskId:a.taskId,runId:runA})).status,'attached');assert.equal((await writer.attachRun({taskId:a.taskId,runId:runA})).status,'already_attached');
 assert.equal((await db.admin.query('select attachment_recorded_transaction_id from audit_events where id=$1',[original])).rows[0].attachment_recorded_transaction_id,null);
 await assert.rejects(db.admin.query('delete from project_tasks where workspace_id=$1 and task_key=$2',[f.workspaceId,c.taskId]));
 assert.equal((await writer.attachRun({taskId:b.taskId,runId:runB})).status,'already_attached');
});
for(const bad of ['malformed','orphan','contradictory'])test(`populated upgrade rejects ${bad} legacy evidence atomically`,async t=>{
 const {db,f,audit}=await legacy(t),a=await f.task('legacy-a','feature',false),b=await f.task('legacy-b','feature',false);await audit(a.taskId,'old-run');
 if(bad==='malformed')await db.admin.query("update audit_events set metadata='{}' where event_type='task.run_attached'");
 if(bad==='orphan')await db.admin.query("update audit_events set metadata=metadata||'{\"taskId\":\"missing-task\"}' where event_type='task.run_attached'");
 if(bad==='contradictory')await audit(b.taskId,'old-run');
 const before=(await db.admin.query("select id,metadata from audit_events where event_type='task.run_attached' order by id")).rows;
 await assert.rejects(db.admin.query(migration));await db.admin.query('rollback');
 assert.equal((await db.admin.query("select to_regprocedure('public.attachment_correction_available()') p")).rows[0].p,null);
 assert.equal((await db.admin.query("select count(*)::int n from information_schema.columns where table_name='project_task_runs' and column_name='attachment_recorded_transaction_id'")).rows[0].n,0);assert.deepEqual((await db.admin.query("select id,metadata from audit_events where event_type='task.run_attached' order by id")).rows,before);
});

test('new link UUID cannot alias a retained foreign-workspace audit-only identity',async t=>{
 const {db,f,run}=await legacy(t),foreign=await fixtures.roadmapFixture(db,'foreign-'+randomUUID().slice(0,8));
 const ownTask=await f.task('own-identity','feature',false),foreignTask=await foreign.task('foreign-identity','feature',false),runId=await run(),linkId=randomUUID();
 await db.admin.query("insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata) values($1,$2,'task.run_attached','project_task_run',$3,$4)",[foreign.workspaceId,foreign.ownerId,linkId,{projectId:'project-a',taskId:foreignTask.taskId,runId:'retained-foreign-run'}]);
 await db.admin.query(migration);
 const before=(await db.admin.query('select count(*)::int n from project_task_runs')).rows[0].n;
 await assert.rejects(async()=>{
  await db.admin.query('begin');
  try{
   await db.admin.query('insert into project_task_runs(id,workspace_id,project_key,task_key,run_id) values($1,$2,$3,$4,$5)',[linkId,f.workspaceId,'project-a',ownTask.taskId,runId]);
   await db.admin.query("insert into audit_events(workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata) values($1,$2,'task.run_attached','project_task_run',$3,$4)",[f.workspaceId,f.ownerId,linkId,{projectId:'project-a',taskId:ownTask.taskId,runId}]);
   await db.admin.query('commit');
  }catch(error){await db.admin.query('rollback');throw error;}
 });
 assert.equal((await db.admin.query('select count(*)::int n from project_task_runs')).rows[0].n,before);
});
