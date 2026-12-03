import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Direct Node TypeScript requires extension.
import { memoryReconciler } from "./fixtures/executor-provider-reconciliation.mts";

test("documented session/turn metadata remains GET-only reconcilable without changing request fingerprints", async () => {
  const f = memoryReconciler();
  Object.assign(f.state.session, { access_programs: { cyber: "standard" }, prompt_cache_options: { ttl: "30m" }, review: "none" });
  Object.assign(f.state.session.agent, { compaction: { async: false }, experimental: { time_awareness: false } });
  Object.assign(f.state.turn, { prompt_cache_options: { ttl: "30m" } });
  const result = await f.reconciler.reconcile(f.raw);
  assert.equal(result.status, "settled"); assert.equal(result.providerMutationAllowed, false);
  assert.equal(result.automaticRetryAllowed, false); assert.ok(f.state.calls.every(c => c.method === "GET"));
});
test("recovery metadata projection cannot admit extra tools or different identity", async () => {
  const f = memoryReconciler();
  Object.assign(f.state.session, { review: "none", prompt_cache_options: { ttl: "30m" } });
  f.state.session.agent.tools.push({ type: "web_search" } as unknown as typeof f.state.session.agent.tools[number]);
  const result = await f.reconciler.reconcile(f.raw);
  assert.equal(result.status, "unavailable"); assert.equal(f.facts().releases, 0);
  assert.equal(result.providerMutationAllowed, false); assert.ok(f.state.calls.every(c => c.method === "GET"));
});
