import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Direct Node TypeScript requires extension.
import { fakeEvents, identityTransport } from "./fixtures/executor-provider-identity.mts";

test("documented session defaults and SSE obfuscation are metadata, never new execution authority", async () => {
  const events = JSON.parse(JSON.stringify(fakeEvents("current-protocol")));
  const session = events[0].session;
  Object.assign(session, { access_programs: { cyber: "standard" }, prompt_cache_options: { ttl: "30m" }, review: "none" });
  Object.assign(session.agent, { compaction: { async: false }, experimental: { time_awareness: false } });
  for (const event of events) event.obfuscation = "Abc123";
  events[2].turn.prompt_cache_options = { ttl: "30m" };
  const observer = { beforeTransmission: async () => true, observe: async () => true, uncertain: async () => {} };
  const f = identityTransport("current-protocol", observer, "test-only", events);
  const result = await f.invoke();
  assert.equal(result.verdict, "allow"); assert.equal(result.normalizedResult?.status, "succeeded"); assert.equal(f.calls(), 1);
});
for (const kind of ["obfuscation-type", "review", "access-program", "async-compaction", "unknown-field", "extra-tool"] as const)
  test(`documented metadata compatibility never admits ${kind}`, async () => {
    const events = JSON.parse(JSON.stringify(fakeEvents("metadata-deny-" + kind)));
    if (kind === "obfuscation-type") events[0].obfuscation = {};
    if (kind === "review") events[0].session.review = "auto_review";
    if (kind === "access-program") events[0].session.access_programs = { cyber: "daybreak_red" };
    if (kind === "async-compaction") events[0].session.agent.compaction = { async: true };
    if (kind === "unknown-field") events[0].session.unreviewed = true;
    if (kind === "extra-tool") events[0].session.agent.tools.push({ type: "web_search" });
    const f = identityTransport("metadata-deny-" + kind, { beforeTransmission: async () => true, observe: async () => true, uncertain: async () => {} }, "test-only", events);
    const result = await f.invoke(); assert.equal(result.verdict, "deny"); assert.equal(result.normalizedResult, null); assert.equal(f.calls(), 1);
  });
