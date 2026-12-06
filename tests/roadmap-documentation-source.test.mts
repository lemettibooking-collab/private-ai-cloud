import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const gate=await import(new URL('../scripts/verification/roadmap-documentation-dependency-v1.mjs',import.meta.url).href);
const source=await import(new URL('../scripts/verification/roadmap-documentation-source-v1.mjs',import.meta.url).href);
// Preserve the historical allocation test against its original two reviewed inputs.
const historical:Record<string,[string,string]>={".github/workflows/pac-owner-ui.yml": ["docs/qa/pac-rm-01-accept-01/historical-pac-owner-ui.yml.txt", "f72138b8dc009e69ced10335102f5f93150c0e9c6e221e168516c1f9409607c3"], "tests/roadmap-documentation-source.test.mts": ["docs/qa/pac-rm-01-accept-01/historical-roadmap-documentation-source.test.mts.txt", "b64a09108fdb13cf601092a2b920e90bcc1052c3733d4c00a0d191293aa27698"]};
const canonicalBytes=readFileSync(new URL('../docs/qa/pac-rm-01-corr-01-implement-01/HISTORICAL-ALLOCATION-INPUTS-v1.json',import.meta.url));
assert.equal(createHash('sha256').update(canonicalBytes).digest('hex'),'5ef48f841f0069f89c7d8137f8c277f97e727e9ad9879c861afeb1095056142c');
const canonicalRows:Record<string,{sha256:string;utf8:string}>=Object.fromEntries(JSON.parse(canonicalBytes.toString()).files.map((r:{path:string;sha256:string;utf8:string})=>[r.path,r]));
const read=(p:string)=>{const entry=historical[p];if(entry){const bytes=readFileSync(new URL('../'+entry[0],import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),entry[1]);return bytes;}if(p==='docs/README.md'||p==='docs/ROADMAP.md'){const row=canonicalRows[p];assert.ok(row);const bytes=Buffer.from(row.utf8);assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);return bytes;}return readFileSync(new URL('../'+p,import.meta.url));};
const hash=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
const d=JSON.parse(read('docs/qa/pac-rm-00-ci-01/source-disposition-v1.json').toString());
const context=()=>({platform:'linux',scope:'owner_reviewed_source_only',now:Date.parse('2026-12-06T12:00:00Z'),packageSha256:hash(read('package.json')),lockSha256:hash(read('package-lock.json')),fullBytes:read('docs/qa/pac-dependency-security-review-01/audit-full.json'),productionBytes:read('docs/qa/pac-dependency-security-review-01/audit-production.json'),parentDescriptorBytes:read('docs/qa/pac-baseline-integration-03/dependency-descriptor.json'),reconciliationDescriptorBytes:read('docs/qa/pac-ci-pg-reconciliation-02/source-disposition-v1.json')});
const modified=['docs/README.md','docs/ROADMAP.md','.github/workflows/pac-owner-ui.yml','tests/reconciliation-source-disposition.test.mts'];
const delta=()=>modified.map(path=>({path,status:'M',oldMode:'100644',newMode:'100644'})).concat(d.addedPaths.map((path:string)=>({path,status:'A',oldMode:'000000',newMode:'100644'})));
test('documentation continuation retains exact parent context and finite delta',()=>{gate.validateContext(d,context());gate.verifySourceDelta(d,delta(),read);});
for(const platform of ['darwin','win32','unknown'])test(`documentation gate rejects actual context ${platform}`,()=>assert.throws(()=>gate.validateContext(d,{...context(),platform})));
for(const [name,change] of [
 ['expiry',{now:Date.parse('2026-12-13T23:59:59+03:00')}],['untrusted',{scope:'generated_code'}],['lock',{lockSha256:'0'.repeat(64)}],['old descriptor',{parentDescriptorBytes:Buffer.from('{}')}],['reconciliation descriptor',{reconciliationDescriptorBytes:Buffer.from('{}')}],
] as const)test(`documentation context denies ${name}`,()=>assert.throws(()=>gate.validateContext(d,{...context(),...change})));
for(const [name,change] of [
 ['extended expiry',{expiresAt:'2027-01-01T00:00:00Z'}],['Windows',{allowedOs:['linux','win32']}],['execution authority',{generatedCodeQaAuthorized:true}],['baseline',{sourceBase:'0'.repeat(40)}],['documentation commit',{documentationCommit:'0'.repeat(40)}],['documentation tree',{documentationTree:'0'.repeat(40)}],['parent bytes',{reconciliationDescriptorSha256:'0'.repeat(64)}],['unknown field',{extra:true}],
] as const)test(`documentation allocation denies ${name}`,()=>assert.throws(()=>gate.validateContext({...d,...change},context())));
for(const fault of ['application','migration','dependency','unrelated workflow','old security','extra evidence','missing','duplicate','deletion','rename','mode','old mode','traversal','changed ADR','changed spec','changed Owner record','changed CI','changed fixture','changed test','changed helper'])test(`documentation delta rejects ${fault}`,()=>{
 const entries=delta();let reader=read;
 const unrelated:Record<string,string>={application:'lib/db/roadmap-store.ts',migration:'db/migrations/0030_roadmap_epics.sql',dependency:'package-lock.json','unrelated workflow':'.github/workflows/quality.yml','old security':'scripts/verification/dependency-disposition.mjs','extra evidence':'docs/qa/pac-rm-00-ci-01/unreviewed.json'};
 if(unrelated[fault])entries.push({path:unrelated[fault],status:fault==='migration'||fault==='extra evidence'?'A':'M',oldMode:fault==='migration'||fault==='extra evidence'?'000000':'100644',newMode:'100644'});
 if(fault==='missing')entries.pop();if(fault==='duplicate')entries.push({...entries[0]});if(fault==='deletion')entries[0].status='D';if(fault==='rename')entries[0].status='R100';if(fault==='mode')entries[0].newMode='100755';if(fault==='old mode')entries[0].oldMode='100755';if(fault==='traversal')entries[0].path='docs/../escape';
 const tamper:Record<string,string>={'changed ADR':'docs/architecture/pac-rm-00-epic-roadmap-adr-v2-candidate.md','changed spec':'docs/qa/pac-rm-00-gate-01/MIGRATION-0030-SPEC-v2.md','changed Owner record':'docs/qa/pac-rm-00-accept-01/OWNER-APPROVAL-v1.md','changed CI':gate.verificationPaths[0],'changed fixture':'docs/qa/pac-rm-00-ci-01/historical-pac-owner-ui.yml.txt','changed test':gate.verificationPaths[3],'changed helper':gate.verificationPaths[1]};
 if(tamper[fault])reader=p=>p===tamper[fault]?Buffer.from('tamper'):read(p);
 // The complete manifest binds evidence/fixture bytes; the allocation additionally pins historical fixture.
 assert.throws(()=>gate.verifySourceDelta(d,entries,reader));
});
test('unknown added application allocation cannot be inserted into descriptor',()=>assert.throws(()=>gate.validateContext({...d,addedPaths:[...d.addedPaths,'lib/unapproved.ts']},context())));
test('documentation hashes cannot be changed in the descriptor',()=>assert.throws(()=>gate.validateContext({...d,documentationSha256:{...d.documentationSha256,'docs/ROADMAP.md':'0'.repeat(64)}},context())));
const whitespace=()=>{const lines=read(source.historicalWhitespace.path).toString().split('\n');return source.historicalWhitespace.lines.map((n:number)=>`${source.historicalWhitespace.path}:${n}: trailing whitespace.\n+${lines[n-1]}\n`).join('');};
test('exact six byte-preserved historical whitespace observations accepted',()=>source.verifyHistoricalWhitespace(whitespace(),read));
for(const fault of ['missing','duplicate','additional','changed line number','changed content','changed file'])test(`whitespace rejects ${fault}`,()=>{
 let raw=whitespace();let reader=read;
 if(fault==='missing')raw='';if(fault==='duplicate')raw+=raw;if(fault==='additional')raw+='unrelated.ts:1: trailing whitespace.\n+bad  \n';if(fault==='changed line number')raw=raw.replace(':3:',':99:');if(fault==='changed content')raw=raw.replace('PROPOSED','ACCEPTED');if(fault==='changed file')reader=p=>Buffer.concat([read(p),Buffer.from(' ')]);
 assert.throws(()=>source.verifyHistoricalWhitespace(raw,reader));
});
test('workflow freezes every transitive helper and routes new gates without removing stages',()=>{
 const workflow=read('.github/workflows/pac-owner-ui.yml').toString();
 for(const name of ['roadmap-documentation-source-v1.mjs','roadmap-documentation-dependency-v1.mjs','reconciliation-dependency-disposition-v1.mjs','dependency-disposition.mjs'])assert.equal(workflow.split(`scripts/verification/${name} /opt/`).length-1,3);
 for(const stage of ['run_stage lint','run_stage typecheck','run_stage full-unit','run_stage build','run_stage full-pg'])assert.ok(workflow.includes(stage));
 assert.equal(workflow.split('run_stage dependency-security node /opt/pac-pilot-guard/roadmap-documentation-dependency-v1.mjs').length-1,2);
 assert.equal(hash(read('docs/qa/pac-rm-00-ci-01/historical-pac-owner-ui.yml.txt')),'b17dca6bcd49940a04f710015d4ff1684461688befdbf91cbc7df707a2127f6d');
});

for(const kind of ['regular','symlink'])test(`native Git info attributes ${kind} rejected before whitespace evaluation`,()=>{
 const dir=mkdtempSync(join(tmpdir(),'pac-rm-attributes-'));
 try {
  execFileSync('git',['init','--quiet',dir]);
  const target=join(dir,'.git','info','attributes');
  if(kind==='regular')writeFileSync(target,'extra.md -whitespace\n');
  else symlinkSync('/nonexistent-pac-attribute-file',target);
  const code=`import {verifyWhitespace} from ${JSON.stringify(new URL('../scripts/verification/roadmap-documentation-source-v1.mjs',import.meta.url).href)};verifyWhitespace();`;
  const r=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:dir,encoding:'utf8'});
  assert.notEqual(r.status,0);assert.match(r.stderr,/Untrusted Git info attributes/);
 } finally {rmSync(dir,{recursive:true,force:true});}
});
