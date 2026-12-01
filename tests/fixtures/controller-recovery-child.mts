import { readFile } from "node:fs/promises";
const postgres = await import(new URL("../../lib/db/postgres.ts", import.meta.url).href) as typeof import("../../lib/db/postgres");
const recovery = await import(new URL("../../lib/composition/controller-executor-recovery.ts", import.meta.url).href) as typeof import("../../lib/composition/controller-executor-recovery");
const d = JSON.parse(await readFile(process.argv[2], "utf8")); // Protected synthetic fixture outside all execution roots.
const database = postgres.createWorkflowRuntimePostgresDatabase({ connectionString: d.url, maxConnections: 2 }); let gets = 0;
try {
  const root = recovery.createControllerExecutorRecovery({ database, domainWorkspaceId: d.domain, grantSource: { read: () => d.grant }, storageDirectory: d.storageDirectory, sandboxRoot: d.sandboxRoot },
    { credential: () => "synthetic-only-recovery-credential", get: async (url, init) => {
      gets++; if (init.method !== "GET" || "body" in init) throw Error("read_only_boundary");
      const value = d.responses[new URL(url).pathname]; if (!value) throw Error("unexpected_retrieval"); return Response.json(value);
    } });
  const result = await root.recover(d.request, d.session); process.stdout.write(JSON.stringify({ result, gets }));
} catch { process.exitCode = 1; process.stdout.write(JSON.stringify({ status: "child_error" })); }
finally { await database.close(); }
