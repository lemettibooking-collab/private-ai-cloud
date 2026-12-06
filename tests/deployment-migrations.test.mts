import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { WorkflowRuntimeDatabase } from "../lib/db/workflow-runtime-store";
const m = await import(new URL("../lib/deployment/migrations.ts", import.meta.url).href) as typeof import("../lib/deployment/migrations");

test("migration gate sorts contiguous files, captures immutable full-file checksums", async t => {
  const dir = await mkdtemp(join(tmpdir(), "pac-migrations-unit-")); t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, "0002_second.sql"), "begin; select 2; commit;");
  await writeFile(join(dir, "0001_first.sql"), "select 1;");
  const a = await m.readDeploymentMigrations(dir), b = await m.readDeploymentMigrations(dir);
  assert.deepEqual(a, b); assert.ok(Object.isFrozen(a) && a.every(Object.isFrozen));
  assert.deepEqual(a.map(s => s.name), ["0001_first.sql", "0002_second.sql"]);
  assert.notEqual(a[0].checksum, a[1].checksum);
});
test("migration lexer preserves SQL dollar bodies, escaped quotes, regex and nested comments", () => {
  assert.equal(m.migrationBody("-- before\nbegin; do $body$ begin perform ';commit;'; end $body$; /* x /*nested*/ y */ select 'it''s;ok', '\\.'; commit;--after"), "do $body$ begin perform ';commit;'; end $body$;\nselect 'it''s;ok', '\\.';");
});
test("migration lexer rejects unmatched or internal transaction/session control", () => {
  for (const sql of ["", "begin; select 1;", "select 1;commit;select 2;", "begin;begin;select 1;commit;", "do $$unterminated", "select 'unterminated", "/*unclosed", "set search_path=evil;select 1;", "select E'escape\\'; commit;", "select U&'foo';", "begin;rollback;commit;"]) assert.throws(() => m.migrationBody(sql), /migration_gate_denied/u, sql);
});
test("migration loader rejects gaps, unknown files, symlinks, oversized SQL before DB connection", async t => {
  const dir = await mkdtemp(join(tmpdir(), "pac-migrations-invalid-")); t.after(() => rm(dir, { recursive: true, force: true }));
  let connects = 0;
  const db = { connect: async () => { connects++; throw new Error("secret URL"); } };
  for (const [name, sql] of [["0002_gap.sql", "select 1;"], ["unexpected.txt", "select 1;"], ["0001_big.sql", " ".repeat(4 * 1024 * 1024 + 1)]]) {
    await writeFile(join(dir, name), sql); await assert.rejects(m.applyDeploymentMigrations(db, dir), /^Error: migration_gate_denied$/u); await rm(join(dir, name));
  }
  const target = join(dir, "target"); await writeFile(target, "select 1;"); await symlink(target, join(dir, "0001_link.sql"));
  await assert.rejects(m.applyDeploymentMigrations(db, dir), /migration_gate_denied/u); assert.equal(connects, 0);
});
test("real migration inventory parses, is contiguous and never loads seeds", async () => {
  const files = await m.readDeploymentMigrations(fileURLToPath(new URL("../db/migrations/", import.meta.url)));
  assert.equal(files.length, 31); assert.equal(files[21]?.name, "0022_openai_api_cost_reservations.sql"); assert.equal(files[22]?.name, "0023_project_repository_knowledge_versions.sql"); assert.equal(files[23]?.name, "0024_project_planning_drafts.sql"); assert.equal(files[24]?.name, "0025_project_planning_generation.sql"); assert.equal(files[25]?.name, "0026_project_planning_api_reservations.sql"); assert.equal(files[26]?.name, "0027_project_planning_api_cost_evidence.sql"); assert.equal(files[27]?.name, "0028_project_planning_generated_drafts.sql"); assert.equal(files[28]?.name, "0029_project_planning_numeric_normalization.sql"); assert.equal(files.at(-1)?.name, "0030a_run_attachment_history_integrity.sql");
});
test("migration failure/unknown ACK is sanitized and destroys the connection, no automatic retry", async t => {
  const dir = await mkdtemp(join(tmpdir(), "pac-migrations-ack-")); t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, "0001_first.sql"), "select 7;");
  for (const at of ["begin", "commit", "select 7"]) {
    let destroyed: boolean | undefined, connects = 0; const queries: string[] = [];
    const db = { async connect() { connects++; return { async query(sql: string) {
      queries.push(sql);
      if (sql.includes(at)) throw Error("credential-and-raw-SQL");
      if (sql.includes("pg_get_constraintdef")) return { rows: [{ definition: "CHECK ((name ~ '^[0-9]{4}_[a-z0-9_]+[.]sql$'::text))" }], rowCount: 1 };
      if (sql.includes("server_version_num")) return { rows: [{ version: 160015, strings: "on" }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    }, release(d: boolean) { destroyed = d; } }; } } as unknown as WorkflowRuntimeDatabase;
    await assert.rejects(m.applyDeploymentMigrations(db, dir), /^Error: migration_gate_denied$/u);
    assert.equal(connects, 1); assert.equal(destroyed, true);
    if (at === "select 7") assert.ok(queries.some(q => q.includes("rollback")));
  }
});

test('exact0030a allocation rejects unauthorized suffixes, missing correction and numeric gaps',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'pac-correction-order-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 for(let n=1;n<=30;n++)await writeFile(join(dir,String(n).padStart(4,'0')+'_base.sql'),'select 1;');
 await assert.rejects(m.readDeploymentMigrations(dir),/migration_gate_denied/);
 for(const bad of ['0030b_extra.sql','0030a_wrong.sql']){await writeFile(join(dir,bad),'select 1;');await assert.rejects(m.readDeploymentMigrations(dir),/migration_gate_denied/);await rm(join(dir,bad));}
 await writeFile(join(dir,'0030a_run_attachment_history_integrity.sql'),'select 1;');assert.equal((await m.readDeploymentMigrations(dir)).length,31);
 await writeFile(join(dir,'0032_gap.sql'),'select 1;');await assert.rejects(m.readDeploymentMigrations(dir),/migration_gate_denied/);await rm(join(dir,'0032_gap.sql'));
 await writeFile(join(dir,'0031_next.sql'),'select 1;');assert.equal((await m.readDeploymentMigrations(dir)).length,32);
 await rm(join(dir,'0030a_run_attachment_history_integrity.sql'));await assert.rejects(m.readDeploymentMigrations(dir),/migration_gate_denied/);
});
