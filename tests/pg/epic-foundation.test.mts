import assert from 'node:assert/strict';
import { test } from 'node:test';
const live=await import(new URL('./helpers/live-pg.ts',import.meta.url).href) as typeof import('./helpers/live-pg');
const fixture=await import(new URL('../fixtures/roadmap.mts',import.meta.url).href) as typeof import('../fixtures/roadmap.mts');
const api=await import(new URL('../../lib/roadmap/epic-owner-commands.ts',import.meta.url).href) as typeof import('../../lib/roadmap/epic-owner-commands');
const domain=await import(new URL('../../lib/roadmap/epic-contract.ts',import.meta.url).href) as typeof import('../../lib/roadmap/epic-contract');
const roadmap=await import(new URL('../../lib/roadmap/roadmap-owner-commands.ts',import.meta.url).href) as typeof import('../../lib/roadmap/roadmap-owner-commands');
const store=await import(new URL('../../lib/db/roadmap-store.ts',import.meta.url).href) as typeof import('../../lib/db/roadmap-store');
const approvals=await import(new URL('../../lib/db/roadmap-approvals.ts',import.meta.url).href) as typeof import('../../lib/db/roadmap-approvals');
const db=await live.useLiveDatabase('epic_foundation'),f=await fixture.roadmapFixture(db,'epics');
const config={database:f.database,tenant:f.tenant,identitySource:f.identitySource},owner=api.createEpicOwnerCommands(config);
const meta=()=>({title:'Epic',objective:'Deliver scope',description:null,acceptanceCriteria:['Acceptance'],nonGoals:[],priority:'P1'});
let sequence=0;const key=(p='epic')=>`${p}-${++sequence}`;
async function create(){const epicId=key();const r=await owner.createEpic({commandId:key('create'),projectId:'project-a',epicId,metadata:meta()});assert.equal(r.status,'applied',JSON.stringify(r));return epicId;}
async function read(id:string){const r=await owner.getEpic({projectId:'project-a',epicId:id});assert.equal(r.status,'available',JSON.stringify(r));assert.ok(r.status==='available');return r;}
async function transition(id:string,nextStatus:string,patch:Record<string,unknown>={}){const r=await read(id);return owner.transitionEpic({commandId:key('transition'),projectId:'project-a',epicId:id,expectedEpicRevision:r.epic.revision,expectedEpicFingerprint:r.epic.fingerprint,nextStatus,reason:'Owner decision',attestation:nextStatus==='completed'?'Factual result accepted':null,expectedMembersFingerprint:nextStatus==='completed'?r.membersFingerprint:null,...patch});}
async function assign(id:string,taskId:string,patch:Record<string,unknown>={}){const r=await read(id);return owner.changeTaskEpicMembership({commandId:key('assign'),projectId:'project-a',taskId,sourceEpicId:null,destinationEpicId:id,expectedMembershipRevision:0,expectedTaskVersion:0,expectedSourceRevision:null,expectedDestinationRevision:r.epic.revision,...patch});}
async function rejected(sql:string,values:unknown[]=[]){try{await db.admin.query(sql,values);return false;}catch{return true;}}

