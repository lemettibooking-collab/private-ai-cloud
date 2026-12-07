import { execFileSync } from 'node:child_process';
import { readFileSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { encoding: 'utf8' });
const manifest = 'docs/qa/pac-rm-01-corr-01-implement-01/CANDIDATE-MANIFEST.sha256';
export const historicalWhitespace = Object.freeze({
  path: 'docs/qa/pac-rm-00-gate-01/PROPOSAL-v1.md',
  sha256: 'cf7860b20b0c217d2aa57f1d650ec41f7507f5d5ed20160e13f8cd27b5d741fe',
  lines: Object.freeze([3,4,5,6,231,232]),
});
/** Only six exact diagnostics in the byte-preserved historical proposal are observations. */
export function verifyHistoricalWhitespace(raw, read) {
  const bytes=read(historicalWhitespace.path);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),historicalWhitespace.sha256);
  const lines=bytes.toString('utf8').split('\n');
  const expected=historicalWhitespace.lines.map(n=>`${historicalWhitespace.path}:${n}: trailing whitespace.\n+${lines[n-1]}\n`).join('');
  assert.equal(raw,expected,'unexpected or suppressed whitespace diagnostic');
}
export function verifyWhitespace() {
  // info/attributes is outside the hashed source tree (including linked/common gitdirs).
  const dirs=[git('rev-parse','--absolute-git-dir').trim(),git('rev-parse','--path-format=absolute','--git-common-dir').trim()];
  const infoPaths=[...dirs.map(d=>resolve(d,'info/attributes')),git('rev-parse','--path-format=absolute','--git-path','info/attributes').trim()];
  for(const p of new Set(infoPaths)) {
    try { lstatSync(p); }
    catch(error) { if(error.code==='ENOENT')continue;throw error; }
    throw new Error('Untrusted Git info attributes.');
  }
  const env={...process.env,GIT_ATTR_NOSYSTEM:'1'};delete env.GIT_ATTR_SOURCE;

  const options=['-c','core.hooksPath=/dev/null','-c','core.whitespace=blank-at-eol,blank-at-eof,space-before-tab','-c','core.quotePath=true','-c','core.attributesFile=/dev/null'];
  // Source allocation/inventory rejects .gitattributes changes; force whitespace configuration too.
  const args=[...options,'diff','--no-ext-diff','--no-textconv','--check','cfae4b60c15128fbf654362220eb993f7d0be4fa','HEAD','--'];
  let output;
  try { output=execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],env}); }
  catch(error) { assert.equal(error.status,2); assert.equal(String(error.stderr),''); output=String(error.stdout); }
  verifyHistoricalWhitespace(output,p=>readFileSync(p));
  console.log('PAC_HISTORICAL_WHITESPACE_OBSERVATIONS=6');
}
function main() {
const bytes = readFileSync(manifest);
const args = process.argv.slice(2);
if (args.length) {
  assert.equal(args.length, 2); assert.equal(args[0], '--trusted-manifest');
  // CI freezes this file outside the test-owned checkout before npm/scripts run.
  // Compare before consulting mutable .git; even forged local Git blobs cannot
  // replace the trusted manifest's hashes/inventory after verification starts.
  assert.deepEqual(bytes, readFileSync(args[1]), 'trusted manifest bytes changed');
}
const head = git('rev-parse', 'HEAD').trim();
assert.equal(head, process.env.PAC_EXPECTED_COMMIT ?? process.env.GITHUB_SHA ?? head);
// Self entry is bound to the reviewed Git blob, avoiding a recursive hash cycle.
assert.equal(git('hash-object', '--', manifest).trim(), git('rev-parse', `HEAD:${manifest}`).trim());
const files = new Map();
const modes = new Map();
assert.ok(bytes.toString('utf8').endsWith('\n'), 'manifest requires final newline');
for (const line of bytes.toString('utf8').slice(0, -1).split('\n')) {
  const match = /^([a-f0-9]{64})  (.+)$/u.exec(line); assert.ok(match, 'invalid manifest entry');
  const [, digest, path] = match;
  assert.ok(!/[\p{Cc}\\]/u.test(path) && path.split('/').every(p => p && p !== '.' && p !== '..') && !files.has(path) && path !== manifest, 'invalid manifest path');
  files.set(path, digest);
}
const inventory = git('ls-tree', '-rz', '--full-tree', 'HEAD').split('\0').filter(Boolean).map(entry => {
  const match = /^(100644|100755) blob [a-f0-9]{40}\t(.+)$/.exec(entry); assert.ok(match, 'nonregular Git tree entry'); modes.set(match[2], match[1]); return match[2];
});
assert.deepEqual([...files.keys(), manifest].sort(), inventory.sort(), 'complete Git tree inventory mismatch');
// Self is excluded only from recursive hashing, never filesystem/type/mode checks.
const manifestStat = lstatSync(manifest);
assert.ok(manifestStat.isFile() && !manifestStat.isSymbolicLink(), 'nonregular source manifest');
assert.equal((manifestStat.mode & 0o111) !== 0, modes.get(manifest) === '100755', 'source manifest mode');
for (const [path, hash] of files) {
  assert.ok(lstatSync(path).isFile() && !lstatSync(path).isSymbolicLink(), 'nonregular source file');
  assert.equal((lstatSync(path).mode & 0o111) !== 0, modes.get(path) === '100755', `source mode: ${path}`);
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), hash, `source integrity: ${path}`);
}
git('diff', '--exit-code', 'HEAD', '--'); assert.equal(git('ls-files', '--others', '--exclude-standard').trim(), ''); git('-c','core.whitespace=blank-at-eol,blank-at-eof,space-before-tab','diff','--no-ext-diff','--no-textconv','--check');
verifyWhitespace();
console.log(`PAC_DEVELOPMENT_COMPLETE_INTEGRITY_PASS files=${inventory.length} commit=${head}`);

}
if(process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
