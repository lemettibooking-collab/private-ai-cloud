import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const gate=await import(new URL('../scripts/verification/reconciliation-dependency-disposition-v1.mjs',import.meta.url).href);
const historical:Record<string,readonly [string,string]>={
 '.github/workflows/pac-owner-ui.yml':['docs/qa/pac-rm-00-ci-01/historical-pac-owner-ui.yml.txt','b17dca6bcd49940a04f710015d4ff1684461688befdbf91cbc7df707a2127f6d'],
 'tests/reconciliation-source-disposition.test.mts':['docs/qa/pac-rm-00-ci-01/historical-reconciliation-source-disposition.test.mts.txt','fbeb40dd0c7dd7fa4a0c917b6375914626243dd173b245b2e37188f41f091e8f'],
};
const read=(p:string)=>{
 const fixture=historical[p],bytes=readFileSync(new URL('../'+(fixture?fixture[0]:p),import.meta.url));
 if(fixture)assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture[1]);
 return bytes;
};
const d=JSON.parse(read('docs/qa/pac-ci-pg-reconciliation-02/source-disposition-v1.json').toString());
const context=()=>({platform:'linux',scope:'owner_reviewed_source_only',now:Date.parse('2026-12-06T12:00:00Z'),packageSha256:createHash('sha256').update(read('package.json')).digest('hex'),lockSha256:createHash('sha256').update(read('package-lock.json')).digest('hex'),fullBytes:read('docs/qa/pac-dependency-security-review-01/audit-full.json'),productionBytes:read('docs/qa/pac-dependency-security-review-01/audit-production.json'),parentDescriptorBytes:read('docs/qa/pac-baseline-integration-03/dependency-descriptor.json')});
const delta=()=>[...Object.keys(gate.patchSha256),gate.verificationPaths[0]].map(path=>({path,status:'M',oldMode:'100644',newMode:'100644'})).concat(d.addedPaths.map((path:string)=>({path,status:'A',oldMode:'000000',newMode:'100644'})));
test('v1 source continuation retains exact parent security context',()=>gate.validateContext(d,context()));
test('v1 source continuation allows exact finite source delta',()=>gate.verifySourceDelta(d,delta(),read));
for(const platform of ['darwin','win32','unknown'])test(`v1 rejects ${platform}`,()=>assert.throws(()=>gate.validateContext(d,{...context(),platform})));
for(const [name,change] of [
 ['expiry',{now:Date.parse('2026-12-13T23:59:59+03:00')}],['untrusted',{scope:'generated_code'}],['lock',{lockSha256:'0'.repeat(64)}],['parent bytes',{parentDescriptorBytes:Buffer.from('{}')}],
] as const)test(`v1 rejects context ${name}`,()=>assert.throws(()=>gate.validateContext(d,{...context(),...change})));
for(const [name,change] of [
 ['extended expiry',{expiresAt:'2027-01-01T00:00:00Z'}],['Windows',{allowedOs:['linux','win32']}],['execution authority',{generatedCodeQaAuthorized:true}],['baseline',{sourceBase:'0'.repeat(40)}],['parent binding',{parentDescriptorSha256:'0'.repeat(64)}],['unknown field',{extra:true}],
] as const)test(`v1 rejects descriptor ${name}`,()=>assert.throws(()=>gate.validateContext({...d,...change},context())));
for(const fault of ['extra app','changed patch','changed verification','missing path','unlisted addition','deletion','rename','mode','old mode','duplicate','traversal','historical evidence'])test(`v1 source rejects ${fault}`,()=>{
 const entries=delta();let reader=read;
 if(fault==='extra app')entries.push({path:'lib/db/executor-start-store.ts',status:'M',oldMode:'100644',newMode:'100644'});
 if(fault==='changed patch'||fault==='changed verification')reader=p=>(p===(fault==='changed patch'?Object.keys(gate.patchSha256)[0]:gate.verificationPaths[0])?Buffer.from('tamper'):read(p));
 if(fault==='missing path')entries.pop();
 if(fault==='unlisted addition')entries.push({path:'docs/qa/pac-ci-pg-reconciliation-02/unreviewed.json',status:'A',oldMode:'000000',newMode:'100644'});
 if(fault==='deletion')entries[0].status='D';
 if(fault==='rename')entries[0].status='R100';
 if(fault==='mode')entries[0].newMode='100755';
 if(fault==='old mode')entries[0].oldMode='100755';
 if(fault==='duplicate')entries.push({...entries[0]});
 if(fault==='traversal')entries[0].path='docs/qa/pac-ci-pg-reconciliation-02/../escape';
 if(fault==='historical evidence')entries.push({path:'docs/qa/pac-dependency-security-review-01/audit-full.json',status:'M',oldMode:'100644',newMode:'100644'});
 assert.throws(()=>gate.verifySourceDelta(d,entries,reader));
});
test('v1 rejects changed literal patch allocation',()=>assert.throws(()=>gate.validateContext({...d,patchSha256:{...d.patchSha256,[Object.keys(gate.patchSha256)[0]]:'0'.repeat(64)}},context())));
for(const path of ['lib/unreviewed.ts','docs/qa/pac-ci-pg-reconciliation-02/../x','/absolute','docs/qa/pac-ci-pg-reconciliation-02/x\\y'])test(`v1 allocation rejects ${path}`,()=>assert.throws(()=>gate.validateContext({...d,addedPaths:[...d.addedPaths,path]},context())));
test('v1 parses NUL framed Git metadata without path splitting',()=>{
 const raw=':100644 100644 '+'a'.repeat(40)+' '+'b'.repeat(40)+' M\0lib/executors/openai-agents-reconciliation.ts\0';
 assert.equal(gate.parseSourceDelta(raw)[0].path,'lib/executors/openai-agents-reconciliation.ts');
 for(const invalid of [raw.slice(0,-1),raw.replace(' M\0',' D\0'),raw.replace(' M\0',' R100\0'),raw.replace('lib/executors','../lib/executors')])assert.throws(()=>gate.parseSourceDelta(invalid));
});