test('create/replay/conflict exact atomic evidence, SQL/TS canonical Unicode parity',async()=>{
 const epicId=key(),input={commandId:key('create'),projectId:'project-a',epicId,metadata:{...meta(),title:'😀 é "quoted" \\ slash',acceptanceCriteria:['\uE000','😀','A']}};
 const a=await owner.createEpic(input);assert.equal(a.status,'applied',JSON.stringify(a));assert.equal((await owner.createEpic(input)).status,'replayed');assert.equal((await owner.createEpic({...input,metadata:{...input.metadata,title:'Changed'}})).status,'conflict');
 const r=await read(epicId);assert.deepEqual(r.epic.metadata.acceptanceCriteria,['A','😀','\uE000']);
 const count=await db.admin.query(`select (select count(*)::int from roadmap_epic_events where workspace_id=$1 and command_id=$2) events,(select count(*)::int from audit_events where workspace_id=$1 and metadata->>'commandId'=$2) audits`,[f.workspaceId,input.commandId]);assert.deepEqual(count.rows[0],{events:1,audits:1});
});
test('metadata no-op creates no revision, active change versioned, terminal frozen',async()=>{
 const id=await create(),r=await read(id);assert.equal((await owner.editEpicMetadata({commandId:key('noop'),projectId:'project-a',epicId:id,metadata:meta(),expectedEpicRevision:1,reason:'No effective change'})).status,'invalid_input');
 assert.equal((await transition(id,'active')).status,'applied');
 assert.equal((await owner.editEpicMetadata({commandId:key('edit'),projectId:'project-a',epicId:id,metadata:{...meta(),objective:'New approved scope'},expectedEpicRevision:2,reason:'Owner changed scope'})).status,'applied');
 assert.equal((await transition(id,'cancelled')).status,'applied');assert.equal((await transition(id,'active')).status,'conflict');assert.equal(r.epic.revision,1);
});
test('lifecycle blocker rules and empty completion denied',async()=>{
 const id=await create();assert.equal((await transition(id,'completed')).status,'conflict');assert.equal((await transition(id,'active')).status,'applied');assert.equal((await transition(id,'completed')).status,'conflict');
 assert.equal((await transition(id,'blocked')).status,'applied');assert.equal((await read(id)).epic.blockerReason,'Owner decision');assert.equal((await transition(id,'completed')).status,'conflict');assert.equal((await transition(id,'active')).status,'applied');assert.equal((await read(id)).epic.blockerReason,null);
});
test('manual membership preserves whole task row, draft plan, retained ABA revision and both Epic revisions',async()=>{
 const a=await create(),b=await create(),t=await f.task(key('task'));
 const before=(await db.admin.query(`select to_jsonb(t) row from project_tasks t where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId])).rows[0].row;
 assert.equal((await assign(a,t.taskId)).status,'applied');
 const move={commandId:key('move'),projectId:'project-a',taskId:t.taskId,sourceEpicId:a,destinationEpicId:b,expectedMembershipRevision:1,expectedTaskVersion:0,expectedSourceRevision:2,expectedDestinationRevision:1};
 assert.equal((await owner.changeTaskEpicMembership(move)).status,'applied');assert.equal((await owner.changeTaskEpicMembership(move)).status,'replayed');
 assert.equal((await owner.changeTaskEpicMembership({...move,commandId:key('stale')})).status,'conflict');
 assert.equal((await owner.changeTaskEpicMembership({...move,commandId:key('unassign'),sourceEpicId:b,destinationEpicId:null,expectedMembershipRevision:2,expectedSourceRevision:2,expectedDestinationRevision:null})).status,'applied');
 assert.equal((await assign(a,t.taskId,{expectedMembershipRevision:3,expectedDestinationRevision:3})).status,'applied');
 const after=(await db.admin.query(`select to_jsonb(t) row from project_tasks t where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId])).rows[0].row;assert.deepEqual(after,before);
});
test('enrolled task bridge preserves Milestone, metadata and exact historical RoadmapTask replay',async()=>{
 const id=await create(),t=await f.task(key('enrolled')),w=roadmap.createRoadmapOwnerCommands(config),milestoneId=key('milestone');
 assert.equal((await w.createMilestone({commandId:key('milestone'),projectId:'project-a',milestoneId,title:'Delivery',goal:'Preserve existing delivery',priority:1})).status,'applied');
 const enrollment={commandId:key('enroll'),projectId:'project-a',taskId:t.taskId,expectedVersion:0,milestoneId,metadata:fixture.roadmapMetadata(),dependencyIds:[]};
 const original=await w.enroll(enrollment);assert.equal(original.status,'applied');
 assert.equal((await assign(id,t.taskId,{expectedTaskVersion:1})).status,'applied');
 const task=await store.createRoadmapStore({database:f.database,tenant:f.tenant}).readTask('project-a',t.taskId);assert.ok(task);assert.equal(task.version,2);assert.equal(task.milestoneId,milestoneId);assert.equal(task.status,'draft');assert.deepEqual(task.metadata,fixture.roadmapMetadata());
 const replay=await w.enroll(enrollment);assert.equal(replay.status,'replayed');if(replay.status==='replayed'&&original.status==='applied')assert.deepEqual(replay.task,original.task);
});
test('completion locks exact nonempty factual set and freezes every member UPDATE',async()=>{
 const id=await create(),t=await f.task(key('completion'));assert.equal((await assign(id,t.taskId)).status,'applied');assert.equal((await transition(id,'active')).status,'applied');
 for(const status of ['failed','cancelled','recovery_required']){await db.admin.query(`update project_tasks set status=$3 where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId,status]);assert.equal((await transition(id,'completed')).status,'conflict');}
 await db.admin.query(`update project_tasks set status='completed',completed_at=now() where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId]);
 assert.equal((await transition(id,'completed',{expectedMembersFingerprint:'0'.repeat(64)})).status,'conflict');assert.equal((await transition(id,'completed')).status,'applied');
 assert.ok(await rejected(`update project_tasks set title=title where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId]));assert.ok(await rejected(`delete from project_tasks where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId]));
 assert.equal((await assign(id,(await f.task(key('late'))).taskId)).status,'conflict');
});
test('competing assignments and lifecycle CAS have one winner',async()=>{
 const a=await create(),b=await create(),t=await f.task(key('race'));
 const results=await Promise.all([assign(a,t.taskId),assign(b,t.taskId)]);assert.deepEqual(results.map(r=>r.status).sort(),['applied','conflict']);
 const id=await create(),r=await read(id),base={projectId:'project-a',epicId:id,expectedEpicRevision:1,expectedEpicFingerprint:r.epic.fingerprint,reason:'Decision',attestation:null,expectedMembersFingerprint:null};
 const race=await Promise.all([owner.transitionEpic({...base,commandId:key('race'),nextStatus:'active'}),owner.transitionEpic({...base,commandId:key('race'),nextStatus:'cancelled'})]);assert.deepEqual(race.map(r=>r.status).sort(),['applied','conflict']);
});
test('unauthorized and foreign workspace denial performs zero protected Epic/replay reads',async()=>{
 const id=await create(),denied=api.createEpicOwnerCommands({...config,identitySource:{resolve:()=>({userId:'00000000-0000-4000-8000-000000000099'})}}),trace=live.installQueryInterceptor();let reads=0;
 trace.observe(sql=>{if(/epic|roadmap_owner_commands/iu.test(sql))reads++;});
 try{assert.deepEqual(await denied.getEpic({projectId:'project-a',epicId:id}),{status:'unavailable'});assert.equal((await denied.createEpic({commandId:key('deny'),projectId:'project-a',epicId:id,metadata:meta()})).status,'unavailable');assert.equal(reads,0);}finally{trace.restore();}
 const other=await fixture.roadmapFixture(db,'other-epic'),foreign=api.createEpicOwnerCommands({database:other.database,tenant:other.tenant,identitySource:other.identitySource});assert.equal((await foreign.getEpic({projectId:'project-a',epicId:id})).status,'unavailable');
});
test('direct SQL forged/orphan evidence, command-only and audit-only records cannot commit',async()=>{
 const id=await create();
 assert.ok(await rejected(`update roadmap_epics set revision=revision+1,last_command_id='unbacked' where workspace_id=$1 and epic_key=$2`,[f.workspaceId,id]));
 assert.ok(await rejected(`insert into roadmap_owner_commands(workspace_id,command_id,intent_fingerprint,result) values($1,'command-only',$2,'{"kind":"pac.epic.command.v1"}')`,[f.workspaceId,'a'.repeat(64)]));
 assert.ok(await rejected(`insert into audit_events(workspace_id,event_type,metadata) values($1,'roadmap.epic.created','{}')`,[f.workspaceId]));
 assert.ok(await rejected(`insert into roadmap_epic_events select workspace_id,project_key,epic_key,99,'fake',actor_user_id,intent_fingerprint,event_kind,before_snapshot,after_snapshot,audit_id,txid_current() from roadmap_epic_events where workspace_id=$1 and epic_key=$2 limit 1`,[f.workspaceId,id]));
 for(const table of ['roadmap_epic_events','roadmap_epic_command_evidence'])assert.ok(await rejected(`delete from ${table} where workspace_id=$1`,[f.workspaceId]));
 assert.ok(await rejected(`update audit_events set metadata='{}' where workspace_id=$1 and event_type like 'roadmap.epic.%'`,[f.workspaceId]));
});

