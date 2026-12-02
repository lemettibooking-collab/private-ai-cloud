import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
// @ts-expect-error Direct Node TypeScript requires extension.
import { withDevelopmentRun, initialAttempt } from "./fixtures/executor-attempt.mts";
const adapter = await import(new URL("../lib/contracts/executor-adapter.ts", import.meta.url).href) as typeof import("../lib/contracts/executor-adapter");
const request = await import(new URL("../lib/executors/openai-agents-request.ts", import.meta.url).href) as typeof import("../lib/executors/openai-agents-request");
const authority = await import(new URL("../lib/executors/executor-current-authority.ts", import.meta.url).href) as typeof import("../lib/executors/executor-current-authority");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const reads = ["app/roadmap/page.tsx", "components/domain/roadmap-owner-view.tsx", "lib/i18n/roadmap-content.ts", "components/ui/section-card.tsx", "components/ui/status-badge.tsx", "lib/i18n/locale.ts", "components/domain/owner-console/owner-state.tsx", "components/domain/owner-console/format.ts"];
const writes = ["app/roadmap/page.tsx", "components/domain/development-agent-status-panel.tsx", "lib/development/development-agent-status-view.ts", "lib/i18n/development-agent-status-copy.ts", "tests/development-agent-status-view.test.mts"];
function config(readContextPaths: unknown = reads) {
  return withDevelopmentRun({ identity: { id: "openai-agents", version: "v1" }, capabilities: { tasks: ["coding"], modes: ["patch_proposal"], artifacts: ["patch", "report"] },
    repository: { id: "repo-a", baseline: "a".repeat(40) }, readContextPaths,
    admission: { taskId: "task-a", completedTaskIds: [] as string[], activeTaskIds: [] as string[], repositoryAllowlist: writes, taskOwnerApprovalGranted: true,
      plan: { id: "plan-a", title: "Pilot", goal: "Read independently, propose only five targets", status: "approved", tasks: [{ id: "task-a", sequence: 1, title: "Status", goal: "Truthful status panel", scope: ["Presentation"], nonGoals: ["No dispatch"], allowedPaths: writes,
        acceptanceCriteria: ["Keep scopes separate"], verificationCommands: ["npm test"], dependencyIds: [] as string[], riskLevel: "low", priority: "P1", requiresOwnerApproval: true }] } } });
}
const invocation = { schemaVersion: 1, invocationId: "invocation-a", identity: config().identity, planId: "plan-a", taskId: "task-a", repository: config().repository, capability: "coding", mode: "patch_proposal", attempt: initialAttempt() };
const target = { providerId: "openai" as const, modelId: "explicit-test-model", accountId: "account-a" };
function configured(c: unknown = config()) { const d = adapter.createExecutorAdapterContract(c); assert.equal(d.verdict, "allow"); assert.ok(d.adapter); return d.adapter; }
function prepared(c: unknown = config()) { const a = configured(c), d = a.validateInvocation(invocation); assert.ok(d.normalizedInvocation); return { a, i: d.normalizedInvocation }; }
const files = await Promise.all(reads.map(async path => ({ path, content: await readFile(new URL("../" + path, import.meta.url), "utf8") })));
function canonical(i = prepared().i, context: unknown = { files }) { return request.createOpenAIAgentsCanonicalRequest(i, context, target, 10000, "workspace-a"); }
function result(path: string) { const content = "Safe proposed content\n", report = "Unverified proposal only"; return { schemaVersion: 1, identity: invocation.identity, invocationId: invocation.invocationId, status: "succeeded", failureCode: null,
  changes: [{ path, operation: "modify", content, sha256: hash(content) }], report: { content: report, sha256: hash(report) } }; }
