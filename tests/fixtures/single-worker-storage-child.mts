// Disposable crash fixture; no provider, executor, production path or Git operation.
// @ts-expect-error Node direct TypeScript requires the runtime extension.
import { createLocalSingleWorkerWorktreeStorage } from '../../lib/sandbox/single-worker-worktree-storage.ts';
const [directory, platformRoot] = process.argv.slice(2);
const storage = await createLocalSingleWorkerWorktreeStorage({ directory, platformRoot, readContext: async () => { throw Error('unused'); } });
await storage.withExclusive(platformRoot, async () => {
  process.send?.('entered');
  await new Promise(() => {});
});