async function enrolled(label:string,ready=false){
 const t=await f.task(key(label)),w=roadmap.createRoadmapOwnerCommands(config),milestoneId=key('milestone');
 assert.equal((await w.createMilestone({commandId:key('milestone'),projectId:'project-a',milestoneId,title:'Delivery',goal:'Preserve scope',priority:1})).status,'applied');
 assert.equal((await w.enroll({commandId:key('enroll'),projectId:'project-a',taskId:t.taskId,expectedVersion:0,milestoneId,metadata:fixture.roadmapMetadata(),dependencyIds:[]})).status,'applied');
 if(ready)assert.equal((await w.changeState({commandId:key('ready'),projectId:'project-a',taskId:t.taskId,expectedVersion:1,nextStatus:'ready'})).status,'applied');
 return {...t,version:ready?2:1};
}
function barrier(){let signal!:()=>void;const promise=new Promise<void>(r=>{signal=r;});return {promise,signal};}

test('pending and rejected approval history blocks first assignment while draft FeaturePlan stays unchanged',async()=>{
 const id=await create(),t=await enrolled('history'),request=await approvals.createRoadmapApprovalRequests({database:f.database,tenant:f.tenant}).requestPlanApproval({commandId:key('approval'),projectId:'project-a',taskId:t.taskId,expectedVersion:1});
 assert.equal(request.status,'applied');assert.ok(request.status==='applied');
 assert.equal((await assign(id,t.taskId,{expectedTaskVersion:1})).status,'conflict');
 const r=await approvals.createRoadmapOwnerApprovalDecisions(config).decide({commandId:key('reject'),projectId:'project-a',taskId:t.taskId,expectedVersion:1,approvalRequestId:request.approvalRequestId,bindingFingerprint:request.bindingFingerprint,decision:'rejected'});assert.equal(r.status,'applied');
 assert.equal((await assign(id,t.taskId,{expectedTaskVersion:1})).status,'conflict');assert.equal((await read(id)).epic.revision,1);
});
test('membership versus readiness claim cannot silently invalidate the task version',async()=>{
 const id=await create(),t=await enrolled('claim-race',true);
 const results=await Promise.all([assign(id,t.taskId,{expectedTaskVersion:2}),store.createRoadmapStore({database:f.database,tenant:f.tenant}).claimReady({commandId:key('claim'),projectId:'project-a',taskId:t.taskId,expectedVersion:2})]);
 assert.deepEqual(results.map(r=>r.status).sort(),['applied','conflict']);
});
test('completion versus assignment and metadata change use a single exact revision winner',async()=>{
 for(const kind of ['assignment','metadata']){
  const id=await create(),t=await f.task(key('race-complete'));assert.equal((await assign(id,t.taskId)).status,'applied');assert.equal((await transition(id,'active')).status,'applied');
  await db.admin.query(`update project_tasks set status='completed',completed_at=now() where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId]);
  const r=await read(id),other=await f.task(key('race-extra'));
  const finish={commandId:key('finish'),projectId:'project-a',epicId:id,expectedEpicRevision:r.epic.revision,expectedEpicFingerprint:r.epic.fingerprint,nextStatus:'completed',reason:'Factual completion',attestation:'Owner accepted',expectedMembersFingerprint:r.membersFingerprint};
  const competing=kind==='assignment'?assign(id,other.taskId,{expectedDestinationRevision:r.epic.revision}):owner.editEpicMetadata({commandId:key('edit-race'),projectId:'project-a',epicId:id,expectedEpicRevision:r.epic.revision,metadata:{...meta(),title:'Changed title'},reason:'Updated intent'});
  const results=await Promise.all([owner.transitionEpic(finish),competing]);assert.deepEqual(results.map(r=>r.status).sort(),['applied','conflict']);
  const now=await read(id);if(now.epic.status==='completed')assert.ok(now.members.every(m=>m.status==='completed'));
 }
});
test('workspace-wide command keys across projects conflict without orphan state',async()=>{
 const commandId=key('shared'),epicId=key();const r=await Promise.all(['project-a','project-b'].map(projectId=>owner.createEpic({commandId,projectId,epicId,metadata:meta()})));
 assert.deepEqual(r.map(x=>x.status).sort(),['applied','conflict']);assert.equal((await db.admin.query(`select count(*)::int n from roadmap_epics where workspace_id=$1 and epic_key=$2`,[f.workspaceId,epicId])).rows[0].n,1);
});
test('concurrent exact replay produces one mutation and historical replay remains immutable after edit',async()=>{
 const id=key(),input={commandId:key('duplicate'),projectId:'project-a',epicId:id,metadata:meta()};
 const r=await Promise.all([owner.createEpic(input),owner.createEpic(input)]);assert.deepEqual(r.map(x=>x.status).sort(),['applied','replayed']);
 assert.equal((await transition(id,'active')).status,'applied');const replay=await owner.createEpic(input);assert.equal(replay.status,'replayed');if('epics' in replay)assert.equal(replay.epics[0].revision,1);
});
test('lost COMMIT ACK reconciles once after discarding its session, absent fact stays unknown',async()=>{
 for(const committed of [true,false]){
  const id=key(),input={commandId:key('ambiguous'),projectId:'project-a',epicId:id,metadata:meta()},trace=live.installQueryInterceptor(),reuse=live.installReuseMonitor();
  trace.rules.push(live.rule('commit ACK loss',s=>s.includes('executor-transaction:commit'),async(_client,config,values,send)=>{await send(committed?config:'rollback',values);throw Error('injected private transport failure');}));
  try{
   const r=await owner.createEpic(input);assert.equal(r.status,committed?'replayed':'recovery_required');assert.equal(trace.rules[0].fired,1);assert.ok(reuse.stats.destroyed>=1);assert.deepEqual(reuse.stats.violations,[]);
   assert.equal((await db.admin.query(`select count(*)::int n from roadmap_epics where workspace_id=$1 and epic_key=$2`,[f.workspaceId,id])).rows[0].n,committed?1:0);
  }finally{trace.restore();reuse.restore();}
 }
});
test('revoked Owner after unknown COMMIT performs no reconciliation business read',async()=>{
 const id=key(),trace=live.installQueryInterceptor();let committed=false,reads=0;
 trace.observe(s=>{if(committed&&/epic:replay|epic:verify|roadmap_epic_command/iu.test(s))reads++;});
 trace.rules.push(live.rule('commit then revoke',s=>s.includes('executor-transaction:commit'),async(_client,config,values,send)=>{await send(config,values);committed=true;await db.admin.query(`update users set status='disabled' where id=$1`,[f.ownerId]);throw Error('lost ACK');}));
 try{assert.equal((await owner.createEpic({commandId:key('revoked'),projectId:'project-a',epicId:id,metadata:meta()})).status,'recovery_required');assert.equal(reads,0);}finally{trace.restore();await db.admin.query(`update users set status='active' where id=$1`,[f.ownerId]);}
});
async function storedRun(){
 const helpers=await import(new URL('./helpers/runtime-fixtures.ts',import.meta.url).href) as typeof import('./helpers/runtime-fixtures');
 const persistence=await import(new URL('../../lib/db/workflow-runtime-persistence.ts',import.meta.url).href) as typeof import('../../lib/db/workflow-runtime-persistence');
 const runId=key('stored-run'),p=await persistence.createPostgresWorkflowRuntimePersistence({database:f.database,domainWorkspaceId:f.domain});assert.ok(p);
 const state=JSON.parse(JSON.stringify(helpers.transitionRuntimeState(helpers.createWorkflowRuntimeStateFixture(),'run_started')).replaceAll('"workspace-primary"',JSON.stringify(f.domain)).replaceAll('"run-one"',JSON.stringify(runId)).replaceAll('"project-one"','"project-a"'));
 await p.stateStore.create({state});return runId;
}
for(const first of ['attachment','membership'])test(`run attachment versus membership barrier schedule: ${first} first`,async()=>{
 const mutations=await import(new URL('../../lib/tasks/owner-task-mutations.ts',import.meta.url).href) as typeof import('../../lib/tasks/owner-task-mutations');
 const taskWriter=mutations.createOwnerTaskMutations({database:f.database,domainWorkspaceId:f.domain,identitySource:f.identitySource});
 const id=await create(),t=await f.task(key('attach-race')),runId=await storedRun(),trace=live.installQueryInterceptor(),locked=barrier(),release=barrier();
 trace.rules.push(live.rule('hold first task lock',s=>s.includes(first==='attachment'?'task-mutation:task-lock':'epic:task-lock'),async(_client,config,values,send)=>{const r=await send(config,values);locked.signal();await release.promise;return r;}));
 try{
  const start=first==='attachment'?taskWriter.attachRun({taskId:t.taskId,runId}):assign(id,t.taskId);
  await locked.promise;
  const second=first==='attachment'?assign(id,t.taskId):taskWriter.attachRun({taskId:t.taskId,runId});
  release.signal();const r=await Promise.all([start,second]);assert.equal(r[0].status,first==='attachment'?'attached':'applied');assert.equal(r[1].status,first==='attachment'?'conflict':'attached');
  assert.equal((await owner.changeTaskEpicMembership({commandId:key('move-after-run'),projectId:'project-a',taskId:t.taskId,sourceEpicId:id,destinationEpicId:null,expectedMembershipRevision:1,expectedTaskVersion:0,expectedSourceRevision:2,expectedDestinationRevision:null})).status,'conflict');
 }finally{release.signal();trace.restore();}
});
test('direct SQL forged canonical intent rolls back generated events and audit atomically',async()=>{
 const id=key(),commandId=key('forged-intent');await db.admin.query('begin');
 try{
  await db.admin.query(`insert into roadmap_epics(workspace_id,project_key,epic_key,metadata,status,revision,last_command_id,last_actor_id,intent_fingerprint) values($1,'project-a',$2,$3,'draft',1,$4,$5,$6)`,[f.workspaceId,id,JSON.stringify(meta()),commandId,f.ownerId,'a'.repeat(64)]);
  await db.admin.query(`select epic_finish_command($1,'project-a',$2,$3,'createEpic',$4)`,[f.workspaceId,commandId,f.ownerId,JSON.stringify({commandId,projectId:'project-a',epicId:id,metadata:{...meta(),title:'Contradictory'}})]);
  let code='';try{await db.admin.query('commit');}catch(e){code=(e as {code:string}).code;}assert.equal(code,'23514');
 }finally{await db.admin.query('rollback');}
 assert.equal((await db.admin.query(`select count(*)::int n from roadmap_epics where workspace_id=$1 and epic_key=$2`,[f.workspaceId,id])).rows[0].n,0);
});
test('new durable tables reject TRUNCATE and terminal cancelled membership stays frozen',async()=>{
 for(const table of ['roadmap_epics','roadmap_task_epic_memberships','roadmap_epic_events','roadmap_epic_membership_events','roadmap_epic_command_evidence'])assert.ok(await rejected(`truncate ${table} cascade`));
 const id=await create(),t=await f.task(key('cancelled'));assert.equal((await assign(id,t.taskId)).status,'applied');assert.equal((await transition(id,'cancelled')).status,'applied');
 assert.equal((await owner.changeTaskEpicMembership({commandId:key('remove-cancelled'),projectId:'project-a',taskId:t.taskId,sourceEpicId:id,destinationEpicId:null,expectedMembershipRevision:1,expectedTaskVersion:0,expectedSourceRevision:3,expectedDestinationRevision:null})).status,'conflict');
 await db.admin.query(`update project_tasks set status='ready' where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId]);
});
test('SQL rejects invalid bounded/canonical metadata including UTF16 ordering',async()=>{
 for(const patch of [{title:' '},{title:'\u0085'},{acceptanceCriteria:['x','x']},{acceptanceCriteria:['\uE000','😀']},{objective:'DATABASE_URL'},{nonGoals:Array(33).fill('a')}]){
  const r=await db.admin.query(`select epic_metadata($1::jsonb) valid`,[JSON.stringify({...meta(),...patch})]);assert.equal(r.rows[0].valid,false,JSON.stringify(patch));
 }
});

