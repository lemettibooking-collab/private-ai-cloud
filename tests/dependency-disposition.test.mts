import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const gate = await import(new URL('../scripts/verification/dependency-disposition.mjs', import.meta.url).href);
const read = (p: string) => readFileSync(new URL('../' + p, import.meta.url));
const fullBytes = read('docs/qa/pac-dependency-security-review-01/audit-full.json');
const productionBytes = read('docs/qa/pac-dependency-security-review-01/audit-production.json');
const full = JSON.parse(fullBytes.toString()), production = JSON.parse(productionBytes.toString());
const descriptor = JSON.parse(read('docs/qa/pac-baseline-integration-03/dependency-descriptor.json').toString());
const context = () => ({platform:'linux', scope:'owner_reviewed_source_only', now:Date.parse('2026-12-06T12:00:00Z'),
  packageSha256:createHash('sha256').update(read('package.json')).digest('hex'),lockSha256:createHash('sha256').update(read('package-lock.json')).digest('hex'),fullBytes,productionBytes});
test('exact reviewed signature is conditional, retaining all ten dev package records and PostCSS restriction', () => {
  gate.validateContext(descriptor,context()); const result=gate.verifyAuditDisposition(full,production,full,production);
  assert.equal(result.disposition,'CONDITIONAL_PASS');assert.equal(result.retainedDevPackageRecords,10);assert.equal(result.generatedCodeQaAuthorized,false);
});
for(const os of ['darwin','win32','unknown'])test(`reject actual unsupported context ${os}`,()=>assert.throws(()=>gate.validateContext(descriptor,{...context(),platform:os})));
for(const [name,change] of [
  ['exact expiry',{now:Date.parse('2026-12-13T23:59:59+03:00')}],['expired',{now:Date.parse('2026-12-14T00:00:00+03:00')}],
  ['unknown clock',{now:NaN}],['untrusted source',{scope:'generated_code'}],['changed lock',{lockSha256:'0'.repeat(64)}],['changed package',{packageSha256:'0'.repeat(64)}],
  ['tampered expected audit',{fullBytes:Buffer.from('{}')}],
] as const)test(`context rejects ${name}`,()=>assert.throws(()=>gate.validateContext(descriptor,{...context(),...change})));
for(const [name,change] of [
  ['extended expiry',{expiresAt:'2027-01-01T00:00:00Z'}],['widened OS',{allowedOs:['linux','win32']}],['QA authority',{generatedCodeQaAuthorized:true}],
  ['unknown descriptor field',{extra:true}],['changed source baseline',{sourceBase:'0'.repeat(40)}],
] as const)test(`descriptor rejects ${name}`,()=>assert.throws(()=>gate.validateContext({...descriptor,...change},context())));
for(const mutation of ['advisory','range','severity','effects','removed','production','error','shape','counts'])test(`reject changed or unavailable audit: ${mutation}`,()=>{
  const a=structuredClone(full),p=structuredClone(production);
  if(mutation==='advisory')a.vulnerabilities['cross-spawn'].via.push({source:999999,name:'cross-spawn',url:'https://example.invalid/new',severity:'high'});
  if(mutation==='range')a.vulnerabilities['cross-spawn'].range='changed';
  if(mutation==='severity')a.vulnerabilities.postcss.severity='critical';
  if(mutation==='effects')a.vulnerabilities['@typescript-eslint/type-utils'].effects=['changed'];
  if(mutation==='removed')delete a.vulnerabilities.postcss;
  if(mutation==='production'){p.vulnerabilities=a.vulnerabilities;p.metadata.vulnerabilities=a.metadata.vulnerabilities;}
  if(mutation==='error')a.error={code:'AUDIT_UNAVAILABLE'};
  if(mutation==='shape')a.vulnerabilities=[];
  if(mutation==='counts')a.metadata.vulnerabilities.total++;
  assert.throws(()=>gate.verifyAuditDisposition(a,p,full,production));
});
test('raw full/prod bytes and actual status are preserved before invalid reports are evaluated',()=>{
  const persisted: unknown[]=[],exposed: unknown[]=[];let calls=0;
  const results=gate.collectAudits(()=>++calls===1?{status:1,stdout:'{truncated',stderr:'public audit failure'}:{status:0,stdout:productionBytes.toString(),stderr:''},
    (...args:unknown[])=>persisted.push(args),(...args:unknown[])=>exposed.push(args));
  assert.equal(calls,2);assert.equal(persisted.length,2);assert.deepEqual(persisted,exposed);
  assert.equal(results.full.stdout,'{truncated');assert.equal(results.full.exit,1);assert.equal(results.production.exit,0);
});
test('timeout or transport throw still captures both audits, never changing an error into a clean report',()=>{
  const records:unknown[]=[];let calls=0;const r=gate.collectAudits(()=>{calls++;throw Error('synthetic unavailable');},(...x:unknown[])=>records.push(x),()=>{});
  assert.equal(calls,2);assert.equal(records.length,2);assert.equal(r.full.error,'AUDIT_UNAVAILABLE');assert.equal(r.production.error,'AUDIT_UNAVAILABLE');
});
test('unexpected audit exit code is denied',()=>assert.throws(()=>gate.verifyAuditDisposition(full,production,full,production,{full:2,production:0})));

test('evidence persistence failure still exposes and collects both reports; gate retains failure',()=>{
  const exposed:unknown[]=[];let calls=0;const r=gate.collectAudits(()=>({status:++calls===1?1:0,stdout:'raw report',stderr:''}),()=>{throw Error('synthetic disk failure');},(...x:unknown[])=>exposed.push(x));
  assert.equal(calls,2);assert.equal(exposed.length,2);assert.equal(r.full.persistenceFailed,true);assert.equal(r.production.persistenceFailed,true);
});

test('exact second correlated effects tuple preserves the same reviewed advisory set',()=>{
  const a=structuredClone(full);a.vulnerabilities['@typescript-eslint/utils'].effects=['typescript-eslint'];a.vulnerabilities['@typescript-eslint/type-utils'].effects=['@typescript-eslint/eslint-plugin'];
  assert.equal(gate.verifyAuditDisposition(a,production,full,production).disposition,'CONDITIONAL_PASS');
});
for(const tuple of [true,false])test(`mixed, never-reviewed effects tuple denied: ${tuple}`,()=>{
  const a=structuredClone(full);
  if(tuple)a.vulnerabilities['@typescript-eslint/utils'].effects=['typescript-eslint'];
  else a.vulnerabilities['@typescript-eslint/type-utils'].effects=['@typescript-eslint/eslint-plugin'];
  assert.throws(()=>gate.verifyAuditDisposition(a,production,full,production));
});
