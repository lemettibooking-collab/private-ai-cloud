// Versioned exact-source continuation of the preserved dependency review. CI-only.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, lstatSync, realpathSync, existsSync } from 'node:fs';
import { resolve, join, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { approved as parentApproved, validateContext as validateParentContext, verifyAuditDisposition, collectAudits } from './roadmap-documentation-dependency-v1.mjs';
export { verifyAuditDisposition, collectAudits };
export const approved=Object.freeze({reviewId:'PAC-RM-01-ACCEPT-01-V1',sourceBase:'97014df160bd9d387408c8e11f68bcce9328e08e',scope:parentApproved.scope,expiresAt:parentApproved.expiresAt});
const documentationDescriptorSha256='eab98c695f86843dbfc22e69d3e2b82c536165df64418ca81f63eba00c564ca0';
export const implementationSha256=Object.freeze({
  "db/migrations/0030_roadmap_epics.sql": "7ef1f304b50ffbf4a7205c54da21a2c773b1bf1ddffc8edf77d14ea2e611f6a9",
  "docs/qa/pac-rm-01/CHANGED-IMPLEMENTATION-v1.json": "e1108657ec38d9f9f8c2516313c17598642f0ac0abbc436af7e7219d5139c6c1",
  "docs/qa/pac-rm-01/CHECKS-v1.json": "1afa0f6189329f15fbcaa18a0f7803172f9b8849e822de6796513cbf9e633e49",
  "docs/qa/pac-rm-01/REPORT-v1.md": "5be6f68d3efea778f6a5bc75aa1ef59724ee39abedbb818b0d8378da704e8d52",
  "docs/qa/pac-rm-01/SOURCE-INTEGRITY-v1.json": "04092327020b4fa476b2a436167137314b0744f2e534154bbf30a755c09b28a6",
  "docs/qa/pac-rm-01/evidence/CLUSTER-CLEANUP.json": "62403aac6d1e3b83cc20de2355f2b73c0302e93b27667695c004004bf7278484",
  "docs/qa/pac-rm-01/evidence/build-frozen-final.log.gz": "e87b04220b7377ce74333244159b57e474c367bb6973712b0690276bda01cc00",
  "docs/qa/pac-rm-01/evidence/build.log.gz": "5bfb0100aa5dd3571bd21412856c674def14d3875e3c954041ce15bca08edcd4",
  "docs/qa/pac-rm-01/evidence/corrections-green.log.gz": "6f2dc81ca86b3a2d088ed7961727508addc74cb8e4c0f61b88d46b4a44eb9157",
  "docs/qa/pac-rm-01/evidence/domain.log.gz": "d236e21e272219739bd5a5d9f74bc197731a6b7d2069d9354652ab6a3ac2738b",
  "docs/qa/pac-rm-01/evidence/lint-frozen-final.log.gz": "45016a336cf9e3f1adbf6c85464337b3c94469850b69fb071662c03ebd66d4c9",
  "docs/qa/pac-rm-01/evidence/pg-expanded.log.gz": "89550c98e415a42eace9829549cfde1a01fbd49bec6c0ffd3e0fc9036e638ef9",
  "docs/qa/pac-rm-01/evidence/pg-final-epic-green.log.gz": "0ef4ab08a08853464ce3e99fce0665d780087c9c33391d27ea0754497a114fe2",
  "docs/qa/pac-rm-01/evidence/pg-final-epic.log.gz": "8deeb81f79963f006a7e3844f233c4d1618caba2fd7897b1b72483625009913b",
  "docs/qa/pac-rm-01/evidence/pg-final-full.log.gz": "1abc98f18b9dcffbf87cbe58d11290968186eb4433e936d54a6dbcef1b771daa",
  "docs/qa/pac-rm-01/evidence/pg-freeze-epic.log.gz": "84c22c16bae4551a12f8289647dad8fd0b31ec1fbf22a44b4affcdf83704e8a2",
  "docs/qa/pac-rm-01/evidence/pg-frozen-final.log.gz": "4b17b163c7d3debdfb4c099864c0878525d1fb3e8947f0ce07f309c7d0c7b263",
  "docs/qa/pac-rm-01/evidence/pg-full.log.gz": "724d88b4436a9bd5d892223a91ca55350a7bf6ea5b3d60c77cfc7f1e8eed385a",
  "docs/qa/pac-rm-01/evidence/pg-green.log.gz": "8c2a89844c8f6effe671bcccbd991e17bb8e654bc21bc217f3727768f2ff1624",
  "docs/qa/pac-rm-01/evidence/pg-init.log.gz": "558a7014c371345e2909163838ee36380e9d98984417ba3c69095fe3b3f79c45",
  "docs/qa/pac-rm-01/evidence/pg-initial.log.gz": "581dc003208cb3739afa3d2a2d6bf804134a5b6471b4aa499434043f381a7667",
  "docs/qa/pac-rm-01/evidence/pg-release-candidate.log.gz": "1294780e5c55939679aa4c81ff514d1733b635163bb6c1ba68353b267d5ca32d",
  "docs/qa/pac-rm-01/evidence/pg-start.log.gz": "832ddd3f081a377ef33282d1a5873958de655de6e168f2d235890df2ae8f4b9a",
  "docs/qa/pac-rm-01/evidence/pg-stop.log.gz": "6e4a66decd63b73b127911f41584fa554bbc70d3060c4bc91f65565b8598fef4",
  "docs/qa/pac-rm-01/evidence/planning-red-confirmed.log.gz": "8f6f4344a74d54d9d439ba68cba7307836d97a7707d381aa3f29fe8308e921db",
  "docs/qa/pac-rm-01/evidence/planning-red.log.gz": "59c611b10d412a9aa4fd77d2ad27c55ff94bb0d8ee5e2bf2cde6049c49ee1395",
  "docs/qa/pac-rm-01/evidence/published-source-boundary.log.gz": "a3bfbbfeb6f3762a17a93efa66ce1b2d067cec84de707ea78cd369b2f938192f",
  "docs/qa/pac-rm-01/evidence/task-identity-red.log.gz": "9443e7a8bacafd64ef9991dbcef6b5e7fdbece95093c0fe383fb0efa3f7b4662",
  "docs/qa/pac-rm-01/evidence/terminal-noop-red.log.gz": "4fdd6fce8102c02a250ba414c07caac958cf92d209b12e00c24ad19d87ef3903",
  "docs/qa/pac-rm-01/evidence/typecheck-frozen-final.log.gz": "faddccf51341126e74f35a2da39b1c28b4ee1d9df4b40a38ee12cb008bc04576",
  "docs/qa/pac-rm-01/evidence/typecheck-initial.log.gz": "69f19fb7f2b6235f9bf6d4c22dee6d1eedf962198adc21e9be2976a16c26cd80",
  "docs/qa/pac-rm-01/evidence/unit-final.log.gz": "949aedd06b89fd47732864019daaf034a9f3e8828ee0bd6bd0e8d71808cd61bc",
  "docs/qa/pac-rm-01/evidence/unit-freeze-focused.log.gz": "da19d3209f56c8bae45a77d952a57f2021142dae612d1d030dfef1311235bad5",
  "docs/qa/pac-rm-01/evidence/unit-freeze-full.log.gz": "9e1a96189c3a161f4a344006407b603ab656d294f79b81219216088d639c767c",
  "docs/qa/pac-rm-01/evidence/unit-frozen-final.log.gz": "02cf186200bf8532b121ebf4f5ccc4947329f9a65ced4f6578595382eec8b56c",
  "docs/qa/pac-rm-01/evidence/unit-full.log.gz": "a6456f6d791c504d4a3d6fd609b960f34213f3e867e4bd0c56a9de4f9499f1b0",
  "docs/qa/pac-rm-01/evidence/workspace-digest-red.log.gz": "e02822482ba42cf3c9dd9b837bf1b92f92c22c8eac0b71333904fdc18ee975ff",
  "docs/qa/pac-rm-01/independent/INITIAL-PROBES.json": "b85cec2086fcb7e2e7c8c3ee38d27637d57c5d1a698150adb5bdf6d6936e8c00",
  "docs/qa/pac-rm-01/independent/INTENT-PROBES.json": "68267a6df41709e4d2015e63468340a318f19575c2cadc8495b7ace630bf0e7d",
  "docs/qa/pac-rm-01/independent/ORDINARY-REVIEW-v1.json": "ea2b55e46dd95c66e4e22b8c4ac826a14bd8fc2de6bb9d16b7f925032c1a651c",
  "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v2.json": "e378030fb38b17c255850dd4b200dbb10a9165fec9d32ccc1c721af984a95450",
  "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v2.md": "72da29d0657c95edbba858d361332434681f73e5355d7a3460443dd45959b9bd",
  "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v3.json": "379ffe3b6880dde8348f0f82ce5a550bd97dc5df3dc4c0027f772e495cf79c0b",
  "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v3.md": "9c00826034cb55e04901f76e63abafe1f926802f483185855b1bc9aa82e16bcf",
  "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v4.json": "faeb39115eb65f07d080ee1e9ea187ba49d86972e21a370982c59103909a0e1e",
  "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v4.md": "9559c0e6d762a6c83c42356eae8087106e9ba7162c3ca591cbb997791d09e220",
  "lib/db/roadmap-store.ts": "adbaf77935fa0e542bcff4a4e4992380c1dab6cc4caeb511d094801cc2ee5b7c",
  "lib/roadmap/epic-contract.ts": "b5bcb7d6a22c8e3bbe642c6082a8fd8d937eeef3aa2b4c6f182495d210726b71",
  "lib/roadmap/epic-owner-commands.ts": "297099d5ba62e9305a0cbbf1eb5e423613fb4e0d088dd8cfaa42d145114fce3d",
  "tests/deployment-foundation.test.mts": "16425f5089ddd12ab7dccf0f3756cbbaabc64ba855fa57ccb5599bcea47ac686",
  "tests/deployment-migrations.test.mts": "ff8a4e8e327a8c5c2db28d9ef72b5a5206c5e0ab8971b4ee12fc95d93b924334",
  "tests/epic-contract.test.mts": "79686e2e03f2f31cc8783caac6ec0006cfd74295fee5340dc6bf99d94adab377",
  "tests/owner-task-create.test.mts": "a2963df7402ea7767b5cd5f877a0567be5269687a062ecb9c4303a48864913c6",
  "tests/pg/deployment-migrations.test.mts": "0ce0efb04e182767a527da8eb1b3ac4047fce801a08b66d69994aa2544be9d5a",
  "tests/pg/epic-foundation.test.mts": "6735651c93d3cc21f355035c34e757a298b8de31a1b1d6d406932b263dd27859",
  "tests/pg/executor-provider-constraint.test.mts": "f83d3645d4bcbaa97cbb5d3ecaa0288d39fde8fa1c95602fdfed5853e1b50c6d",
  "tests/pg/executor-provider-identity.test.mts": "59659f9ade70f291cee0925323d5fa7c2187e82c7eb154f42b0c65706dcdbe0b"
});
export const verificationPaths=Object.freeze([".github/workflows/pac-owner-ui.yml", "scripts/verification/epic-foundation-source-v1.mjs", "scripts/verification/epic-foundation-dependency-v1.mjs", "tests/roadmap-documentation-source.test.mts", "tests/epic-foundation-source-allocation.test.mts"]);
const modifiedPaths=Object.freeze(["lib/db/roadmap-store.ts", "tests/deployment-foundation.test.mts", "tests/deployment-migrations.test.mts", "tests/owner-task-create.test.mts", "tests/pg/deployment-migrations.test.mts", "tests/pg/executor-provider-constraint.test.mts", "tests/pg/executor-provider-identity.test.mts", ".github/workflows/pac-owner-ui.yml", "tests/roadmap-documentation-source.test.mts"]);
const descriptorPath='docs/qa/pac-rm-01-accept-01/source-disposition-v1.json';
const manifestPath='docs/qa/pac-rm-01-accept-01/CANDIDATE-MANIFEST.sha256';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const keys=value=>Object.keys(value).sort();
function pathValid(p) { return typeof p==='string' && !/[\p{Cc}\\]/u.test(p) && p.split('/').every(v=>v && v!=='.' && v!=='..'); }
function validateAllocation(d) {
  assert.deepEqual(d.implementationSha256,implementationSha256);
  assert.deepEqual(keys(d.verificationSha256),[...verificationPaths].sort());
  for(const digest of Object.values(d.verificationSha256))assert.match(digest,/^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(d.addedPaths) && new Set(d.addedPaths).size===d.addedPaths.length);
  const implementationAdded=["db/migrations/0030_roadmap_epics.sql", "docs/qa/pac-rm-01/CHANGED-IMPLEMENTATION-v1.json", "docs/qa/pac-rm-01/CHECKS-v1.json", "docs/qa/pac-rm-01/REPORT-v1.md", "docs/qa/pac-rm-01/SOURCE-INTEGRITY-v1.json", "docs/qa/pac-rm-01/evidence/CLUSTER-CLEANUP.json", "docs/qa/pac-rm-01/evidence/build-frozen-final.log.gz", "docs/qa/pac-rm-01/evidence/build.log.gz", "docs/qa/pac-rm-01/evidence/corrections-green.log.gz", "docs/qa/pac-rm-01/evidence/domain.log.gz", "docs/qa/pac-rm-01/evidence/lint-frozen-final.log.gz", "docs/qa/pac-rm-01/evidence/pg-expanded.log.gz", "docs/qa/pac-rm-01/evidence/pg-final-epic-green.log.gz", "docs/qa/pac-rm-01/evidence/pg-final-epic.log.gz", "docs/qa/pac-rm-01/evidence/pg-final-full.log.gz", "docs/qa/pac-rm-01/evidence/pg-freeze-epic.log.gz", "docs/qa/pac-rm-01/evidence/pg-frozen-final.log.gz", "docs/qa/pac-rm-01/evidence/pg-full.log.gz", "docs/qa/pac-rm-01/evidence/pg-green.log.gz", "docs/qa/pac-rm-01/evidence/pg-init.log.gz", "docs/qa/pac-rm-01/evidence/pg-initial.log.gz", "docs/qa/pac-rm-01/evidence/pg-release-candidate.log.gz", "docs/qa/pac-rm-01/evidence/pg-start.log.gz", "docs/qa/pac-rm-01/evidence/pg-stop.log.gz", "docs/qa/pac-rm-01/evidence/planning-red-confirmed.log.gz", "docs/qa/pac-rm-01/evidence/planning-red.log.gz", "docs/qa/pac-rm-01/evidence/published-source-boundary.log.gz", "docs/qa/pac-rm-01/evidence/task-identity-red.log.gz", "docs/qa/pac-rm-01/evidence/terminal-noop-red.log.gz", "docs/qa/pac-rm-01/evidence/typecheck-frozen-final.log.gz", "docs/qa/pac-rm-01/evidence/typecheck-initial.log.gz", "docs/qa/pac-rm-01/evidence/unit-final.log.gz", "docs/qa/pac-rm-01/evidence/unit-freeze-focused.log.gz", "docs/qa/pac-rm-01/evidence/unit-freeze-full.log.gz", "docs/qa/pac-rm-01/evidence/unit-frozen-final.log.gz", "docs/qa/pac-rm-01/evidence/unit-full.log.gz", "docs/qa/pac-rm-01/evidence/workspace-digest-red.log.gz", "docs/qa/pac-rm-01/independent/INITIAL-PROBES.json", "docs/qa/pac-rm-01/independent/INTENT-PROBES.json", "docs/qa/pac-rm-01/independent/ORDINARY-REVIEW-v1.json", "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v2.json", "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v2.md", "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v3.json", "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v3.md", "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v4.json", "docs/qa/pac-rm-01/independent/STATIC-ARCHITECTURE-SECURITY-REVIEW-v4.md", "lib/roadmap/epic-contract.ts", "lib/roadmap/epic-owner-commands.ts", "tests/epic-contract.test.mts", "tests/pg/epic-foundation.test.mts"];
  for(const p of d.addedPaths) {
    assert.ok(pathValid(p));
    assert.ok(implementationAdded.includes(p) || verificationPaths.slice(1).includes(p) && p!==verificationPaths[3] || p.startsWith('docs/qa/pac-rm-01-accept-01/'));
  }
  for(const p of [...implementationAdded,descriptorPath,manifestPath,...verificationPaths.slice(1).filter(p=>p!==verificationPaths[3])])assert.ok(d.addedPaths.includes(p));
}
export function validateContext(d,context) {
  assert.deepEqual(keys(d),['schemaVersion','reviewId','sourceBase','parentReviewId','documentationDescriptorSha256','expiresAt','scope','allowedOs','generatedCodeQaAuthorized','packageSha256','lockSha256','fullSha256','productionSha256','implementationSha256','verificationSha256','addedPaths'].sort());
  assert.equal(d.schemaVersion,4);
  for(const k of keys(approved))assert.equal(d[k],approved[k]);
  assert.equal(d.parentReviewId,parentApproved.reviewId);
  assert.equal(d.documentationDescriptorSha256,documentationDescriptorSha256);
  assert.equal(hash(context.documentationDescriptorBytes),documentationDescriptorSha256);
  const parent=JSON.parse(context.documentationDescriptorBytes.toString('utf8'));
  for(const field of ['expiresAt','scope','allowedOs','generatedCodeQaAuthorized','packageSha256','lockSha256','fullSha256','productionSha256'])assert.deepEqual(d[field],parent[field]);
  validateParentContext(parent,context);validateAllocation(d);
}
import { parseSourceDelta } from './roadmap-documentation-dependency-v1.mjs';
export { parseSourceDelta };
export function verifySourceDelta(d,entries,read) {
  validateAllocation(d);const modified=[],added=[];const seen=new Set();
  for(const e of entries) {
    assert.ok(pathValid(e.path) && !seen.has(e.path));seen.add(e.path);assert.equal(e.newMode,'100644');
    if(e.status==='M'){assert.equal(e.oldMode,'100644');assert.ok(modifiedPaths.includes(e.path));modified.push(e.path);}
    else{assert.equal(e.status,'A');assert.equal(e.oldMode,'000000');added.push(e.path);}
  }
  assert.deepEqual(modified.sort(),[...modifiedPaths].sort());assert.deepEqual(added.sort(),[...d.addedPaths].sort());
  for(const [p,h] of Object.entries({...implementationSha256,...{"docs/qa/pac-rm-01-accept-01/historical-pac-owner-ui.yml.txt": "f72138b8dc009e69ced10335102f5f93150c0e9c6e221e168516c1f9409607c3", "docs/qa/pac-rm-01-accept-01/historical-roadmap-documentation-source.test.mts.txt": "b64a09108fdb13cf601092a2b920e90bcc1052c3733d4c00a0d191293aa27698"},...d.verificationSha256}))assert.equal(hash(read(p)),h,`reviewed source changed: ${p}`);
}
function trustedFiles(root) {
  assert.ok(isAbsolute(root) && realpathSync(root) === root);
  const dir=lstatSync(root); assert.ok(dir.isDirectory() && !dir.isSymbolicLink() && dir.uid === 0 && (dir.mode & 0o022) === 0);
  const files={};
  for (const name of ['dependency-disposition.mjs','reconciliation-dependency-disposition-v1.mjs','roadmap-documentation-dependency-v1.mjs','epic-foundation-dependency-v1.mjs','documentation-descriptor.json','reconciliation-descriptor.json','parent-dependency-descriptor.json','dependency-descriptor.json','dependency-full.json','dependency-production.json','baseline-integration-integrity.mjs','CANDIDATE-MANIFEST.sha256']) {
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
    const context=()=>({platform:process.platform,scope:approved.scope,now:Date.now(),packageSha256:hash(readFileSync('package.json')),lockSha256:hash(readFileSync('package-lock.json')),fullBytes:files['dependency-full.json'],productionBytes:files['dependency-production.json'],parentDescriptorBytes:files['parent-dependency-descriptor.json'],reconciliationDescriptorBytes:files['reconciliation-descriptor.json'],documentationDescriptorBytes:files['documentation-descriptor.json']});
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