test("eight actual pilot blobs are independent of exactly five writable targets and canonically bound", () => {
  const { i } = prepared(), r = canonical(i), payload = JSON.parse(JSON.parse(r.body).input);
  assert.equal(files.reduce((n, f) => n + Buffer.byteLength(f.content), 0), 19483);
  assert.deepEqual(i.allowedPaths, [...writes].sort()); assert.deepEqual(i.readContextPaths, [...reads].sort());
  assert.deepEqual(payload.allowedPaths, [...writes].sort()); assert.deepEqual(payload.readContextPaths, [...reads].sort()); assert.equal(payload.context.files.length, 8);
  assert.equal(r.requestFingerprint, hash(r.body)); assert.equal(canonical(prepared(structuredClone(config())).i).body, r.body);
  assert.equal(i.invocationAuthorized, false);
});
test("all five write targets admitted; every independent read-only reference and nested file path denied", () => {
  const { a, i } = prepared();
  for (const path of writes) assert.equal(a.evaluateResult(i, result(path)).verdict, "allow", path);
  for (const path of [...reads.filter(p => !writes.includes(p)), writes[0] + "/child.ts", "lib/db/postgres.ts", "../escape.ts", ".env.local"]) assert.equal(a.evaluateResult(i, result(path)).verdict, "deny", path);
});
test("unknown/missing/duplicate/nested context paths and injected caller scopes deny", () => {
  const { i, a } = prepared();
  for (const context of [{ files: files.slice(1) }, { files: [...files.slice(1), files[1]] }, { files: [{ ...files[0], path: reads[0] + "/child.ts" }, ...files.slice(1)] }, { files: [{ path: "lib/db/postgres.ts", content: "unapproved" }, ...files.slice(1)] }, { files, readContextPaths: reads }, { files, writePaths: [...writes, reads[1]] }]) assert.throws(() => canonical(i, context));
  for (const field of ["readContextPaths", "writePaths", "allowedPaths"]) assert.equal(a.validateInvocation({ ...invocation, [field]: reads }).verdict, "deny");
  assert.equal(a.evaluateResult({ ...i, allowedPaths: [...writes, reads[1]] }, result(reads[1])).verdict, "deny");
});
for (const scope of [[], undefined, [...reads, reads[0]], [...reads, "src/ninth.ts"], ["../escape"], [".env.local"], ["node_modules/next/index.js"], ["package.json"], ["src/*"], ["/etc/passwd"]]) test("invalid explicit read scope denies " + JSON.stringify(scope), () => {
  const c = config(); Object.defineProperty(c, "readContextPaths", { value: scope, enumerable: true }); assert.equal(adapter.createExecutorAdapterContract(c).verdict, "deny");
});
test("read scope accessors are rejected without evaluation", () => { let calls = 0; const c = config(); Object.defineProperty(c, "readContextPaths", { get() { calls++; return reads; }, enumerable: true }); assert.equal(adapter.createExecutorAdapterContract(c).verdict, "deny"); assert.equal(calls, 0); });
test("8192-byte file and32768-byte aggregate limits are preserved", () => {
  const { i } = prepared(); const bounded = files.map((f, n) => ({ path: f.path, content: n < 4 ? "x".repeat(8192) : "" })); canonical(i, { files: bounded });
  assert.throws(() => canonical(i, { files: bounded.map((f, n) => n === 0 ? { ...f, content: "x".repeat(8193) } : f) }));
  assert.throws(() => canonical(i, { files: bounded.map((f, n) => n === 4 ? { ...f, content: "x" } : f) }));
});
test("read scopes bind both durable authority domains and canonical request/replay fingerprints", () => {
  const a = config(), b = config(reads.slice(1)); const fa = authority.deriveExecutorAuthorityFacts(a), fb = authority.deriveExecutorAuthorityFacts(b);
  assert.notEqual(fa.admissionFingerprint, fb.admissionFingerprint); assert.notEqual(fa.admissionScopeFingerprint, fb.admissionScopeFingerprint);
  const first = canonical(prepared(a).i), next = canonical(prepared(b).i, { files: files.slice(1) }); assert.notEqual(first.requestFingerprint, next.requestFingerprint); assert.notEqual(first.correlationFingerprint, next.correlationFingerprint);
  assert.deepEqual(prepared(a).i.allowedPaths, prepared(b).i.allowedPaths);
});