test('SQL and TypeScript canonical fingerprints match escaped Unicode and byte-bound metadata',async()=>{
 const m={...meta(),title:'Quote " backslash \\ 😀 \u2028',acceptanceCriteria:['A','😀','\uE000']};const r=await db.admin.query(`select epic_hash($1::jsonb) fingerprint`,[JSON.stringify(m)]);assert.equal(r.rows[0].fingerprint,domain.epicHash(m));
 const oversized={...meta(),description:'😀'.repeat(4000),acceptanceCriteria:Array.from({length:32},(_,i)=>`${i.toString().padStart(2,'0')}${'😀'.repeat(998)}`),nonGoals:Array.from({length:32},(_,i)=>`${i.toString().padStart(2,'0')}${'😀'.repeat(998)}`)};
 assert.equal((await owner.createEpic({commandId:key('oversized'),projectId:'project-a',epicId:key(),metadata:oversized})).status,'invalid_input');
});
test('populated 0029→0030 preserves old task/plan/milestone/approval/journal rows with zero backfill',async t=>{
 const fs=await import('node:fs'),crypto=await import('node:crypto');
 const name=`aipc_pgtest_epic_upgrade_${crypto.randomBytes(6).toString('hex')}`;await db.admin.query(`create database "${name}"`);
 const admin=live.adminClient(live.databaseUrl(name));await admin.connect();t.after(async()=>{await admin.end();await db.admin.query(`drop database "${name}" with(force)`);});
 const directory=new URL('../../db/migrations/',import.meta.url),names=fs.readdirSync(directory).filter(n=>/^\d{4}_.*\.sql$/u.test(n)).sort();assert.equal(names.length,30);
 const historical=new Map(fs.readFileSync(new URL('../../docs/qa/pac-rm-00-ci-01/CANDIDATE-MANIFEST.sha256',import.meta.url),'utf8').trimEnd().split('\n').map(l=>{const [sha,...path]=l.split('  ');return [path.join('  '),sha];}));
 for(const n of names.slice(0,29)){const bytes=fs.readFileSync(new URL(n,directory));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),historical.get('db/migrations/'+n));await admin.query(bytes.toString());}
 const u=await fixture.roadmapFixture({name,url:live.databaseUrl(name),admin,serverVersion:db.serverVersion,migrations:names.slice(0,29)},'epic-upgrade');
 const manual=await u.task('manual'),roadmapTask=await u.task('managed'),writer=roadmap.createRoadmapOwnerCommands({database:u.database,tenant:u.tenant,identitySource:u.identitySource});
 assert.equal((await writer.createMilestone({commandId:'upgrade-milestone',projectId:'project-a',milestoneId:'delivery',title:'Delivery',goal:'Scope',priority:1})).status,'applied');
 assert.equal((await writer.enroll({commandId:'upgrade-enroll',projectId:'project-a',taskId:roadmapTask.taskId,expectedVersion:0,milestoneId:'delivery',metadata:fixture.roadmapMetadata(),dependencyIds:[]})).status,'applied');
 const request=await approvals.createRoadmapApprovalRequests({database:u.database,tenant:u.tenant}).requestPlanApproval({commandId:'upgrade-approval',projectId:'project-a',taskId:roadmapTask.taskId,expectedVersion:1});assert.equal(request.status,'applied');assert.ok(request.status==='applied');
 assert.equal((await approvals.createRoadmapOwnerApprovalDecisions({database:u.database,tenant:u.tenant,identitySource:u.identitySource}).decide({commandId:'upgrade-decision',projectId:'project-a',taskId:roadmapTask.taskId,expectedVersion:1,approvalRequestId:request.approvalRequestId,bindingFingerprint:request.bindingFingerprint,decision:'approved'})).status,'applied');
 const tables=['project_tasks','project_task_feature_plans','roadmap_milestones','roadmap_task_events','roadmap_owner_commands','roadmap_approval_bindings','approval_requests','approval_decisions','audit_events'];
 const snapshot=async()=>Promise.all(tables.map(async table=>(await admin.query(`select to_jsonb(x) row from ${table} x order by to_jsonb(x)::text`)).rows));const before=await snapshot();
 await admin.query(fs.readFileSync(new URL('0030_roadmap_epics.sql',directory),'utf8'));assert.deepEqual(await snapshot(),before);
 for(const table of ['roadmap_epics','roadmap_task_epic_memberships','roadmap_epic_events','roadmap_epic_membership_events','roadmap_epic_command_evidence'])assert.equal((await admin.query(`select count(*)::int n from ${table}`)).rows[0].n,0);
 const apiUpgrade=api.createEpicOwnerCommands({database:u.database,tenant:u.tenant,identitySource:u.identitySource});assert.deepEqual(await apiUpgrade.getTaskEpicMembership({projectId:'project-a',taskId:manual.taskId}),{status:'available',membership:null});
 assert.equal((await apiUpgrade.createEpic({commandId:'upgrade-epic',projectId:'project-a',epicId:'new-epic',metadata:meta()})).status,'applied');
 assert.equal((await apiUpgrade.changeTaskEpicMembership({commandId:'upgrade-forbidden',projectId:'project-a',taskId:roadmapTask.taskId,sourceEpicId:null,destinationEpicId:'new-epic',expectedMembershipRevision:0,expectedTaskVersion:1,expectedSourceRevision:null,expectedDestinationRevision:1})).status,'conflict');
});
test('cross-project membership and paused-project writes remain opaque',async()=>{
 const id=key(),t=await f.task(key('cross'));assert.equal((await owner.createEpic({commandId:key('other-project'),projectId:'project-b',epicId:id,metadata:meta()})).status,'applied');assert.equal((await owner.changeTaskEpicMembership({commandId:key('foreign-assign'),projectId:'project-a',taskId:t.taskId,sourceEpicId:null,destinationEpicId:id,expectedMembershipRevision:0,expectedTaskVersion:0,expectedSourceRevision:null,expectedDestinationRevision:1})).status,'unavailable');
 const a=await create();await db.admin.query(`update projects set status='paused' where workspace_id=$1 and project_key='project-a'`,[f.workspaceId]);
 try{assert.equal((await owner.getEpic({projectId:'project-a',epicId:a})).status,'available');assert.equal((await owner.createEpic({commandId:key('paused'),projectId:'project-a',epicId:key(),metadata:meta()})).status,'unavailable');}finally{await db.admin.query(`update projects set status='active' where workspace_id=$1 and project_key='project-a'`,[f.workspaceId]);}
});
test('member capacity is enforced transactionally without partial 257th assignment',async()=>{
 const cap=await fixture.roadmapFixture(db,'epic-capacity'),writer=api.createEpicOwnerCommands({database:cap.database,tenant:cap.tenant,identitySource:cap.identitySource});
 const id='capacity-epic',prefix='capacity-task';assert.equal((await writer.createEpic({commandId:'capacity-create',projectId:'project-a',epicId:id,metadata:meta()})).status,'applied');
 await db.admin.query(`insert into project_tasks(workspace_id,project_key,task_key,title,task_type,status) select $1,'project-a',$2||'-'||lpad(n::text,3,'0'),'Capacity task','feature','draft' from generate_series(1,257) n`,[cap.workspaceId,prefix]);
 for(let i=1;i<=257;i++){
  const r=await writer.changeTaskEpicMembership({commandId:`capacity-assign-${i}`,projectId:'project-a',taskId:`${prefix}-${i.toString().padStart(3,'0')}`,sourceEpicId:null,destinationEpicId:id,expectedMembershipRevision:0,expectedTaskVersion:0,expectedSourceRevision:null,expectedDestinationRevision:i});
  assert.equal(r.status,i<=256?'applied':'conflict');
 }
 const r=await writer.getEpic({projectId:'project-a',epicId:id});assert.ok(r.status==='available');assert.equal(r.members.length,256);
 assert.deepEqual(await writer.getTaskEpicMembership({projectId:'project-a',taskId:`${prefix}-257`}),{status:'available',membership:null});
});

