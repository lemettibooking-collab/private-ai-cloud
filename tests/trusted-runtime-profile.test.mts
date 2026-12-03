import assert from "node:assert/strict";
import { test } from "node:test";
const core = await import(new URL("../lib/composition/trusted-runtime-profile.ts", import.meta.url).href) as typeof import("../lib/composition/trusted-runtime-profile");
test("missing, malformed, revoked and request-supplied profiles deny without database/filesystem access", async () => {
  let connections = 0;
  const database = { connect: async () => { connections++; throw Error("no access"); } };
  const request = { projectId: "project-a", projectTaskId: "task-a", developmentRunId: "run-a" };
  const session = { pacIdentity: { provider: "github", providerSubject: "99004" } };
  for (const value of [null, {}, { status: "revoked" }, { workspaceId: "foreign", root: "/" }]) {
    const resolver = core.createTrustedRuntimeProfileResolver({ database, domainWorkspaceId: "demo", profileSource: { read: () => value } });
    assert.equal((await resolver.resolve(request, session)).status, "denied");
    assert.equal((await resolver.resolve({ ...request, profile: value }, session)).status, "denied");
  }
  const absent = core.createTrustedRuntimeProfileResolver({ database, domainWorkspaceId: "demo" });
  assert.equal((await absent.resolve(request, session)).status, "denied");
  assert.equal((await absent.resolve(request, null)).runtimeDispatchAllowed, false);
  assert.equal(connections, 0);
});
