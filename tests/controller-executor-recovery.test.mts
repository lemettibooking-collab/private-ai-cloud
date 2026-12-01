import assert from "node:assert/strict";
import { test } from "node:test";
const recoveryCore = await import(new URL("../lib/composition/controller-executor-recovery.ts", import.meta.url).href) as typeof import("../lib/composition/controller-executor-recovery");
function root() {
  let reads = 0, gets = 0, credentials = 0;
  const runtime = recoveryCore.createControllerExecutorRecovery({ database: { async connect() { reads++; throw Error("must not connect"); } }, domainWorkspaceId: "synthetic",
    storageDirectory: "/tmp/unconfigured-recovery-records", sandboxRoot: "/tmp/unconfigured-recovery-worktree" },
  { get: async () => { gets++; throw Error("must not get"); }, credential: () => { credentials++; throw Error("must not read credential"); } });
  return { runtime, counts: () => [reads, gets, credentials] };
}
test("recovery factory exposes only limited observation authority; no execution/admission surface", () => {
  const f = root(); assert.deepEqual(Object.keys(f.runtime).sort(), ["authorizeRecovery", "inspectRecovery", "recover", "revokeRecovery", "runtimeDispatchAllowed"]);
  assert.equal(f.runtime.runtimeDispatchAllowed, false);
});
for (const method of ["inspectRecovery", "authorizeRecovery", "recover", "revokeRecovery"] as const) test(`unauthenticated ${method} denies before raw reads/credential/provider access`, async () => {
  const f = root(); assert.equal((await f.runtime[method]({}, {})).status, "blocked"); assert.deepEqual(f.counts(), [0, 0, 0]);
});
