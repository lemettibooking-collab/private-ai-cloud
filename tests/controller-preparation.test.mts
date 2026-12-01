import assert from "node:assert/strict";
import { test } from "node:test";
const core = await import(new URL("../lib/composition/controller-preparation.ts", import.meta.url).href) as typeof import("../lib/composition/controller-preparation");
test("missing/forged preparation grant or session denies without database, filesystem or external access", async () => {
  let reads = 0;
  const database = { connect: async () => { reads++; throw Error("must not connect"); } };
  const request = { projectId: "project-a", taskId: "task-a" }, session = { pacIdentity: { provider: "github", providerSubject: "99201" } };
  for (const grant of [null, {}, { status: "approved" }, { schemaVersion: 1, status: "active", workspaceId: "demo", approved: true }]) {
    const r = core.createControllerPreparationRuntime({ database, domainWorkspaceId: "demo", grantSource: { read: () => grant }, storageDirectory: "/nonexistent/no-grants", sandboxRoot: "/nonexistent/no-grants-root" });
    assert.equal((await r.inspect(request, session)).status, "blocked");
    assert.equal((await r.advanceController({ ...request, commandId: "one", expectedVersion: 1, expectedControllerRevision: 0 }, session)).status, "blocked");
    assert.equal((await r.prepareExecution({ ...request, developmentRunId: "run-a", commandId: "one" }, session)).status, "blocked");
    assert.equal((await r.inspect(request, null)).status, "blocked");
    for (const method of ["invoke", "start", "commitProviderStart", "reserve", "publish", "createExecutorFence", "armStart"]) assert.equal(Object.hasOwn(r, method), false);
    assert.equal(r.runtimeDispatchAllowed, false);
  }
  assert.equal(reads, 0);
});
