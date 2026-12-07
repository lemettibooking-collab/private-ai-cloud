import assert from "node:assert/strict";
import { test } from "node:test";
const core = await import(new URL("../lib/composition/trusted-development-preparation.ts", import.meta.url).href) as typeof import("../lib/composition/trusted-development-preparation");
const profile = () => ({ ownerId: "00000000-0000-4000-8000-000000000001", projectId: "project-a", repositoryId: "repo-a", repositoryUrl: "https://github.com/pac/example", repositoryRevision: 0, baseline: "a".repeat(40), allowedPaths: ["src"] });
const request = () => ({ projectId: "project-a", projectTaskId: "task-a", developmentTaskId: "step-1", planId: "plan-a", planRevision: 1, planFingerprint: "b".repeat(64), taskVersion: 1, controllerRevision: 1 });
test("preflight rejects forged authority, foreign project and getters before any database access", async () => {
  let reads = 0;
  const database = { connect: async () => { reads++; throw Error("must not connect"); } };
  const p = profile(), service = core.createTrustedDevelopmentPreparation({ database, domainWorkspaceId: "demo", profile: p });
  p.allowedPaths.push("secrets");
  for (const input of [{ ...request(), repository: { id: "forged" } }, { ...request(), projectId: "project-b" }, { ...request(), workspaceId: "foreign" }, { ...request(), baseline: "main" }]) {
    assert.equal((await service.prepare(input, null)).status, "unavailable");
  }
  let invoked = false;
  const input = request(); Object.defineProperty(input, "projectId", { get() { invoked = true; return "project-a"; } });
  assert.equal((await service.prepare(input, null)).status, "unavailable");
  assert.equal(invoked, false); assert.equal(reads, 0);
  assert.equal((await service.prepare(request(), null)).runtimeDispatchAllowed, false);
  assert.equal(reads, 0);
});
test("protected profile refuses refs, secret paths, traversal and empty grants", () => {
  const database = { connect: async () => { throw Error("unused"); } };
  for (const patch of [{ baseline: "main" }, { allowedPaths: [] }, { allowedPaths: ["../other"] }, { allowedPaths: [".env"] }, { allowedPaths: [".ssh"] }, { repositoryUrl: "https://evil.test/pac/example" }]) {
    assert.throws(() => core.createTrustedDevelopmentPreparation({ database, domainWorkspaceId: "demo", profile: { ...profile(), ...patch } }));
  }
});
