// CI-only conditional disposition. Never runtime authority or generated-code QA approval.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, lstatSync, realpathSync, existsSync } from 'node:fs';
import { resolve, join, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

export const approved = Object.freeze({
  reviewId: 'PAC-DEPENDENCY-SECURITY-REVIEW-01',
  sourceBase: '52814a18d9d4376d23e2888295deb34ada6a69af',
  expiresAt: '2026-12-13T23:59:59+03:00',
  scope: 'owner_reviewed_source_only',
  packageSha256: 'e05a832cc0e250759988f4bb863be166c2b896023e7dfb129d29da91e40d4991',
  lockSha256: '666bfa5bd49db20ce06714a07ee3d7ebf4cb9cadd3e38bff817785360d107988',
});
const exactPaths = new Set(['.github/workflows/pac-owner-ui.yml', 'docs/ROADMAP.md', 'docs/README.md',
  'docs/architecture/roadmap-mvp-prerequisites-v1.md', 'scripts/verification/baseline-integration-integrity.mjs',
  'scripts/verification/dependency-disposition.mjs', 'tests/dependency-disposition.test.mts']);
const evidencePrefixes = ['docs/qa/pac-baseline-integration-02/', 'docs/qa/pac-baseline-integration-03/', 'docs/qa/pac-dependency-security-review-01/'];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const canonical = v => Array.isArray(v) ? v.map(canonical).sort((a,b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : JSON.stringify(a) > JSON.stringify(b) ? 1 : 0)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canonical(v[k])])) : v;
const same = (a,b) => assert.deepEqual(canonical(a), canonical(b));
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export function validateContext(descriptor, context) {
  same(Object.keys(descriptor).sort(), ['schemaVersion','reviewId','sourceBase','expiresAt','scope','allowedOs','generatedCodeQaAuthorized','packageSha256','lockSha256','fullSha256','productionSha256'].sort());
  assert.equal(descriptor.schemaVersion, 1);
  for (const k of Object.keys(approved)) assert.equal(descriptor[k], approved[k]);
  same(descriptor.allowedOs, ['linux']); assert.equal(descriptor.generatedCodeQaAuthorized, false);
  assert.equal(context.platform, 'linux'); assert.equal(context.scope, approved.scope);
  assert.ok(Number.isFinite(context.now) && context.now < Date.parse(approved.expiresAt), 'disposition expired');
  assert.equal(context.packageSha256, approved.packageSha256); assert.equal(context.lockSha256, approved.lockSha256);
  assert.equal(hash(context.fullBytes), descriptor.fullSha256); assert.equal(hash(context.productionBytes), descriptor.productionSha256);
  assert.ok(/^[a-f0-9]{64}$/.test(descriptor.fullSha256) && /^[a-f0-9]{64}$/.test(descriptor.productionSha256));
}
function validAudit(a) {
  assert.ok(object(a) && a.auditReportVersion === 2 && !a.error && object(a.vulnerabilities) && object(a.metadata?.vulnerabilities), 'invalid audit');
  assert.equal(a.metadata.vulnerabilities.total, Object.keys(a.vulnerabilities).length);
  for (const [name,v] of Object.entries(a.vulnerabilities)) {
    assert.ok(object(v) && v.name === name && typeof v.range === 'string' && Array.isArray(v.via) && Array.isArray(v.nodes) && Array.isArray(v.effects));
    assert.ok(['info','low','moderate','high','critical'].includes(v.severity));
  }
}
export function verifyAuditDisposition(all, production, originalAll, originalProduction, exits = { full: 1, production: 0 }) {
  for (const a of [all,production,originalAll,originalProduction]) validAudit(a);
  assert.equal(exits.full, 1); assert.equal(exits.production, 0);
  // npm may report either of the TWO correlated effects tuples already reviewed.
  // Every advisory/range/severity/node and every other effects list remains exact.
  const tuple = v => [v['@typescript-eslint/utils'].effects,v['@typescript-eslint/type-utils'].effects];
  const first = [['@typescript-eslint/eslint-plugin','typescript-eslint'],[]];
  const second = [['typescript-eslint'],['@typescript-eslint/eslint-plugin']];
  same(tuple(originalAll.vulnerabilities),first);
  const observed=canonical(tuple(all.vulnerabilities));
  assert.ok(JSON.stringify(observed)===JSON.stringify(canonical(first)) || JSON.stringify(observed)===JSON.stringify(canonical(second)), 'unreviewed effects tuple');
  const comparable=structuredClone(all.vulnerabilities);
  comparable['@typescript-eslint/utils'].effects=originalAll.vulnerabilities['@typescript-eslint/utils'].effects;
  comparable['@typescript-eslint/type-utils'].effects=originalAll.vulnerabilities['@typescript-eslint/type-utils'].effects;
  same(comparable, originalAll.vulnerabilities); same(all.metadata.vulnerabilities, originalAll.metadata.vulnerabilities);
  same(production.vulnerabilities, originalProduction.vulnerabilities); same(production.metadata.vulnerabilities, originalProduction.metadata.vulnerabilities);
  same(production.vulnerabilities, {}); assert.equal(production.metadata.vulnerabilities.total, 0);
  return Object.freeze({ disposition: 'CONDITIONAL_PASS', reviewId: approved.reviewId, expiresAt: approved.expiresAt,
    retainedDevPackageRecords: all.metadata.vulnerabilities.total, productionFindings: 0, generatedCodeQaAuthorized: false });
}
function trustedFiles(root) {
  assert.ok(isAbsolute(root) && realpathSync(root) === root);
  const dir=lstatSync(root); assert.ok(dir.isDirectory() && !dir.isSymbolicLink() && dir.uid === 0 && (dir.mode & 0o022) === 0);
  const files={};
  for (const name of ['dependency-disposition.mjs','dependency-descriptor.json','dependency-full.json','dependency-production.json','baseline-integration-integrity.mjs','CANDIDATE-MANIFEST.sha256']) {
    const p=join(root,name),s=lstatSync(p); assert.ok(s.isFile() && !s.isSymbolicLink() && s.nlink === 1 && s.uid === 0 && (s.mode & 0o022) === 0);
    files[name]=readFileSync(p);
  }
  return files;
}
function command(file,args) {
  const p=spawnSync(file,args,{encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024});
  assert.ok(!p.error && p.status === 0,'source verification failed'); return p.stdout;
}
function verifySource(root) {
  command(process.execPath,[join(root,'baseline-integration-integrity.mjs'),'--trusted-manifest',join(root,'CANDIDATE-MANIFEST.sha256')]);
  command('git',['merge-base','--is-ancestor',approved.sourceBase,'HEAD']);
  const paths=command('git',['diff','--name-only','-z',approved.sourceBase,'HEAD']).split('\0').filter(Boolean);
  assert.ok(paths.every(p => exactPaths.has(p) || evidencePrefixes.some(prefix => p.startsWith(prefix))), 'source scope changed');
}
export function collectAudits(run, persist, expose) {
  const results={};
  for (const [name,extra] of [['full',[]],['production',['--omit=dev']]]) {
    let p;
    try { p=run(['audit','--package-lock-only','--ignore-scripts','--fetch-retries=0','--fetch-timeout=30000','--registry=https://registry.npmjs.org','--userconfig=/dev/null','--json',...extra]); }
    catch { p={status:null,error:{code:'AUDIT_UNAVAILABLE'},stdout:'',stderr:''}; }
    const stdout=String(p.stdout ?? ''),stderr=String(p.stderr ?? '');
    const status={exit:p.status ?? null,signal:p.signal ?? null,error:p.error ? 'AUDIT_UNAVAILABLE' : null};
    let persistenceFailed=false,exposureFailed=false;
    try { persist(name,stdout,stderr,status); } catch { persistenceFailed=true; }
    try { expose(name,stdout,stderr,status); } catch { exposureFailed=true; }
    results[name]={...status,stdout,persistenceFailed,exposureFailed};
  }
  return results;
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
    const context=()=>({platform:process.platform,scope:approved.scope,now:Date.now(),packageSha256:hash(readFileSync('package.json')),lockSha256:hash(readFileSync('package-lock.json')),fullBytes:files['dependency-full.json'],productionBytes:files['dependency-production.json']});
    validateContext(d,context()); verifySource(root);
    const results=collectAudits(args=>spawnSync('npm',args,{encoding:'utf8',timeout:300000,maxBuffer:8*1024*1024}),
      (name,stdout,stderr,status)=>{ for(const [suffix,bytes] of [['json',stdout],['stderr.log',stderr],['status.json',JSON.stringify(status)+'\n']]) writeFileSync(join(evidenceDir,`audit-${name}.${suffix}`),bytes,{flag:'wx',mode:0o600}); },
      (name,stdout,stderr,status)=>{console.log(`PAC_RAW_AUDIT_BEGIN=${name}`);process.stdout.write(stdout);process.stderr.write(stderr);console.log(`\nPAC_RAW_AUDIT_END=${name} ${JSON.stringify(status)}`);});
    for(const result of Object.values(results)) assert.ok(!result.error && result.signal === null && !result.persistenceFailed && !result.exposureFailed,'audit unavailable');
    const verdict=verifyAuditDisposition(JSON.parse(results.full.stdout),JSON.parse(results.production.stdout),JSON.parse(files['dependency-full.json']),JSON.parse(files['dependency-production.json']),{full:results.full.exit,production:results.production.exit});
    validateContext(d,context()); verifySource(root);
    writeFileSync(join(evidenceDir,'disposition-result.json'),JSON.stringify(verdict,null,2)+'\n',{flag:'wx',mode:0o600});
    console.log('PAC_DEPENDENCY_CONDITIONAL_PASS',JSON.stringify(verdict));
  } catch {
    if(createdEvidence) { try { writeFileSync(join(evidenceDir,'blocked.json'),JSON.stringify({disposition:'BLOCKED',reviewId:approved.reviewId})+'\n',{flag:'wx',mode:0o600}); } catch { /* Still fail closed; never overwrite existing evidence. */ } }
    console.error('PAC_DEPENDENCY_DISPOSITION_BLOCKED'); process.exitCode=1;
  }
}
if(process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
