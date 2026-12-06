import { execFileSync } from 'node:child_process';
import { readFileSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { encoding: 'utf8' });
const manifest = 'docs/qa/pac-ci-pg-reconciliation-02/CANDIDATE-MANIFEST.sha256';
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
git('diff', '--exit-code', 'HEAD', '--'); assert.equal(git('ls-files', '--others', '--exclude-standard').trim(), ''); git('diff', '--check');
console.log(`PAC_DEVELOPMENT_COMPLETE_INTEGRITY_PASS files=${inventory.length} commit=${head}`);
