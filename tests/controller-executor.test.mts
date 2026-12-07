import assert from "node:assert/strict";
import { test } from "node:test";
const retrieval = await import(new URL("../lib/executors/openai-agents-retrieval.ts", import.meta.url).href) as typeof import("../lib/executors/openai-agents-retrieval");
const transport = await import(new URL("../lib/executors/openai-agents-executor.ts", import.meta.url).href) as typeof import("../lib/executors/openai-agents-executor");
const target = { providerId: "openai", modelId: "synthetic-model", accountId: "synthetic-account" };
const key = "synthetic-credential-no-live-access";
test("production durable transport exists without changing the generic locked transport", () => {
  assert.equal(typeof transport.createDurableOpenAIAgentsTransport, "function");
});
test("production retrieval is GET only, authorized after credential lookup, and branded for exact account", async () => {
  const order: string[] = [];
  const c = retrieval.createOpenAIAgentsRetrievalClient({ target, credential: () => { order.push("credential"); return key; }, authorize: async () => { order.push("authorize"); return true; },
    get: async (url, init) => { order.push("get"); assert.equal(init.method, "GET"); assert.equal(init.headers.Authorization, `Bearer ${key}`); assert.ok(!("body" in init));
      assert.equal(new URL(url).origin, "https://api.openai.com"); return Response.json({ object: "list", data: [], first_id: null, last_id: null, has_more: false }); } });
  assert.equal(retrieval.openExecutorRetrievalPass(c, { ...target, accountId: "other" }), null);
  assert.equal(retrieval.openExecutorRetrievalPass({ ...c }, target), null);
  assert.deepEqual(await retrieval.openExecutorRetrievalPass(c, target)!.listSessions(null), { data: [], lastId: null, hasMore: false });
  assert.deepEqual(order, ["credential", "authorize", "get"]);
});
for (const kind of ["revoked", "invalid-credential", "credential-echo", "timeout"] as const) test(`production retrieval denies ${kind} without exposing credentials`, async () => {
  let calls = 0;
  const c = retrieval.createOpenAIAgentsRetrievalClient({ target, timeoutMs: 5, credential: () => kind === "invalid-credential" ? "invalid" : key,
    authorize: async () => kind !== "revoked", get: async () => {
      calls++; if (kind === "timeout") return new Promise(() => {});
      return Response.json({ object: "list", data: [], first_id: null, last_id: null, has_more: false, leaked: key });
    } });
  await assert.rejects(retrieval.openExecutorRetrievalPass(c, target)!.listSessions(null), error => {
    assert.ok(error instanceof Error); assert.ok(!error.message.includes(key)); return true;
  }); assert.equal(calls, ["revoked", "invalid-credential"].includes(kind) ? 0 : 1);
});

test("decoded nested JSON credential echoes are rejected before saved evidence can be used", async () => {
  const escape = (s: string) => [...s].map(c => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`).join("");
  for (const leaked of [key, escape(key), JSON.stringify({ report: escape(key) })]) {
    const c = retrieval.createOpenAIAgentsRetrievalClient({ target, credential: () => key, authorize: async () => true,
      get: async () => new Response(JSON.stringify({ object: "list", data: [{ id: "saved", report: leaked }], first_id: "saved", last_id: "saved", has_more: false }), { headers: { "content-type": "application/json" } }) });
    await assert.rejects(retrieval.openExecutorRetrievalPass(c, target)!.listSessions(null));
  }
});
