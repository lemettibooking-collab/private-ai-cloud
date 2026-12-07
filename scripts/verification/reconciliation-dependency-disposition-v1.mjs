// Versioned exact-source continuation of the preserved dependency review. CI-only.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, lstatSync, realpathSync, existsSync } from 'node:fs';
import { resolve, join, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { approved as parentApproved, validateContext as validateParentContext, verifyAuditDisposition, collectAudits } from './dependency-disposition.mjs';
export { verifyAuditDisposition, collectAudits };
export const approved=Object.freeze({reviewId:'PAC-CI-PG-RECONCILIATION-02-V1',sourceBase:'64be4605efabab651e3a3745d8a353be9520614c',scope:parentApproved.scope,expiresAt:parentApproved.expiresAt});
const parentDescriptorSha256='9ecef693acef0a3d8c45eed6896e736c1a0eb15cf54dc0087f567cc62dbcfde5';
export const patchSha256=Object.freeze({
  'lib/executors/openai-agents-reconciliation.ts':'9ed4db87142dc8374d0a8a87dff2907816aa429738226a4cb0236e86df7d20a2',
  'tests/executor-provider-reconciliation.test.mts':'c5cb41fa0cb1942041e87a5aed297118c378afab5ccf931b4c279ab22651e765',
  'tests/pg/executor-provider-reconciliation.test.mts':'e555ff476d7d3fd695cda32bc85c04d8462c0b5207435281a5428597c432e99e',
});
export const verificationPaths=Object.freeze(['.github/workflows/pac-owner-ui.yml','scripts/verification/reconciliation-source-integrity-v1.mjs',
  'scripts/verification/reconciliation-dependency-disposition-v1.mjs','tests/reconciliation-source-disposition.test.mts']);
const descriptorPath='docs/qa/pac-ci-pg-reconciliation-02/source-disposition-v1.json';
const manifestPath='docs/qa/pac-ci-pg-reconciliation-02/CANDIDATE-MANIFEST.sha256';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const keys=value=>Object.keys(value).sort();
const same=(a,b)=>assert.deepEqual(a,b);
function pathValid(p) { return typeof p==='string' && !/[\p{Cc}\\]/u.test(p) && p.split('/').every(v=>v && v!=='.' && v!=='..'); }
function validateAllocation(d) {
  same(keys(d.patchSha256),keys(patchSha256));
  for(const [path,digest] of Object.entries(patchSha256))assert.equal(d.patchSha256[path],digest);
  same(keys(d.verificationSha256),[...verificationPaths].sort());
  for(const digest of Object.values(d.verificationSha256))assert.ok(typeof digest==='string' && /^[a-f0-9]{64}$/.test(digest));
  assert.ok(Array.isArray(d.addedPaths) && new Set(d.addedPaths).size===d.addedPaths.length);
  for(const path of d.addedPaths) {
    assert.ok(pathValid(path));
    // These roots bound metadata only. Every addition must ALSO be individually
    // enumerated in the frozen, reviewed descriptor and the complete manifest.
    assert.ok(verificationPaths.slice(1).includes(path) || path.startsWith('docs/qa/pac-ci-pg-reconciliation-01/') || path.startsWith('docs/qa/pac-ci-pg-reconciliation-02/'));
  }
  for(const path of [descriptorPath,manifestPath,...verificationPaths.slice(1)])assert.ok(d.addedPaths.includes(path));
}
export function validateContext(d,context) {
  same(keys(d),['schemaVersion','reviewId','sourceBase','parentReviewId','parentDescriptorSha256','expiresAt','scope','allowedOs','generatedCodeQaAuthorized',
    'packageSha256','lockSha256','fullSha256','productionSha256','patchSha256','verificationSha256','addedPaths'].sort());
  assert.equal(d.schemaVersion,2);assert.equal(d.reviewId,approved.reviewId);assert.equal(d.sourceBase,approved.sourceBase);
  assert.equal(d.parentReviewId,parentApproved.reviewId);assert.equal(d.parentDescriptorSha256,parentDescriptorSha256);
  assert.equal(hash(context.parentDescriptorBytes),parentDescriptorSha256);
  const parent=JSON.parse(context.parentDescriptorBytes.toString('utf8'));
  for(const field of ['expiresAt','scope','allowedOs','generatedCodeQaAuthorized','packageSha256','lockSha256','fullSha256','productionSha256'])same(d[field],parent[field]);
  validateParentContext(parent,context);validateAllocation(d);
}
export function parseSourceDelta(raw) {
  const fields=raw.split('\0');assert.equal(fields.pop(),'');assert.equal(fields.length%2,0);
  const result=[];
  for(let n=0;n<fields.length;n+=2) {
    const m=/^:(\d{6}) (\d{6}) [a-f0-9]{40} [a-f0-9]{40} ([AM])$/.exec(fields[n]);assert.ok(m,'unsupported source change');
    const path=fields[n+1];assert.ok(pathValid(path));result.push({path,oldMode:m[1],newMode:m[2],status:m[3]});
  }
  return result;
}
export function verifySourceDelta(d,entries,read) {
  validateAllocation(d);const modified=[],added=[];const seen=new Set();
  for(const e of entries) {
    assert.ok(pathValid(e.path) && !seen.has(e.path));seen.add(e.path);
    assert.equal(e.newMode,'100644');
    if(e.status==='M') {
      assert.equal(e.oldMode,'100644');
      assert.ok(Object.hasOwn(patchSha256,e.path) || e.path===verificationPaths[0]);modified.push(e.path);
    } else {assert.equal(e.status,'A');assert.equal(e.oldMode,'000000');added.push(e.path);}
  }
  same(modified.sort(),[...keys(patchSha256),verificationPaths[0]].sort());same(added.sort(),[...d.addedPaths].sort());
  for(const [path,digest] of Object.entries({...patchSha256,...d.verificationSha256}))assert.equal(hash(read(path)),digest,`reviewed source changed: ${path}`);
}
function trustedFiles(root) {
  assert.ok(isAbsolute(root) && realpathSync(root) === root);
  const dir=lstatSync(root); assert.ok(dir.isDirectory() && !dir.isSymbolicLink() && dir.uid === 0 && (dir.mode & 0o022) === 0);
  const files={};
  for (const name of ['dependency-disposition.mjs','reconciliation-dependency-disposition-v1.mjs','parent-dependency-descriptor.json','dependency-descriptor.json','dependency-full.json','dependency-production.json','baseline-integration-integrity.mjs','CANDIDATE-MANIFEST.sha256']) {
    const p=join(root,name),s=lstatSync(p); assert.ok(s.isFile() && !s.isSymbolicLink() && s.nlink === 1 && s.uid === 0 && (s.mode & 0o022) === 0);
    files[name]=readFileSync(p);
  }
  return files;
}
function command(file,args) {
  const p=spawnSync(file,args,{encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024});
  assert.ok(!p.error && p.status === 0,'source verification failed'); return p.stdout;
}
function verifySource(root, descriptor) {
  command(process.execPath,[join(root,'baseline-integration-integrity.mjs'),'--trusted-manifest',join(root,'CANDIDATE-MANIFEST.sha256')]);
  command('git',['merge-base','--is-ancestor',approved.sourceBase,'HEAD']);
  const delta=parseSourceDelta(command('git',['diff','--raw','--no-abbrev','-z',approved.sourceBase,'HEAD']));
  verifySourceDelta(descriptor,delta,path=>readFileSync(path));
}
function main() {
  let evidenceDir,createdEvidence=false;
  try {
    const a=process.argv.slice(2); assert.equal(a.length,4); assert.equal(a[0],'--trusted-root'); assert.equal(a[2],'--evidence-dir');
    evidenceDir=resolve(a[3]); assert.ok(!existsSync(evidenceDir),'evidence already exists'); mkdirSync(evidenceDir,{mode:0o700}); createdEvidence=true;
    assert.equal(process.platform,'linux','Linux only');
    assert.ok(!existsSync('.npmrc') && !existsSync('.env.local'));
    for (const k of ['NODE_OPTIONS','DATABASE_URL','OPENAI_API_KEY','ANTHROPIC_API_KEY','AUTH_SECRET','NPM_TOKEN','NODE_AUTH_TOKEN']) assert.ok(!process.env[k],'unexpected privileged environment');
    if (process.env.CI) { assert.equal(process.env.GITHUB_EVENT_NAME,'push'); assert.equal(process.env.GITHUB_REF,'refs/heads/feature/development-agent-module'); }
    const root=resolve(a[1]),files=trustedFiles(root),d=JSON.parse(files['dependency-descriptor.json']);
    const context=()=>({platform:process.platform,scope:approved.scope,now:Date.now(),packageSha256:hash(readFileSync('package.json')),lockSha256:hash(readFileSync('package-lock.json')),fullBytes:files['dependency-full.json'],productionBytes:files['dependency-production.json'],parentDescriptorBytes:files['parent-dependency-descriptor.json']});
    validateContext(d,context()); verifySource(root,d);
    const results=collectAudits(args=>spawnSync('npm',args,{encoding:'utf8',timeout:300000,maxBuffer:8*1024*1024}),
      (name,stdout,stderr,status)=>{ for(const [suffix,bytes] of [['json',stdout],['stderr.log',stderr],['status.json',JSON.stringify(status)+'\n']]) writeFileSync(join(evidenceDir,`audit-${name}.${suffix}`),bytes,{flag:'wx',mode:0o600}); },
      (name,stdout,stderr,status)=>{console.log(`PAC_RAW_AUDIT_BEGIN=${name}`);process.stdout.write(stdout);process.stderr.write(stderr);console.log(`\nPAC_RAW_AUDIT_END=${name} ${JSON.stringify(status)}`);});
    for(const result of Object.values(results)) assert.ok(!result.error && result.signal === null && !result.persistenceFailed && !result.exposureFailed,'audit unavailable');
    const parentVerdict=verifyAuditDisposition(JSON.parse(results.full.stdout),JSON.parse(results.production.stdout),JSON.parse(files['dependency-full.json']),JSON.parse(files['dependency-production.json']),{full:results.full.exit,production:results.production.exit});
    const verdict=Object.freeze({...parentVerdict,sourceReviewId:approved.reviewId,sourceBase:approved.sourceBase});
    validateContext(d,context()); verifySource(root,d);
    writeFileSync(join(evidenceDir,'disposition-result.json'),JSON.stringify(verdict,null,2)+'\n',{flag:'wx',mode:0o600});
    console.log('PAC_DEPENDENCY_CONDITIONAL_PASS',JSON.stringify(verdict));
  } catch {
    if(createdEvidence) { try { writeFileSync(join(evidenceDir,'blocked.json'),JSON.stringify({disposition:'BLOCKED',reviewId:approved.reviewId})+'\n',{flag:'wx',mode:0o600}); } catch { /* Still fail closed; never overwrite existing evidence. */ } }
    console.error('PAC_DEPENDENCY_DISPOSITION_BLOCKED'); process.exitCode=1;
  }
}
if(process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
