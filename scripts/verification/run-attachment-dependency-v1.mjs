// Versioned exact-source continuation of the preserved dependency review. CI-only.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, lstatSync, realpathSync, existsSync } from 'node:fs';
import { resolve, join, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { approved as parentApproved, validateContext as validateParentContext, verifyAuditDisposition, collectAudits } from './epic-foundation-dependency-v1.mjs';
export { verifyAuditDisposition, collectAudits };
export const approved=Object.freeze({reviewId:'PAC-RM-01-CORR-01-IMPLEMENT-01-SOURCE-V1',sourceBase:'d15e4873d39f4bcc8855c795ebc2b58e7425f99e',scope:parentApproved.scope,expiresAt:parentApproved.expiresAt});
export const epicDescriptorSha256='043fdc4b612ba8fc9c83b54e9a4432dc8a1c1f2a25e62427c3077fbe96191db4';
export const implementationSha256=Object.freeze({
  "db/migrations/0030a_run_attachment_history_integrity.sql": "028357f3b896ad5ecb4f577a03f6692505811e5a9fa9de9f29abc5a616d8e5a8",
  "docs/README.md": "28d22814c29a914a3b33b7d56a9f5c4949c9d4521f570763eff4e1ee0c6d6cfe",
  "docs/ROADMAP.md": "6fe3b5ca6575b02b55f6e0bb1338c5add1490859aa0e807dac7f2b8d770aee2f",
  "docs/architecture/pac-rm-01-corr-01-durable-run-attachment-history-adr-v1-candidate.md": "b4f03b03072f1fd1322f2790ba4cbe35434f49d7a916d50b31bf529a012a3a0f",
  "docs/architecture/pac-rm-01-corr-01-durable-run-attachment-history-adr-v2-candidate.md": "140407c20c47970fea49c175875432c1c1dcee7ab8b112aac1df93bf31a67457",
  "docs/qa/pac-rm-01-corr-01-implement-01/APPROVAL-BINDINGS-v1.json": "27c7326e6fa205509c4414c622200b2196837ff968806b72783595b1c71f248d",
  "docs/qa/pac-rm-01-corr-01-implement-01/HISTORICAL-ALLOCATION-INPUTS-v1.json": "5ef48f841f0069f89c7d8137f8c277f97e727e9ad9879c861afeb1095056142c",
  "docs/qa/pac-rm-01-corr-01-implement-01/OWNER-APPROVAL-v1.md": "3a791918f886234abba02a10774b1143864a8f8c1dc2d4f98f79c786379bff0c",
  "docs/qa/pac-rm-01-corr-01-implement-01/PUBLICATION-PROJECTION-v1.json": "57a45082dc9d87cc9fe216bb5e8f9a55e64beda425d116f828f9f484129f953f",
  "docs/qa/pac-rm-01-corr-01-implement-01/independent/INDEPENDENT-IMPLEMENTATION-REGATE-v6.json": "e68d54f9fa99c393873515624b1faa30d41de7867f405494c0185c163419e16a",
  "docs/qa/pac-rm-01-corr-01-implement-01/independent/PROJECTION-REGISTRATION-REVIEW-v1.json": "1be1d5e5eb161d2feb03a51c9812affb3e6514361fcf7ac6f37122e98872ca26",
  "docs/qa/pac-rm-01-corr-01-implement-01/independent/REGISTRATION-REVIEW-v1.json": "1a09ff9142de462a0ecf90e3c30d949cca776947d1484cbb650e804e1e2d4831",
  "docs/qa/pac-rm-01-corr-01/COMPATIBILITY-ALLOCATION-v1.md": "ecd69e318e6d53c7180ba170510657508a5541154a120d0fd6ec0fcacd9241e0",
  "docs/qa/pac-rm-01-corr-01/COMPATIBILITY-ALLOCATION-v2.md": "825a6d0150434aae09e8b2703e73f0a5a3b28414f5e4da388d0d8e643f7a120b",
  "docs/qa/pac-rm-01-corr-01/DESIGN-MANIFEST-v1.json": "7cb442a14207e4d50fbf6dc997f75a04421f4e8c8a9ed2ba5eda7d1163b4b1e0",
  "docs/qa/pac-rm-01-corr-01/DESIGN-MANIFEST-v2.json": "f8cd5f0748712e3e25bfdf4432687356d7175698a50e0cc72ed11a4c492940cd",
  "docs/qa/pac-rm-01-corr-01/INPUT-SOURCE-MANIFEST-v1.json": "cbb35f9112bfde0b851d60794f619591dcdddf55215a884c1d6742c17bb7034b",
  "docs/qa/pac-rm-01-corr-01/LOCAL-DOCUMENTATION-CHECKS-v1.json": "7d90780b9ce44fd2b69093276242502fd8dd728f82bb8dc83024b4a71e58952d",
  "docs/qa/pac-rm-01-corr-01/MIGRATION-SPEC-v1.md": "261c24730a31174749285a7e896ce7d97235eaf6af522af029ecb6568caeedf8",
  "docs/qa/pac-rm-01-corr-01/MIGRATION-SPEC-v2.md": "a7425f34d186ae3bcc96a135be579729ef53b8ea2cf5a19b3ef31492392418a7",
  "docs/qa/pac-rm-01-corr-01/OWNER-DECISIONS-v1.md": "fb983956a9402ad19e8d96c373588520cfc609baeadfb40f466f6e5290ac6f2f",
  "docs/qa/pac-rm-01-corr-01/OWNER-DECISIONS-v2.md": "adcff000d5c6a61c30f4dd05b59c25b3821a0d624eec3ba771454a6dcce118ec",
  "docs/qa/pac-rm-01-corr-01/RESULT-v1.md": "11be552c3eecc7f5b0fea431f26cf8b07b7cd60ab6cf937b02651a96bd6f9962",
  "docs/qa/pac-rm-01-corr-01/independent/INDEPENDENT-DESIGN-REVIEW-v1.json": "c95c8940bc2eb817762bfa4a75e8b422f137d712a4ef5f53b0ff5cd299bb0ea5",
  "docs/qa/pac-rm-01-corr-01/independent/INDEPENDENT-DESIGN-REVIEW-v1.md": "f3b8e2ac4298dfe286b62d5bbfb202d6f8327b16d867d3de0009da4ebf907ce6",
  "docs/qa/pac-rm-01-corr-01/independent/INDEPENDENT-DESIGN-REVIEW-v2.json": "35f3b4556a6fc87594d9e301265b5bec09dd6f81e10474c19b9c9fad0f8f1de7",
  "docs/qa/pac-rm-01-corr-01/independent/INDEPENDENT-DESIGN-REVIEW-v2.md": "7c73c5082d2de9e1d459444dd2b97081e84a57d1eeb63c2e74f84748e1e639ca",
  "lib/deployment/migration-inventory.ts": "8bec14eb386603aa794da68002740a945490b3a3936d6714ddcb5030d6f909d9",
  "lib/deployment/migrations.ts": "725a4c6eb749b7f8fc2e177fe04168fe08a3fe9f1f16936d6d25207921b6fd41",
  "lib/tasks/owner-task-mutations.ts": "08c50fd15e423512cc4c24969929292a4645c834587b304019696f0b8c1a2b05",
  "tests/deployment-foundation.test.mts": "1bddcca2b04f5db8e5356aa41dfb01ade8ebcbc3eb6972ecb7bf1e9491cdacd9",
  "tests/deployment-migrations.test.mts": "e0b4cd7b93cc75e142483525d13ed18da46019c22f70d62a9600e28c7ae8a6b6",
  "tests/owner-task-transaction.test.mts": "881aa9a059d504213bf9465c794dcdf6bfec5f0b14a952dcbae95b027a985777",
  "tests/pg/deployment-migrations.test.mts": "3f1053dca457c0944f15e045e210d721be7f1f7806032b0abc65e8befa2e9e6e",
  "tests/pg/executor-provider-constraint.test.mts": "9b5108234161160f12f307eaac1ce01c000074acb2f2d0d3dbaae82317bf40aa",
  "tests/pg/executor-provider-identity.test.mts": "48eae51e0ecb9744001a32fc2a3be9cb415dc636a11ae98e03be9dc1f3fb6df7",
  "tests/pg/helpers/live-pg.ts": "16f0c808f650994871579327ba19ae4a636a31feb731e41ca349e482d7e2297e",
  "tests/pg/project-tasks.test.mts": "5d760a4daaa51f91376f1129f83b87afa2285970230f068197bb5236f989e132",
  "tests/pg/run-attachment-history-upgrade.test.mts": "3b6c4f4a6ec4e01443250b56a57103dbe6b0e8873e99ac90d77e1601a32d5e77",
  "tests/pg/run-attachment-history.test.mts": "97d15937890d7226153449e9a749f98ea6268db0df96533984a4a7264de5d771"
});
export const verificationPaths=Object.freeze([".github/workflows/pac-owner-ui.yml", "scripts/verification/run-attachment-source-v1.mjs", "scripts/verification/run-attachment-dependency-v1.mjs", "tests/epic-foundation-source-allocation.test.mts", "tests/roadmap-documentation-source.test.mts", "tests/run-attachment-source-allocation.test.mts"]);
export const modifiedPaths=Object.freeze([".github/workflows/pac-owner-ui.yml", "docs/README.md", "docs/ROADMAP.md", "lib/deployment/migrations.ts", "lib/tasks/owner-task-mutations.ts", "tests/deployment-foundation.test.mts", "tests/deployment-migrations.test.mts", "tests/epic-foundation-source-allocation.test.mts", "tests/pg/deployment-migrations.test.mts", "tests/pg/executor-provider-constraint.test.mts", "tests/pg/executor-provider-identity.test.mts", "tests/pg/helpers/live-pg.ts", "tests/pg/project-tasks.test.mts", "tests/roadmap-documentation-source.test.mts"]);
export const addedPaths=Object.freeze(["db/migrations/0030a_run_attachment_history_integrity.sql", "docs/architecture/pac-rm-01-corr-01-durable-run-attachment-history-adr-v1-candidate.md", "docs/architecture/pac-rm-01-corr-01-durable-run-attachment-history-adr-v2-candidate.md", "docs/qa/pac-rm-01-corr-01-implement-01/APPROVAL-BINDINGS-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/AUDIT-SIGNATURE-COMPARISON-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/AUTHOR-CLUSTER-CLEANUP-v2.json", "docs/qa/pac-rm-01-corr-01-implement-01/CANDIDATE-CODE-MANIFEST-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/CANDIDATE-CODE-MANIFEST-v2.json", "docs/qa/pac-rm-01-corr-01-implement-01/CANDIDATE-CODE-MANIFEST-v3.json", "docs/qa/pac-rm-01-corr-01-implement-01/CANDIDATE-CODE-MANIFEST-v4.json", "docs/qa/pac-rm-01-corr-01-implement-01/CANDIDATE-CODE-MANIFEST-v5.json", "docs/qa/pac-rm-01-corr-01-implement-01/CANDIDATE-CODE-MANIFEST-v6.json", "docs/qa/pac-rm-01-corr-01-implement-01/CANDIDATE-MANIFEST.sha256", "docs/qa/pac-rm-01-corr-01-implement-01/CHECKS-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/CHECKS-v2.json", "docs/qa/pac-rm-01-corr-01-implement-01/DISPOSABLE-WAL-BOUND-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/ENVIRONMENT-CLEANUP-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/EXTERNAL-FAILURE-EVIDENCE-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/FINAL-CLUSTER-CLEANUP-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/HISTORICAL-ALLOCATION-INPUTS-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/LEGACY-FIXTURE-GIT-DISPOSITION-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/OWNER-APPROVAL-v1.md", "docs/qa/pac-rm-01-corr-01-implement-01/PRESERVATION-v2.json", "docs/qa/pac-rm-01-corr-01-implement-01/PUBLICATION-PROJECTION-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/REGISTRATION-MANIFEST-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/REPORT-v1.md", "docs/qa/pac-rm-01-corr-01-implement-01/REPORT-v2.md", "docs/qa/pac-rm-01-corr-01-implement-01/SOURCE-ALLOCATION-PLAN-v1.md", "docs/qa/pac-rm-01-corr-01-implement-01/SOURCE-INTEGRITY-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/SOURCE-MUTATIONS-DRAFT-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/BASELINE-RED-REPRO-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/audit-full.json", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/audit-production.json", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/build-standard-internal-deps.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/build-standard.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/darwin-dependency-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/executor-migration-v3-with-history.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/executor-migration-v3.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/focused-pg.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/focused-unit.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/foreign-identity-green-v5.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/foreign-identity-red-v4.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/lint-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/lint-final.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/lint-publication-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/lint-publication-final.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/lint-v3.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/owner-transaction-green.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/owner-transaction-red.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/pg-draft-02.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/pg-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/pg-final-focused-after-cleanup.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/pg-independent-final-v6.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/pg-v3-full.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/pg-v3-scoped.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/pg-v4-full.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/pg-v5-gap-coverage.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/security-boundaries.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/source-integrity-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/source-integrity-publication-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/source-mutations-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/source-mutations-publication.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/source-unit-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/typecheck-02.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/typecheck-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/typecheck-final.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/typecheck-publication-draft.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/typecheck-publication-final.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/typecheck-v3.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/unit-final.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/unit-full.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/unit-publication-candidate.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/unit-standard-final.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/evidence/unit-v3-standard.log.gz", "docs/qa/pac-rm-01-corr-01-implement-01/independent/CLUSTER-CLEANUP-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/CLUSTER-CLEANUP-v5.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/CLUSTER-CLEANUP-v6.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/IMPLEMENTATION-REVIEW-NOT-COMPLETED-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/INDEPENDENT-IMPLEMENTATION-REGATE-v5.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/INDEPENDENT-IMPLEMENTATION-REGATE-v5.md", "docs/qa/pac-rm-01-corr-01-implement-01/independent/INDEPENDENT-IMPLEMENTATION-REGATE-v6.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/INDEPENDENT-IMPLEMENTATION-REGATE-v6.md", "docs/qa/pac-rm-01-corr-01-implement-01/independent/INDEPENDENT-IMPLEMENTATION-REVIEW-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/INDEPENDENT-IMPLEMENTATION-REVIEW-v1.md", "docs/qa/pac-rm-01-corr-01-implement-01/independent/PG-EXECUTION-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/PG-EXECUTION-v5.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/PG-EXECUTION-v6.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/PROJECTION-INSPECTION-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/PROJECTION-REGISTRATION-REVIEW-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/PROJECTION-REGISTRATION-REVIEW-v1.md", "docs/qa/pac-rm-01-corr-01-implement-01/independent/REGISTRATION-REVIEW-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/REGISTRATION-REVIEW-v1.md", "docs/qa/pac-rm-01-corr-01-implement-01/independent/SOURCE-ALLOCATION-ADVICE-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/SOURCE-ALLOCATION-ADVICE-v1.md", "docs/qa/pac-rm-01-corr-01-implement-01/independent/SOURCE-ALLOCATION-ADVICE-v2.md", "docs/qa/pac-rm-01-corr-01-implement-01/independent/STATIC-FINDINGS-v1.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/TYPE-ERASURE-PROOF-v6.json", "docs/qa/pac-rm-01-corr-01-implement-01/independent/TYPE-ONLY-BYTE-PROOF-v6.json", "docs/qa/pac-rm-01-corr-01-implement-01/publication/README.md.txt", "docs/qa/pac-rm-01-corr-01-implement-01/publication/ROADMAP.md.txt", "docs/qa/pac-rm-01-corr-01-implement-01/source-disposition-v1.json", "docs/qa/pac-rm-01-corr-01/COMPATIBILITY-ALLOCATION-v1.md", "docs/qa/pac-rm-01-corr-01/COMPATIBILITY-ALLOCATION-v2.md", "docs/qa/pac-rm-01-corr-01/DESIGN-MANIFEST-v1.json", "docs/qa/pac-rm-01-corr-01/DESIGN-MANIFEST-v2.json", "docs/qa/pac-rm-01-corr-01/INPUT-SOURCE-MANIFEST-v1.json", "docs/qa/pac-rm-01-corr-01/LOCAL-DOCUMENTATION-CHECKS-v1.json", "docs/qa/pac-rm-01-corr-01/MIGRATION-SPEC-v1.md", "docs/qa/pac-rm-01-corr-01/MIGRATION-SPEC-v2.md", "docs/qa/pac-rm-01-corr-01/OWNER-DECISIONS-v1.md", "docs/qa/pac-rm-01-corr-01/OWNER-DECISIONS-v2.md", "docs/qa/pac-rm-01-corr-01/RESULT-v1.md", "docs/qa/pac-rm-01-corr-01/independent/INDEPENDENT-DESIGN-REVIEW-v1.json", "docs/qa/pac-rm-01-corr-01/independent/INDEPENDENT-DESIGN-REVIEW-v1.md", "docs/qa/pac-rm-01-corr-01/independent/INDEPENDENT-DESIGN-REVIEW-v2.json", "docs/qa/pac-rm-01-corr-01/independent/INDEPENDENT-DESIGN-REVIEW-v2.md", "lib/deployment/migration-inventory.ts", "scripts/verification/run-attachment-dependency-v1.mjs", "scripts/verification/run-attachment-source-v1.mjs", "tests/owner-task-transaction.test.mts", "tests/pg/run-attachment-history-upgrade.test.mts", "tests/pg/run-attachment-history.test.mts", "tests/run-attachment-source-allocation.test.mts"]);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const keys=value=>Object.keys(value).sort();
function pathValid(p){return typeof p==='string'&&!/[\p{Cc}\\]/u.test(p)&&p.split('/').every(v=>v&&v!=='.'&&v!=='..');}
function validateAllocation(d){
 assert.deepEqual(d.implementationSha256,implementationSha256);
 assert.deepEqual(keys(d.verificationSha256),[...verificationPaths].sort());
 for(const digest of Object.values(d.verificationSha256))assert.match(digest,/^[a-f0-9]{64}$/);
 assert.deepEqual(d.addedPaths,[...addedPaths]);
}
export function validateContext(d,context){
 assert.deepEqual(keys(d),['schemaVersion','reviewId','sourceBase','parentReviewId','epicDescriptorSha256','expiresAt','scope','allowedOs','generatedCodeQaAuthorized','packageSha256','lockSha256','fullSha256','productionSha256','implementationSha256','verificationSha256','addedPaths'].sort());
 assert.equal(d.schemaVersion,5);for(const k of keys(approved))assert.equal(d[k],approved[k]);
 assert.equal(d.parentReviewId,parentApproved.reviewId);assert.equal(d.epicDescriptorSha256,epicDescriptorSha256);assert.equal(hash(context.epicDescriptorBytes),epicDescriptorSha256);
 const parent=JSON.parse(context.epicDescriptorBytes.toString('utf8'));
 for(const field of ['expiresAt','scope','allowedOs','generatedCodeQaAuthorized','packageSha256','lockSha256','fullSha256','productionSha256'])assert.deepEqual(d[field],parent[field]);
 validateParentContext(parent,context);validateAllocation(d);
}
import {parseSourceDelta} from './epic-foundation-dependency-v1.mjs';
export {parseSourceDelta};
export function verifySourceDelta(d,entries,read){
 validateAllocation(d);const modified=[],added=[],seen=new Set();
 for(const e of entries){assert.ok(pathValid(e.path)&&!seen.has(e.path));seen.add(e.path);assert.equal(e.newMode,'100644');
  if(e.status==='M'){assert.equal(e.oldMode,'100644');assert.ok(modifiedPaths.includes(e.path));modified.push(e.path);}
  else{assert.equal(e.status,'A');assert.equal(e.oldMode,'000000');added.push(e.path);}}
 assert.deepEqual(modified.sort(),[...modifiedPaths]);assert.deepEqual(added.sort(),[...addedPaths]);
 for(const [p,h]of Object.entries({...implementationSha256,...d.verificationSha256}))assert.equal(hash(read(p)),h,`reviewed source changed: ${p}`);
}
function trustedFiles(root) {
  assert.ok(isAbsolute(root) && realpathSync(root) === root);
  const dir=lstatSync(root); assert.ok(dir.isDirectory() && !dir.isSymbolicLink() && dir.uid === 0 && (dir.mode & 0o022) === 0);
  const files={};
  for (const name of ['dependency-disposition.mjs','reconciliation-dependency-disposition-v1.mjs','roadmap-documentation-dependency-v1.mjs','epic-foundation-dependency-v1.mjs','run-attachment-dependency-v1.mjs','epic-descriptor.json','documentation-descriptor.json','reconciliation-descriptor.json','parent-dependency-descriptor.json','dependency-descriptor.json','dependency-full.json','dependency-production.json','baseline-integration-integrity.mjs','CANDIDATE-MANIFEST.sha256']) {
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
    const context=()=>({platform:process.platform,scope:approved.scope,now:Date.now(),packageSha256:hash(readFileSync('package.json')),lockSha256:hash(readFileSync('package-lock.json')),fullBytes:files['dependency-full.json'],productionBytes:files['dependency-production.json'],parentDescriptorBytes:files['parent-dependency-descriptor.json'],reconciliationDescriptorBytes:files['reconciliation-descriptor.json'],documentationDescriptorBytes:files['documentation-descriptor.json'],epicDescriptorBytes:files['epic-descriptor.json']});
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
