import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, mkdir, rm, readFile, writeFile, symlink, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { WorktreeContext, WorktreeLease, WorktreeRecord } from '../lib/sandbox/worktree-port';
const { createLocalSingleWorkerWorktreeStorage } = await import(new URL('../lib/sandbox/single-worker-worktree-storage.ts', import.meta.url).href) as typeof import('../lib/sandbox/single-worker-worktree-storage');
const { createHash } = await import('node:crypto');
const id = { workspaceId: 'ws-a', projectId: 'project-a', executionId: 'execution-a', resourceGeneration: 1, specFingerprint: 'a'.repeat(64) };
const key = createHash('sha256').update(JSON.stringify([id.workspaceId, id.projectId, id.executionId, id.resourceGeneration])).digest('hex');
const unavailable = async (): Promise<WorktreeContext> => { throw Error('authority unavailable'); };
async function setup(t: import('node:test').TestContext) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'pac-storage-')));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = join(root, 'private-records'), platformRoot = join(root, 'worktrees');
  await mkdir(directory, { mode: 0o700 }); await mkdir(platformRoot, { mode: 0o700 });
  const make = () => createLocalSingleWorkerWorktreeStorage({ directory, platformRoot, readContext: unavailable });
  return { root, directory, platformRoot, make };
}
function record(version = 1): WorktreeRecord {
  return { resourceId: key, version, identity: id } as WorktreeRecord;
}
test('durable absent/CAS/read/reopen; conflicting version cannot overwrite', async t => {
  const f = await setup(t), a = await f.make();
  await a.withExclusive(f.platformRoot, async (l: WorktreeLease) => { assert.equal(await l.read(key), null); await l.save(record(), null); });
  const b = await f.make();
  await b.withExclusive(f.platformRoot, async (l: WorktreeLease) => { assert.deepEqual(await l.read(key), record()); await l.save(record(2), 1); });
  await assert.rejects(b.withExclusive(f.platformRoot, l => l.save(record(9), 1)), /worktree_storage_unavailable/);
  const bytes = await readFile(join(f.directory, `record-${key}.json`), 'utf8'); assert.equal(JSON.parse(bytes).version, 2);
});
test('two independent stores exclude competing callbacks; saved lease cannot escape', async t => {
  const f = await setup(t), a = await f.make(), b = await f.make(); let release!: () => void, entered!: () => void; let captured!: WorktreeLease;
  const ready = new Promise<void>(r => { entered = r; }), gate = new Promise<void>(r => { release = r; });
  const first = a.withExclusive(f.platformRoot, async l => { captured = l; entered(); await gate; }); await ready;
  await assert.rejects(b.withExclusive(f.platformRoot, async () => assert.fail('second writer')), /worktree_storage_unavailable/); release(); await first;
  await assert.rejects(captured.list(), /worktree_storage_unavailable/);
  assert.deepEqual(await b.withExclusive(f.platformRoot, l => l.list()), []);
});
test('callback/authority error leaves durable exclusion; fresh process configuration cannot clear it', async t => {
  const f = await setup(t), a = await f.make();
  await assert.rejects(a.withExclusive(f.platformRoot, l => l.context(id, 'create')), /worktree_storage_unavailable/);
  await assert.rejects((await f.make()).withExclusive(f.platformRoot, async () => assert.fail('automatic takeover')), /worktree_storage_unavailable/);
  assert.ok((await readFile(join(f.directory, 'operation.lock'))).length);
});
test('wrong root, traversal keys, corrupt records and symlinks fail closed', async t => {
  const f = await setup(t), a = await f.make();
  await assert.rejects(a.withExclusive(f.root, async () => assert.fail('wrong root')), /worktree_storage_unavailable/);
  await assert.rejects(a.withExclusive(f.platformRoot, l => l.read('../secret')), /worktree_storage_unavailable/);
  const g = await setup(t), b = await g.make();
  await writeFile(join(g.directory, `record-${key}.json`), '{broken', { mode: 0o600 });
  await assert.rejects(b.withExclusive(g.platformRoot, l => l.list()), /worktree_storage_unavailable/);
  const h = await setup(t); await symlink(join(h.root, 'elsewhere'), join(h.directory, `record-${key}.json`));
  await assert.rejects((await h.make()).withExclusive(h.platformRoot, l => l.read(key)), /worktree_storage_unavailable/);
});
test('storage cannot share the execution root or accept a symlink root', async t => {
  const f = await setup(t);
  await assert.rejects(createLocalSingleWorkerWorktreeStorage({ directory: f.platformRoot, platformRoot: f.platformRoot, readContext: unavailable }), /worktree_storage_unavailable/);
  const link = join(f.root, 'link'); await symlink(f.directory, link);
  await assert.rejects(createLocalSingleWorkerWorktreeStorage({ directory: link, platformRoot: f.platformRoot, readContext: unavailable }), /worktree_storage_unavailable/);
});
test('actual killed child retains root exclusion; no PID/expiry takeover', async t => {
  const f = await setup(t);
  const { fork } = await import('node:child_process');
  const child = fork(new URL('./fixtures/single-worker-storage-child.mts', import.meta.url), [f.directory, f.platformRoot], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  const exit = new Promise(resolve => child.once('exit', resolve));
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('child timeout')), 5000);
      child.once('message', m => { clearTimeout(timer); assert.equal(m, 'entered'); resolve(); });
      child.once('error', e => { clearTimeout(timer); reject(e); });
    });
    await assert.rejects((await f.make()).withExclusive(f.platformRoot, async () => assert.fail('parallel child')));
  } finally { child.kill('SIGKILL'); await exit; }
  await assert.rejects((await f.make()).withExclusive(f.platformRoot, async () => assert.fail('stale takeover')));
});
test('existing real Git adapter consumes storage without a new Controller or runtime grant', async t => {
  // @ts-expect-error Node direct TypeScript requires the runtime extension.
  const { fixture } = await import('./fixtures/git-worktree.mts');
  // @ts-expect-error Node direct TypeScript requires the runtime extension.
  const { createSandboxExecutionContract } = await import('../lib/contracts/sandbox-execution.ts');
  // @ts-expect-error Node direct TypeScript requires the runtime extension.
  const { createGitWorktreeAdapter } = await import('../lib/sandbox/git-worktree-adapter.ts');
  const f = await fixture(t), directory = join(f.temp, 'new-private-records'); await mkdir(directory, { mode: 0o700 });
  const storage = await createLocalSingleWorkerWorktreeStorage({ directory, platformRoot: f.sandboxRoot,
    readContext: async () => { const d = await f.storage.contextData(); return { ...d, contract: createSandboxExecutionContract(d.config) }; } });
  const adapter = await createGitWorktreeAdapter({ sandboxRoot: f.sandboxRoot, storage });
  const first = await adapter.create(f.operation()); assert.equal(first.status, 'ready'); assert.equal(first.resource?.actualHead, f.baseline); assert.equal(first.runtimeDispatchAllowed, false);
  const replay = await adapter.create(f.operation()); assert.equal(replay.status, 'idempotent'); assert.deepEqual(replay.resource, first.resource);
  const records = await storage.withExclusive(f.sandboxRoot, l => l.list()); assert.equal(records.length, 1);
});
test('concurrent CAS within one lease never acknowledges two absent-row winners', async t => {
  const f = await setup(t), a = await f.make(); let outcomes: PromiseSettledResult<void>[] = [];
  await assert.rejects(a.withExclusive(f.platformRoot, async l => {
    outcomes = await Promise.allSettled([l.save(record(), null), l.save({ ...record(), state: 'blocked' }, null)]);
  }));
  assert.equal(outcomes.filter(r => r.status === 'fulfilled').length, 1);
  const stored = JSON.parse(await readFile(join(f.directory, `record-${key}.json`), 'utf8'));
  assert.equal(stored.version, 1); assert.equal(stored.state, undefined);
});