test('SQL integral numeric scales canonicalize to TypeScript and replay exactly',async()=>{
 const id=await create(),commandId=key('numeric'),metadata={...meta(),title:'Numeric canonicalization'},intent={commandId,projectId:'project-a',epicId:id,expectedEpicRevision:1,metadata,reason:'Owner changed scope'};
 const numeric=JSON.stringify(intent).replace('"expectedEpicRevision":1','"expectedEpicRevision":1.0');
 assert.equal((await db.admin.query(`select epic_json('{"n":1.0}'::jsonb) value`)).rows[0].value,'{"n":1}');
 await db.admin.query('begin');
 try{
  const fp=(await db.admin.query(`select epic_hash(jsonb_build_array('pac.epic.intent.v1',$1::text,$2::text,'editEpicMetadata',$3::jsonb)) fp`,[f.workspaceId,f.ownerId,numeric])).rows[0].fp;
  await db.admin.query(`update roadmap_epics set metadata=$3,revision=revision+1,last_command_id=$4,last_actor_id=$5,intent_fingerprint=$6 where workspace_id=$1 and epic_key=$2`,[f.workspaceId,id,JSON.stringify(metadata),commandId,f.ownerId,fp]);
  await db.admin.query(`select epic_finish_command($1,'project-a',$2,$3,'editEpicMetadata',$4)`,[f.workspaceId,commandId,f.ownerId,numeric]);await db.admin.query('commit');
 }catch(e){await db.admin.query('rollback');throw e;}
 assert.equal((await owner.editEpicMetadata(intent)).status,'replayed');
});
test('SQL metadata edit cannot rewrite blocker, and non-string reason cannot mint canonical evidence',async()=>{
 const id=await create();assert.equal((await transition(id,'active')).status,'applied');assert.equal((await transition(id,'blocked')).status,'applied');
 assert.ok(await rejected(`update roadmap_epics set metadata=jsonb_set(metadata,'{title}','"Hidden blocker edit"'),blocker_reason='Unrecorded blocker',revision=revision+1,last_command_id='blocked-edit' where workspace_id=$1 and epic_key=$2`,[f.workspaceId,id]));
 const fresh=await create(),commandId=key('boolean-reason'),metadata={...meta(),title:'Changed'};
 const intent={commandId,projectId:'project-a',epicId:fresh,expectedEpicRevision:1,metadata,reason:false};await db.admin.query('begin');
 try{
  const fp=(await db.admin.query(`select epic_hash(jsonb_build_array('pac.epic.intent.v1',$1::text,$2::text,'editEpicMetadata',$3::jsonb)) fp`,[f.workspaceId,f.ownerId,JSON.stringify(intent)])).rows[0].fp;
  await db.admin.query(`update roadmap_epics set metadata=$3,revision=revision+1,last_command_id=$4,last_actor_id=$5,intent_fingerprint=$6 where workspace_id=$1 and epic_key=$2`,[f.workspaceId,fresh,JSON.stringify(metadata),commandId,f.ownerId,fp]);
  await db.admin.query(`select epic_finish_command($1,'project-a',$2,$3,'editEpicMetadata',$4)`,[f.workspaceId,commandId,f.ownerId,JSON.stringify(intent)]);
  let code='';try{await db.admin.query('commit');}catch(e){code=(e as {code:string}).code;}assert.equal(code,'23514');
 }finally{await db.admin.query('rollback');}
 assert.equal((await read(fresh)).epic.revision,1);
});

