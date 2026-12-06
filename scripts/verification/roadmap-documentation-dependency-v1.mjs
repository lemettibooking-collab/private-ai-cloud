// Versioned exact-source continuation of the preserved dependency review. CI-only.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, lstatSync, realpathSync, existsSync } from 'node:fs';
import { resolve, join, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { approved as parentApproved, validateContext as validateParentContext, verifyAuditDisposition, collectAudits } from './reconciliation-dependency-disposition-v1.mjs';
export { verifyAuditDisposition, collectAudits };
export const approved=Object.freeze({reviewId:'PAC-RM-00-CI-01-V1',sourceBase:'cfae4b60c15128fbf654362220eb993f7d0be4fa',documentationCommit:'bcb75cf28e95a73a0b21343cbfcb5531dfc40bab',documentationTree:'038632ae7d5df03f36a6fa7ebf045b333a1cf258',scope:parentApproved.scope,expiresAt:parentApproved.expiresAt});
const reconciliationDescriptorSha256='2c32ccfab04806ffd87e7452f69b36812349973f44c3dbb1eca37c8b5abd8012';
export const documentationSha256=Object.freeze({
  "docs/README.md": "d86afc4606cb295da9455d2b201ca4444b6ad82c647b0048d55981603b286af4",
  "docs/ROADMAP.md": "081184151ae11ac27cf51d0e894a5beb243c618e53ae07ba9c6cbe01a285d93e",
  "docs/architecture/pac-rm-00-epic-roadmap-adr-v2-candidate.md": "83c4aad6062c76a6f5854897c61ff7a8327eb3481191ed90cbb0e1c859a22011",
  "docs/qa/pac-rm-00-accept-01/AUDIT-SIGNATURE-CHECK.json": "bd8aea4de2d98394b0d6d0ab8591f31244391a3d8410a437e78736aa886d5e30",
  "docs/qa/pac-rm-00-accept-01/BASELINE-GITHUB-CI.json": "eda86d026997d0c17d6b089617ab4fcaa0c57b64c62f583c8530ffde1b7495eb",
  "docs/qa/pac-rm-00-accept-01/CANDIDATE-MANIFEST-v1.sha256": "233a710c27af01d0709bd46c10a83e635b2ca567838c8fc1ba8a8e241c126aea",
  "docs/qa/pac-rm-00-accept-01/CHANGED-FILES-v1.json": "5a6b850678e0b17d8b7e83559c5120f8cd0a425fa55387caeb15538b2d5c2dbc",
  "docs/qa/pac-rm-00-accept-01/CHECKS-v1.json": "c3f9e8f6ba19ed279a21d5e91c04d4a22398978c88a94b6ac55f7098a85a3089",
  "docs/qa/pac-rm-00-accept-01/OWNER-APPROVAL-v1.md": "d0e004ab2c58f3e9421ed1cd252a03a58090f4a8357be088634fdefe3c6f4897",
  "docs/qa/pac-rm-00-accept-01/PRESERVED-INPUTS.json": "b06f8284e7891ebb08a2bfcc701d2a5d496ce5d1bd0001c66f16696d86d3b5b6",
  "docs/qa/pac-rm-00-accept-01/REPORT-v1.md": "d7ad6a683216fae53f0ae4573c067ff374b3982b248a725dd92df8eefeec14e5",
  "docs/qa/pac-rm-00-accept-01/SOURCE-INTEGRITY-v1.json": "8c40c4b56d801087d4d03815cf7ff26bbb941db4fd29b790865ac06a429b9391",
  "docs/qa/pac-rm-00-accept-01/evidence/AUDIT-STATUS.json": "03b263f697175d21adc5dc4437e5e38c977076573a97011a2b01ec9f54b009f6",
  "docs/qa/pac-rm-00-accept-01/evidence/audit-full-retry.json.gz": "b55e157953849224e28ec67ff65067c1b145e15a4b7f8019cb34e83d16d23abc",
  "docs/qa/pac-rm-00-accept-01/evidence/audit-full-retry.stderr.log.gz": "f1b651238a58fe290baec6c5e32f3bdb1943dd2bd582f02569231f7a757c7837",
  "docs/qa/pac-rm-00-accept-01/evidence/audit-full.json.gz": "c6fb61ba870db7616a75661e1ab3a5a384cb37bd1aaaeb4a83b74f2785482608",
  "docs/qa/pac-rm-00-accept-01/evidence/audit-full.stderr.log.gz": "56f5a6234145f4d275964ca5f491750040b3c439a00e6b3f3e32c922647eac3d",
  "docs/qa/pac-rm-00-accept-01/evidence/audit-production-retry.json.gz": "9b6b24aad83351a4846162715594d3afa3dac645c76e3c254104d23d5d80eea4",
  "docs/qa/pac-rm-00-accept-01/evidence/audit-production-retry.stderr.log.gz": "f1b651238a58fe290baec6c5e32f3bdb1943dd2bd582f02569231f7a757c7837",
  "docs/qa/pac-rm-00-accept-01/evidence/audit-production.json.gz": "c6fb61ba870db7616a75661e1ab3a5a384cb37bd1aaaeb4a83b74f2785482608",
  "docs/qa/pac-rm-00-accept-01/evidence/audit-production.stderr.log.gz": "56f5a6234145f4d275964ca5f491750040b3c439a00e6b3f3e32c922647eac3d",
  "docs/qa/pac-rm-00-accept-01/evidence/build-host.log.gz": "6c225ad812e99106e6600b986de03ed26cdee6bd2abcb707289f81d0574c0bba",
  "docs/qa/pac-rm-00-accept-01/evidence/build-permission-retry.log.gz": "7ca776a8fe9df5a5112f4a9a5055b5bf2a61af2da18d0f1c57a57812d7ffb0a4",
  "docs/qa/pac-rm-00-accept-01/evidence/build-supported.log.gz": "4bfecbafb71bb70453e7f34f709cd5a11160e8ef49ed5a4e67d9c46f3dc0dcda",
  "docs/qa/pac-rm-00-accept-01/evidence/lint.log.gz": "45016a336cf9e3f1adbf6c85464337b3c94469850b69fb071662c03ebd66d4c9",
  "docs/qa/pac-rm-00-accept-01/evidence/local-port-tests-retry.log.gz": "66cf783c8aba72d0e257eddd996e882066ba2619faa318d09e0777a0d8f0122e",
  "docs/qa/pac-rm-00-accept-01/evidence/typecheck.log.gz": "faddccf51341126e74f35a2da39b1c28b4ee1d9df4b40a38ee12cb008bc04576",
  "docs/qa/pac-rm-00-accept-01/evidence/unit-host.log.gz": "7adc15a502d929be621fa5cf7c94c30f5db630d6b24774dcf303498d663f9a8e",
  "docs/qa/pac-rm-00-accept-01/evidence/unit-supported.log.gz": "a4077e5dfcf454cb454645b6a359b7fd23ea1bb859205a008ea6b014b13b4ae6",
  "docs/qa/pac-rm-00-accept-01/independent/DOCUMENTATION-SECURITY-REVIEW-v1.md": "9bb8d43af01b05fbfd12ebecfdea08275ed045a08172e11d811dc2aba950fd44",
  "docs/qa/pac-rm-00-accept-01/independent/SOURCE-GATE-PROBES.json": "cc6ece104093f41dcadf4f704aa08f48ebba3ffcfc7d6fa220da69df8835c467",
  "docs/qa/pac-rm-00-accept-01/independent/SOURCE-REVIEW.json": "6b54f71fc7be363c8ad750e83a8fdf733768ca6d9e7d54f227517dd183e85f1c",
  "docs/qa/pac-rm-00-gate-01/EVIDENCE-v1.json": "0f15798748f4623b3f7f3981fdabdcc2f98d844cb8874d123edab4580ed3a860",
  "docs/qa/pac-rm-00-gate-01/INDEPENDENT-FOLLOWUP-v2.md": "3244c114abf92ae96150a0fcb2c167608212559295ff5dee5c6338c81de43f9c",
  "docs/qa/pac-rm-00-gate-01/MIGRATION-0030-SPEC-v2.md": "570f0ca79bff3f4279da73c14ff89787498105c731bda19049b4f33f9a8d69a5",
  "docs/qa/pac-rm-00-gate-01/PROPOSAL-v1.md": "cf7860b20b0c217d2aa57f1d650ec41f7507f5d5ed20160e13f8cd27b5d741fe",
  "docs/qa/pac-rm-00-gate-01/REVIEW-v1.md": "5167ad2fafbc1833ff85b6b6b6c39bb8d2eb868c26acb248953e4136efa2f959"
});
export const verificationPaths=Object.freeze(['.github/workflows/pac-owner-ui.yml','scripts/verification/roadmap-documentation-source-v1.mjs','scripts/verification/roadmap-documentation-dependency-v1.mjs','tests/reconciliation-source-disposition.test.mts','tests/roadmap-documentation-source.test.mts']);
const modifiedPaths=Object.freeze(['docs/README.md','docs/ROADMAP.md',verificationPaths[0],verificationPaths[3]]);
const descriptorPath='docs/qa/pac-rm-00-ci-01/source-disposition-v1.json';
const manifestPath='docs/qa/pac-rm-00-ci-01/CANDIDATE-MANIFEST.sha256';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const keys=value=>Object.keys(value).sort();
function pathValid(p) { return typeof p==='string' && !/[\p{Cc}\\]/u.test(p) && p.split('/').every(v=>v && v!=='.' && v!=='..'); }
function validateAllocation(d) {
  assert.deepEqual(d.documentationSha256,documentationSha256);
  assert.deepEqual(keys(d.verificationSha256),[...verificationPaths].sort());
  for(const digest of Object.values(d.verificationSha256))assert.match(digest,/^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(d.addedPaths) && new Set(d.addedPaths).size===d.addedPaths.length);
  const docsAdded=Object.keys(documentationSha256).filter(p=>!['docs/README.md','docs/ROADMAP.md'].includes(p));
  for(const p of d.addedPaths) {
    assert.ok(pathValid(p));
    assert.ok(docsAdded.includes(p) || verificationPaths.slice(1).includes(p) && p!==verificationPaths[3] || p.startsWith('docs/qa/pac-rm-00-ci-01/'));
  }
  for(const p of [...docsAdded,descriptorPath,manifestPath,...verificationPaths.slice(1).filter(p=>p!==verificationPaths[3])])assert.ok(d.addedPaths.includes(p));
}
export function validateContext(d,context) {
  assert.deepEqual(keys(d),['schemaVersion','reviewId','sourceBase','documentationCommit','documentationTree','parentReviewId','reconciliationDescriptorSha256','expiresAt','scope','allowedOs','generatedCodeQaAuthorized','packageSha256','lockSha256','fullSha256','productionSha256','documentationSha256','verificationSha256','addedPaths'].sort());
  assert.equal(d.schemaVersion,3);
  for(const k of keys(approved))assert.equal(d[k],approved[k]);
  assert.equal(d.parentReviewId,parentApproved.reviewId);
  assert.equal(d.reconciliationDescriptorSha256,reconciliationDescriptorSha256);
  assert.equal(hash(context.reconciliationDescriptorBytes),reconciliationDescriptorSha256);
  const parent=JSON.parse(context.reconciliationDescriptorBytes.toString('utf8'));
  for(const field of ['expiresAt','scope','allowedOs','generatedCodeQaAuthorized','packageSha256','lockSha256','fullSha256','productionSha256'])assert.deepEqual(d[field],parent[field]);
  validateParentContext(parent,context);validateAllocation(d);
}
import { parseSourceDelta } from './reconciliation-dependency-disposition-v1.mjs';
export { parseSourceDelta };
export function verifySourceDelta(d,entries,read) {
  validateAllocation(d);const modified=[],added=[];const seen=new Set();
  for(const e of entries) {
    assert.ok(pathValid(e.path) && !seen.has(e.path));seen.add(e.path);assert.equal(e.newMode,'100644');
    if(e.status==='M'){assert.equal(e.oldMode,'100644');assert.ok(modifiedPaths.includes(e.path));modified.push(e.path);}
    else{assert.equal(e.status,'A');assert.equal(e.oldMode,'000000');added.push(e.path);}
  }
  assert.deepEqual(modified.sort(),[...modifiedPaths].sort());assert.deepEqual(added.sort(),[...d.addedPaths].sort());
  for(const [p,h] of Object.entries({...documentationSha256,'docs/qa/pac-rm-00-ci-01/historical-pac-owner-ui.yml.txt':'b17dca6bcd49940a04f710015d4ff1684461688befdbf91cbc7df707a2127f6d','docs/qa/pac-rm-00-ci-01/historical-reconciliation-source-disposition.test.mts.txt':'fbeb40dd0c7dd7fa4a0c917b6375914626243dd173b245b2e37188f41f091e8f',...d.verificationSha256}))assert.equal(hash(read(p)),h,`reviewed source changed: ${p}`);
}
function trustedFiles(root) {
  assert.ok(isAbsolute(root) && realpathSync(root) === root);
  const dir=lstatSync(root); assert.ok(dir.isDirectory() && !dir.isSymbolicLink() && dir.uid === 0 && (dir.mode & 0o022) === 0);
  const files={};
  for (const name of ['dependency-disposition.mjs','reconciliation-dependency-disposition-v1.mjs','roadmap-documentation-dependency-v1.mjs','reconciliation-descriptor.json','parent-dependency-descriptor.json','dependency-descriptor.json','dependency-full.json','dependency-production.json','baseline-integration-integrity.mjs','CANDIDATE-MANIFEST.sha256']) {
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
  assert.equal(command('git',['rev-parse',approved.documentationCommit+'^{tree}']).trim(),approved.documentationTree);
  command('git',['merge-base','--is-ancestor',approved.documentationCommit,'HEAD']);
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
    const context=()=>({platform:process.platform,scope:approved.scope,now:Date.now(),packageSha256:hash(readFileSync('package.json')),lockSha256:hash(readFileSync('package-lock.json')),fullBytes:files['dependency-full.json'],productionBytes:files['dependency-production.json'],parentDescriptorBytes:files['parent-dependency-descriptor.json'],reconciliationDescriptorBytes:files['reconciliation-descriptor.json']});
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
