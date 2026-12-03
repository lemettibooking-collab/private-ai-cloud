import assert from "node:assert/strict";
import { test } from "node:test";
const entry = await import(new URL("../lib/composition/owner-controller-pilot.ts", import.meta.url).href) as typeof import("../lib/composition/owner-controller-pilot");
const selection = "a".repeat(64), requestFingerprint = "b".repeat(64);
function form(action = "execute") { const f = new FormData(); f.set("action", action); f.set("selection", selection); if (action === "execute") { f.set("requestFingerprint", requestFingerprint); for (const k of ["transmission", "egress", ...entry.pilotAcknowledgements]) f.set(k, "on"); } return f; }
test("pilot envelope retains each explicit Owner financial acknowledgement and exact request", () => {
  const input = entry.ownerControllerPilotInput(form()); assert.ok(input?.action === "execute");
  assert.equal(input.requestFingerprint, requestFingerprint); assert.equal(input.transmission, true); assert.equal(input.egress, true);
  assert.ok(Object.values(input.acknowledgements).every(v => v === true));
});
for (const k of ["transmission", "egress", ...entry.pilotAcknowledgements]) test(`pilot rejects absent acknowledgement: ${k}`, () => {
  const f = form(); f.delete(k); assert.equal(entry.ownerControllerPilotInput(f), null);
});
test("pilot rejects arbitrary scope, duplicates, files and stale malformed fingerprints", () => {
  for (const k of ["model", "workspaceId", "projectId", "apiKey", "repositoryRoot", "method", "url"]) { const f = form(); f.set(k, "caller-value"); assert.equal(entry.ownerControllerPilotInput(f), null); }
  const f = form(); f.append("selection", selection); assert.equal(entry.ownerControllerPilotInput(f), null);
  const file = form(); file.set("selection", new Blob(["x"])); assert.equal(entry.ownerControllerPilotInput(file), null);
  const stale = form(); stale.set("requestFingerprint", "unknown"); assert.equal(entry.ownerControllerPilotInput(stale), null);
});
test("prepare/cleanup accept no implicit execution approvals; framework metadata is inert", () => {
  for (const action of ["prepare", "cleanup"]) { const f = form(action); f.set("$ACTION_ID_abc", ""); assert.equal(entry.ownerControllerPilotInput(f)?.action, action); f.set("transmission", "on"); assert.equal(entry.ownerControllerPilotInput(f), null); }
});

test("protected grant rejects FIFO immediately and never blocks the event loop", async () => {
  const { mkdtemp, chmod, rm } = await import("node:fs/promises");
  const { execFileSync, spawnSync } = await import("node:child_process");
  const { tmpdir } = await import("node:os"); const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "pac-pilot-grant-fifo-")); await chmod(dir, 0o700);
  try {
    execFileSync("mkfifo", ["-m", "600", join(dir, "controller-executor-pilot-grant.json")]);
    const moduleURL = new URL("../lib/composition/controller-pilot-grant-file.ts", import.meta.url).href;
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", `import { readControllerPilotGrant } from ${JSON.stringify(moduleURL)}; try { readControllerPilotGrant(process.argv[1]); process.exitCode=2; } catch { process.stdout.write('denied'); }`, dir], { timeout: 5000, encoding: "utf8" });
    assert.equal(result.error, undefined); assert.equal(result.status, 0); assert.equal(result.stdout, "denied");
  } finally { await rm(dir, { recursive: true, force: true }); }
});


test("pilot locale dictionaries expose the same exact financial acknowledgements and never affect authorization", async () => {
  const { controllerPilotCopy } = await import(new URL("../lib/i18n/controller-pilot-copy.ts", import.meta.url).href) as typeof import("../lib/i18n/controller-pilot-copy");
  assert.deepEqual(Object.keys(controllerPilotCopy.ru).sort(), Object.keys(controllerPilotCopy.en).sort());
  assert.deepEqual(Object.keys(controllerPilotCopy.ru.risks).sort(), entry.pilotAcknowledgements.slice().sort());
  assert.deepEqual(Object.keys(controllerPilotCopy.en.risks).sort(), entry.pilotAcknowledgements.slice().sort());
  assert.deepEqual(Object.keys(controllerPilotCopy.ru.states).sort(), Object.keys(controllerPilotCopy.en.states).sort());
});
