import assert from 'node:assert/strict';
import { test } from 'node:test';
const live=await import(new URL('./helpers/live-pg.ts',import.meta.url).href) as typeof import('./helpers/live-pg');
const fixture=await import(new URL('../fixtures/roadmap.mts',import.meta.url).href) as typeof import('../fixtures/roadmap.mts');
const platform=await import(new URL('../../lib/composition/owner-platform-console.ts',import.meta.url).href) as typeof import('../../lib/composition/owner-platform-console');
const db=await live.useLiveDatabase('platform_owner'),f=await fixture.roadmapFixture(db,'platform-owner');
await db.admin.query("insert into auth_identities(user_id,provider,provider_subject,status) values($1,'github','975461','active')",[f.ownerId]);
const session={pacIdentity:{provider:'github',providerSubject:'975461'}};
const reader=platform.createOwnerPlatformConsole({database:f.database,domainWorkspaceId:f.domain,session});
test('empty usage is factual, billing and host anti-replay remain explicitly unknown; SELECT only',async()=>{
 const trace=live.installQueryInterceptor(),writes:string[]=[];trace.observe(sql=>{if(/\b(insert|update|delete)\b/iu.test(sql)&&!sql.includes('for share'))writes.push(sql);});
 try{const r=await reader.read({project:'project-a'});assert.equal(r.state,'available');if(r.state!=='available')return;
 assert.deepEqual(r.invocations,[]);assert.deepEqual(r.exposures,[]);assert.equal(r.providerBilling,'not_integrated');assert.equal(r.security.pilotReceipt,'not_inspected');assert.equal(r.runtimeDispatchAllowed,false);assert.deepEqual(writes,[]);
 assert.equal(r.workspaceName,f.domain);assert.equal(r.selected?.projectId,'project-a');assert.doesNotMatch(JSON.stringify(r),/DATABASE_URL|providerSubject|975461|api[_-]?key|configuration_json/u);
 }finally{trace.restore();}
});
test('invalid filters and unknown projects never broaden to all projects',async()=>{
 for(const input of [{project:['project-a']},{project:'missing'},{model:['model']},{model:'sk-secret secret'},{period:'3650'},{status:'invalid'}])assert.notEqual((await reader.read(input)).state,'available');
});
test('revoked or absent Owner session cannot read raw platform business data',async()=>{
 const trace=live.installQueryInterceptor(),business:string[]=[];trace.observe(sql=>{if(sql.includes('platform:'))business.push(sql);});
 try{for(const deniedSession of [null,{pacIdentity:{provider:'github',providerSubject:'999999999'}}]){
  const denied=platform.createOwnerPlatformConsole({database:f.database,domainWorkspaceId:f.domain,session:deniedSession});assert.notEqual((await denied.read()).state,'available');
 }await db.admin.query("update workspace_members set status='disabled' where workspace_id=$1 and user_id=$2",[f.workspaceId,f.ownerId]);
 try{assert.notEqual((await reader.read()).state,'available');}finally{await db.admin.query("update workspace_members set status='active' where workspace_id=$1 and user_id=$2",[f.workspaceId,f.ownerId]);}
 assert.deepEqual(business,[]);
 }finally{trace.restore();}
});
test('actual scoped audit excludes another project and never returns raw metadata',async()=>{
 const marker='private customer input sentinel';
 await db.admin.query("insert into audit_events(workspace_id,event_type,entity_type,metadata) values($1,'task.created','project_task',$2::jsonb),($1,'task.created','project_task',$3::jsonb)",[f.workspaceId,JSON.stringify({projectId:'project-a',private:marker}),JSON.stringify({projectId:'project-b',private:marker})]);
 const r=await reader.read({project:'project-a'});assert.equal(r.state,'available');if(r.state!=='available')return;
 assert.equal(r.audit.filter(a=>a.eventType==='task.created').length,1);assert.doesNotMatch(JSON.stringify(r),/private customer input sentinel/u);
});
test('a successful invocation projects tokens and estimate without inventing billed cost; filters run in PostgreSQL',async()=>{
 // A deterministic query fixture exercises the projection while the rest of the
 // real PostgreSQL read path and authorization still run. No model is invoked.
 const trace=live.installQueryInterceptor();let filters:readonly unknown[]|undefined;
 trace.rules.push(live.rule('usage projection',live.sqlTag('platform:usage'),async(_client,_sql,v)=>{filters=v;return{rowCount:1,rows:[{project_id:'project-a',invocation_id:'inv-usage-proof',provider_model_id:'verified-test-model',status:'succeeded',input_tokens:'12',output_tokens:'8',total_tokens:'20',cost_usd_micros:'46',created_at:'2026-12-05 00:00:00+00',reservation_status:'settled',reserved_total_tokens:'100',reserved_cost_usd_micros:'200'}]};}));
 try{const r=await reader.read({project:'project-a',model:'verified-test-model',period:'7',status:'succeeded'});assert.equal(r.state,'available');if(r.state!=='available')return;
 assert.equal(r.invocations[0].totalTokens,20);assert.equal(r.invocations[0].estimatedCostUsdMicros,46);assert.equal(r.invocations[0].reservedCostUsdMicros,200);assert.equal(r.providerBilling,'not_integrated');assert.deepEqual(filters,[f.workspaceId,['project-a'],'verified-test-model',7,'succeeded']);
 }finally{trace.restore();}
});
test('real PostgreSQL invocation ledger is read and filtered by exact project/model/period/status without billing fabrication',async()=>{
 const runtime=await import(new URL('./helpers/runtime-fixtures.ts',import.meta.url).href) as typeof import('./helpers/runtime-fixtures');
 const persistence=await import(new URL('../../lib/db/workflow-runtime-persistence.ts',import.meta.url).href) as typeof import('../../lib/db/workflow-runtime-persistence');
 await db.admin.query("insert into projects(workspace_id,project_key,display_name,status) values($1,'project-one','Invocation fixture','active')",[f.workspaceId]);
 const base=runtime.transitionRuntimeState(runtime.createWorkflowRuntimeStateFixture(),'run_started');
 const state=JSON.parse(JSON.stringify(base).replaceAll('"workspace-primary"',JSON.stringify(f.domain)));
 const store=await persistence.createPostgresWorkflowRuntimePersistence({database:f.database,domainWorkspaceId:f.domain});assert(store);await store.stateStore.create({state});
 const run=(await db.admin.query("select id from workflow_runs where workspace_id=$1 and runtime_id='run-one'",[f.workspaceId])).rows[0].id;
 const claim=(await db.admin.query(`insert into workflow_runtime_claims(workspace_id,run_id,step_id,attempt_number,expected_revision,execution_id,status,lease_expires_at,released_at) values($1,$2,'step-one',1,1,'usage-execution','released',now()+interval '5 minutes',now()) returning id`,[f.workspaceId,run])).rows[0].id;
 const execution=(await db.admin.query(`insert into workflow_runtime_executions(workspace_id,run_id,claim_id,step_id,attempt_number,expected_revision,execution_id,request_fingerprint,status,started_at,completed_at) values($1,$2,$3,'step-one',1,1,'usage-execution',$4,'completed',now(),now()) returning id`,[f.workspaceId,run,claim,'a'.repeat(64)])).rows[0].id;
 await db.admin.query(`insert into workflow_model_invocations(workspace_id,workflow_run_id,workflow_execution_id,invocation_id,run_revision,project_id,workflow_id,agent_id,agent_binding_id,step_id,attempt_number,model_profile_id,request_fingerprint,reservation_token,status,provider_id,deployment_id,provider_model_id,provider_model_version,outcome,finish_reason,input_tokens,output_tokens,total_tokens,latency_ms,cost_usd_micros,started_at,completed_at,provider_request_model_id,provider_identity_version)
 values($1,$2,$3,'actual-usage-proof',1,'project-one','workflow-one','agent-one','agent-one-binding','step-one',1,'model-shared',$4,gen_random_uuid(),'succeeded','provider-mock','deployment-mock','mock/model:alias','version-1','succeeded','stop',100,5,105,5,200,now(),now(),'mock/model:v1',2)`,[f.workspaceId,run,execution,'sha256:'+'a'.repeat(64)]);
 const r=await reader.read({project:'project-one',model:'mock/model:alias',period:'1',status:'succeeded'});assert.equal(r.state,'available');if(r.state!=='available')return;
 assert.equal(r.invocations.length,1);assert.equal(r.invocations[0].totalTokens,105);assert.equal(r.invocations[0].estimatedCostUsdMicros,200);assert.equal(r.invocations[0].reservedCostUsdMicros,null);assert.equal(r.providerBilling,'not_integrated');
 for(const filter of [{project:'project-a'},{project:'project-one',model:'different'},{project:'project-one',status:'failed'}]){const empty=await reader.read(filter);assert.equal(empty.state,'available');if(empty.state==='available')assert.equal(empty.invocations.length,0);}
});
