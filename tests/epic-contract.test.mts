import assert from 'node:assert/strict';
import { test } from 'node:test';
const d=await import(new URL('../lib/roadmap/epic-contract.ts',import.meta.url).href) as typeof import('../lib/roadmap/epic-contract');
const metadata=()=>({title:'Epic',objective:'Deliver scope',description:null,acceptanceCriteria:['Acceptance'],nonGoals:[],priority:'P1'});
const command=()=>({commandId:'create-epic',projectId:'project-a',epicId:'epic-a',metadata:metadata()});
test('metadata detached, bounded, trimmed, UTF16-sorted, frozen and exact',()=>{
 const raw={...metadata(),title:' Epic ',acceptanceCriteria:['\uE000','😀','A']};const before=structuredClone(raw);const v=d.normalizeEpicMetadata(raw);
 assert.ok(v);assert.deepEqual(v.acceptanceCriteria,['A','😀','\uE000']);assert.equal(v.title,'Epic');assert.deepEqual(raw,before);assert.ok(Object.isFrozen(v.acceptanceCriteria));
});
test('all hostile boundaries reject without invoking proxy/accessors/toJSON',()=>{
 let calls=0;const g={...metadata(),get title(){calls++;throw Error('private');}};
 for(const v of [g,new Proxy(metadata(),{}),{...metadata(),toJSON(){calls++;return {};}}])assert.equal(d.normalizeEpicMetadata(v),null);
 assert.equal(calls,0);assert.equal(d.normalizeEpicCommand('createEpic',new Proxy(command(),{})),null);
});
for(const patch of [{acceptanceCriteria:[]},{acceptanceCriteria:['a','a']},{acceptanceCriteria:['a',' a ']},{nonGoals:Array(33).fill('a')},{title:'x'.repeat(201)},{objective:'sk-abcdefghijk'},{description:'password=secret'},{title:'\ud800'},{priority:'urgent'},{unknown:true}])test(`metadata denies ${JSON.stringify(patch)}`,()=>assert.equal(d.normalizeEpicMetadata({...metadata(),...patch}),null));
test('sparse and decorated arrays reject before reading indices',()=>{assert.equal(d.normalizeEpicMetadata({...metadata(),acceptanceCriteria:Array(2)}),null);assert.equal(d.normalizeEpicMetadata({...metadata(),nonGoals:Object.assign([],{extra:1})}),null);});
test('identity/workspace injection and malformed CAS fail closed',()=>{
 assert.equal(d.normalizeEpicCommand('createEpic',{...command(),workspaceId:'caller'}),null);
 assert.equal(d.normalizeEpicCommand('editEpicMetadata',{...command(),expectedEpicRevision:-1,reason:'change'}),null);
 assert.equal(d.normalizeEpicCommand('editEpicMetadata',{...command(),expectedEpicRevision:1.5,reason:'change'}),null);
});
test('membership requires both endpoint revisions and prevents no-op',()=>{
 const c={commandId:'assign',projectId:'project-a',taskId:'task-a',sourceEpicId:null,destinationEpicId:'epic-a',expectedMembershipRevision:0,expectedTaskVersion:0,expectedSourceRevision:null,expectedDestinationRevision:1};
 assert.ok(d.normalizeEpicCommand('changeTaskEpicMembership',c));
 for(const patch of [{sourceEpicId:'epic-a'},{expectedSourceRevision:0},{expectedDestinationRevision:null},{destinationEpicId:null}])assert.equal(d.normalizeEpicCommand('changeTaskEpicMembership',{...c,...patch}),null);
});
test('completion requires attestation and exact member fingerprint; other states reject extra attestation',()=>{
 const c={commandId:'complete',projectId:'project-a',epicId:'epic-a',expectedEpicRevision:2,expectedEpicFingerprint:'a'.repeat(64),nextStatus:'completed',reason:'complete',attestation:'Accepted factual result',expectedMembersFingerprint:'b'.repeat(64)};
 assert.ok(d.normalizeEpicCommand('transitionEpic',c));assert.equal(d.normalizeEpicCommand('transitionEpic',{...c,attestation:null}),null);assert.equal(d.normalizeEpicCommand('transitionEpic',{...c,nextStatus:'active'}),null);
});
test('terminal lifecycle never reopens and fingerprints are deterministic across key order',()=>{
 assert.deepEqual(d.epicTransitions.completed,[]);assert.deepEqual(d.epicTransitions.cancelled,[]);assert.throws(()=> (d.epicTransitions.active as string[]).push('draft'));assert.equal(d.epicHash({b:2,a:1}),d.epicHash({a:1,b:2}));
});

test('public snapshot validation rejects contradictory blocked and completion facts even with matching hash',()=>{
 const workspace='00000000-0000-4000-8000-000000000001';
 const semantic={projectId:'project-a',epicId:'epic-a',metadata:metadata(),status:'blocked',revision:2,blockerReason:null,completion:null};
 const snapshot={...semantic,fingerprint:d.epicHash(['pac.epic.semantic.v1',workspace,semantic]),createdAt:'2026-12-06T00:00:00.000Z',updatedAt:'2026-12-06T00:00:01.000Z',completedAt:null,cancelledAt:null};assert.equal(d.parseEpicSnapshot(snapshot,workspace),null);
 const complete={...semantic,status:'completed',completion:{statement:'Accepted'},blockerReason:null};assert.equal(d.parseEpicSnapshot({...snapshot,...complete,fingerprint:d.epicHash(['pac.epic.semantic.v1',workspace,complete]),completedAt:'2026-12-06T00:00:01.000Z'},workspace),null);
});
test('forged tenant and caller database IDs never establish the trusted Owner boundary',async()=>{
 const api=await import(new URL('../lib/roadmap/epic-owner-commands.ts',import.meta.url).href) as typeof import('../lib/roadmap/epic-owner-commands');let connections=0;
 assert.throws(()=>api.createEpicOwnerCommands({database:{connect(){connections++;throw Error('must not connect');}},tenant:{workspaceId:'workspace-a',workspaceDatabaseId:'00000000-0000-4000-8000-000000000001'},identitySource:{resolve:()=>({userId:'00000000-0000-4000-8000-000000000001'})}}));assert.equal(connections,0);
});