test('actor-bound replay denies changed Owner and real non-Owner membership without business reads',async()=>{
 const crypto=await import('node:crypto'),second=crypto.randomUUID(),member=crypto.randomUUID();
 for(const id of [second,member]){await db.admin.query(`insert into users(id,email,name,status) values($1,$2,'Test identity','active')`,[id,`${id}@epic.test`]);await db.admin.query(`insert into workspace_members(workspace_id,user_id,status) values($1,$2,'active')`,[f.workspaceId,id]);}
 await db.admin.query(`insert into member_role_assignments(member_id,role_id) select m.id,r.id from workspace_members m join roles r on r.workspace_id=m.workspace_id and r.code='owner' where m.workspace_id=$1 and m.user_id=$2`,[f.workspaceId,second]);
 const input={commandId:key('actor-bound'),projectId:'project-a',epicId:key(),metadata:meta()};assert.equal((await owner.createEpic(input)).status,'applied');
 const changed=api.createEpicOwnerCommands({...config,identitySource:{resolve:()=>({userId:second})}});assert.equal((await changed.createEpic(input)).status,'conflict');
 const denied=api.createEpicOwnerCommands({...config,identitySource:{resolve:()=>({userId:member})}}),trace=live.installQueryInterceptor();let business=0;trace.observe(s=>{if(/epic:|roadmap_owner_commands/iu.test(s))business++;});
 try{assert.deepEqual(await denied.createEpic(input),{status:'unavailable'});assert.deepEqual(await denied.getEpic({projectId:'project-a',epicId:input.epicId}),{status:'unavailable'});assert.equal(business,0);}finally{trace.restore();}
});
test('Owner revocation waits for the authorized mutation commit and denies the subsequent read',async()=>{
 const trace=live.installQueryInterceptor(),entered=barrier(),release=barrier(),revoker=live.adminClient(db.url);await revoker.connect();
 trace.rules.push(live.rule('after authority locks',s=>s.includes('epic:replay'),async(_client,config,values,send)=>{const r=await send(config,values);entered.signal();await release.promise;return r;}));
 let revoke:Promise<unknown>|undefined;
 try{
  const mutation=owner.createEpic({commandId:key('revocation-race'),projectId:'project-a',epicId:key(),metadata:meta()});await entered.promise;
  const pid=(await revoker.query('select pg_backend_pid() pid')).rows[0].pid;revoke=revoker.query(`update users set status='disabled' where id=$1`,[f.ownerId]);
  let blocked=false;for(let i=0;i<100;i++){blocked=(await db.admin.query('select cardinality(pg_blocking_pids($1))>0 blocked',[pid])).rows[0].blocked;if(blocked)break;await new Promise(r=>setTimeout(r,5));}
  assert.equal(blocked,true);release.signal();assert.equal((await mutation).status,'applied');await revoke;assert.equal((await owner.getEpic({projectId:'project-a',epicId:'missing'})).status,'unavailable');
 }finally{release.signal();if(revoke)await revoke;trace.restore();await revoker.end();await db.admin.query(`update users set status='active' where id=$1`,[f.ownerId]);}
});

