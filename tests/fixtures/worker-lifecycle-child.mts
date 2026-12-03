import { readFile } from "node:fs/promises";
const postgres = await import(new URL("../../lib/db/postgres.ts", import.meta.url).href) as typeof import("../../lib/db/postgres");
const lifecycle = await import(new URL("../../lib/composition/single-worker-lifecycle.ts", import.meta.url).href) as typeof import("../../lib/composition/single-worker-lifecycle");
const d = JSON.parse(await readFile(process.argv[2], "utf8")); // Protected synthetic fixture, never production configuration.
const database = postgres.createWorkflowRuntimePostgresDatabase({ connectionString: d.url, maxConnections: 2 });
try {
  const f = await lifecycle.createSingleWorkerLifecycle({ database, domainWorkspaceId: d.domain, profileSource: { read: () => d.profile }, storageDirectory: d.storageDirectory, sandboxRoot: d.sandboxRoot });
  process.send?.("ready");
  await new Promise<void>(resolve => process.once("message", () => resolve()));
  const result = await f.claim({ projectId: d.profile.projectId, projectTaskId: d.profile.projectTaskId, developmentRunId: d.profile.developmentRunId, commandId: process.argv[3] }, d.session);
  process.stdout.write(JSON.stringify(result));
} catch { process.exitCode = 1; process.stdout.write(JSON.stringify({ status: "child_error" })); }
finally { await database.close(); process.disconnect?.(); }
