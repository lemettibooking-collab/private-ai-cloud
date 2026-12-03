import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, realpath, writeFile, rm, chmod, readFile, symlink, link } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
const pilot = await import(new URL("../lib/composition/controller-executor-pilot.ts", import.meta.url).href) as typeof import("../lib/composition/controller-executor-pilot");
const grant = "a".repeat(64), body = "approved canonical request", fp = createHash("sha256").update(body).digest("hex");
async function fixture(t: { after(f: () => Promise<void>): void }) {
  const root = await realpath(await mkdtemp(join(tmpdir(), "pac-controller-pilot-")));
  await chmod(root, 0o700); t.after(() => rm(root, { recursive: true, force: true }));
  const policy = { schemaVersion: 1, feature: "Development Agent Status Panel", grantFingerprint: grant, requestFingerprint: fp, createdAt: 1000, expiresAt: 2000 };
  const path = join(root, "controller-executor-pilot.json"); await writeFile(path, JSON.stringify(policy), { mode: 0o600 });
  let calls = 0, reads = 0;
  const make = (post?: () => Promise<Response>) => pilot.createControllerExecutorPilotIO({ directory: root, grantFingerprint: () => grant, clock: () => 1500,
    credential: () => { reads++; return "synthetic-only-not-a-real-key"; }, post: async () => { calls++; return post ? post() : new Response("fake"); } });
  const init = { method: "POST" as const, body, redirect: "error" as const, signal: new AbortController().signal, headers: {} };
  return { root, path, policy, make, init, counts: () => ({ calls, reads }) };
}
test("protected exact pilot seals once across instances before credentials and disables after POST", async t => {
  const f = await fixture(t), a = f.make(), b = f.make();
  assert.throws(() => a.credential(), /controller_pilot_unavailable/);
  const results = await Promise.all([a.preparePost({ requestFingerprint: fp }), b.preparePost({ requestFingerprint: fp })]);
  assert.equal(results.filter(Boolean).length, 1); const winner = results[0] ? a : b;
  const receipt = JSON.parse(await readFile(join(f.root, "controller-executor-pilot.used"), "utf8")); assert.equal(receipt.status, "disabled");
  assert.equal(winner.credential(), "synthetic-only-not-a-real-key");
  await winner.post("https://api.openai.com/v1/agents/sessions", f.init);
  assert.throws(() => winner.post("https://api.openai.com/v1/agents/sessions", f.init));
  assert.equal(await f.make().preparePost({ requestFingerprint: fp }), false); assert.deepEqual(f.counts(), { calls: 1, reads: 1 });
});
for (const kind of ["missing", "expired", "wrong-request", "wrong-grant", "extra-field", "permissions", "directory-mode", "symlink", "hardlink"] as const)
  test(`pilot rejects ${kind} without credentials or network`, async t => {
    const f = await fixture(t);
    if (kind === "missing") await rm(f.path);
    if (kind === "expired") await writeFile(f.path, JSON.stringify({ ...f.policy, expiresAt: 1400 }));
    if (kind === "wrong-request") await writeFile(f.path, JSON.stringify({ ...f.policy, requestFingerprint: "b".repeat(64) }));
    if (kind === "wrong-grant") await writeFile(f.path, JSON.stringify({ ...f.policy, grantFingerprint: "b".repeat(64) }));
    if (kind === "extra-field") await writeFile(f.path, JSON.stringify({ ...f.policy, enabled: true }));
    if (kind === "permissions") await chmod(f.path, 0o644);
    if (kind === "directory-mode") await chmod(f.root, 0o755);
    if (kind === "symlink") { await rm(f.path); await symlink("missing", f.path); }
    if (kind === "hardlink") await link(f.path, join(f.root, "other"));
    const io = f.make(); assert.equal(await io.preparePost({ requestFingerprint: fp }), false);
    assert.throws(() => io.credential()); assert.deepEqual(f.counts(), { calls: 0, reads: 0 });
  });
test("timeout never reopens pilot; another body or destination cannot use the prepared right", async t => {
  const f = await fixture(t), io = f.make(async () => { throw Error("synthetic timeout"); });
  assert.equal(await io.preparePost({ requestFingerprint: fp }), true);
  assert.throws(() => io.post("https://example.test/", f.init));
  assert.throws(() => io.post("https://api.openai.com/v1/agents/sessions", { ...f.init, body: "changed" }));
  await assert.rejects(io.post("https://api.openai.com/v1/agents/sessions", f.init));
  assert.throws(() => io.post("https://api.openai.com/v1/agents/sessions", f.init));
  assert.equal(await f.make().preparePost({ requestFingerprint: fp }), false); assert.equal(f.counts().calls, 1);
});
test("protected key is exact-grant bound, rejects unsafe permissions/links and never echoes private content", async t => {
  const f = await fixture(t), path = join(f.root, "controller-executor-pilot-key.json"), key = "synthetic-only-not-a-real-key";
  await writeFile(path, JSON.stringify({ schemaVersion: 1, grantFingerprint: grant, apiKey: key }), { mode: 0o600 });
  assert.equal(await pilot.readControllerExecutorPilotKey(f.root, grant), key);
  for (const bad of ["b".repeat(64), "invalid"]) await assert.rejects(pilot.readControllerExecutorPilotKey(f.root, bad), e => e instanceof Error && !e.message.includes(key));
  await chmod(path, 0o644); await assert.rejects(pilot.readControllerExecutorPilotKey(f.root, grant));
  await chmod(path, 0o600); await link(path, join(f.root, "key-copy")); await assert.rejects(pilot.readControllerExecutorPilotKey(f.root, grant));
});