test('planning Workflow Run binding, including unknown/missing Run, blocks membership',async()=>{
 const planning=await import(new URL('../../lib/development/feature-plan-planning-requests.ts',import.meta.url).href) as typeof import('../../lib/development/feature-plan-planning-requests');
 const id=await create(),t=await f.task(key('planning-run'));
 const requests=planning.createFeaturePlanPlanningRequests({database:f.database,domainWorkspaceId:f.domain,identitySource:f.identitySource});
 const begun=await requests.begin({idempotencyKey:planning.newPlanningFormKey(),taskId:t.taskId,requestFingerprint:'sha256:'+'1'.repeat(64),providerId:'mock',providerModelId:'mock/model'});
 assert.equal(begun.status,'started');assert.equal((await assign(id,t.taskId)).status,'conflict');
});

test('membership history protects the task technical UUID used by immutable audit references',async()=>{
 const crypto=await import('node:crypto'),id=await create(),t=await f.task(key('stable-uuid'));assert.equal((await assign(id,t.taskId)).status,'applied');
 assert.ok(await rejected(`update project_tasks set id=$3 where workspace_id=$1 and task_key=$2`,[f.workspaceId,t.taskId,crypto.randomUUID()]));
});

test('Epic semantic fingerprint binds the full workspace/project/Epic identity',async()=>{
 const id=await create(),other=await fixture.roadmapFixture(db,'epic-digest'),foreign=api.createEpicOwnerCommands({database:other.database,tenant:other.tenant,identitySource:other.identitySource});
 assert.equal((await foreign.createEpic({commandId:'same-identity',projectId:'project-a',epicId:id,metadata:meta()})).status,'applied');
 const left=await read(id),right=await foreign.getEpic({projectId:'project-a',epicId:id});assert.ok(right.status==='available');assert.notEqual(left.epic.fingerprint,right.epic.fingerprint);
 assert.equal(domain.parseEpicSnapshot(right.epic,f.tenant.workspaceDatabaseId),null);
});

test('terminal same-state and metadata no-op commands return invalid_input without revisions',async()=>{
 const id=await create();assert.equal((await transition(id,'cancelled')).status,'applied');
 assert.equal((await transition(id,'cancelled')).status,'invalid_input');
 assert.equal((await owner.editEpicMetadata({commandId:key('terminal-noop'),projectId:'project-a',epicId:id,metadata:meta(),expectedEpicRevision:2,reason:'No effective change'})).status,'invalid_input');
 assert.equal((await read(id)).epic.revision,2);
});
