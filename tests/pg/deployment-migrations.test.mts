import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import test, { type TestContext } from "node:test";
import type { WorkflowRuntimeDatabase } from "../../lib/db/workflow-runtime-store";
const live = await import(new URL("./helpers/live-pg.ts", import.meta.url).href) as typeof import("./helpers/live-pg");
const m = await import(new URL("../../lib/deployment/migrations.ts", import.meta.url).href) as typeof import("../../lib/deployment/migrations");
const pg = await import(new URL("../../lib/db/postgres.ts", import.meta.url).href) as typeof import("../../lib/db/postgres");
const health = await import(new URL("../../lib/deployment/health.ts", import.meta.url).href) as typeof import("../../lib/deployment/health");
const inventory = fileURLToPath(new URL("../../db/migrations/", import.meta.url));

async function fixture(t: TestContext) {
  // Uses the existing opt-in/loopback guard, but deliberately creates an EMPTY database.
  const maintenance = live.adminClient(live.databaseUrl("postgres")); await maintenance.connect();
  const name = `aipc_pgtest_migration_${process.pid}_${randomBytes(5).toString("hex")}`;
  await maintenance.query(`create database "${name}"`);
  const url = live.databaseUrl(name), admin = live.adminClient(url); await admin.connect();
  const db = pg.createWorkflowRuntimePostgresDatabase({ connectionString: url, maxConnections: 1 });
  t.after(async () => { await db.close(); await admin.end(); await maintenance.query(`drop database "${name}" with (force)`); await maintenance.end(); });
  return { db, admin, url };
}
async function directory(t: TestContext, files: Record<string, string>) {
  const dir = await mkdtemp(join(tmpdir(), "pac-migrations-pg-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const [name, sql] of Object.entries(files)) await writeFile(join(dir, name), sql);
  return dir;
}
const tableCount = async (admin: ReturnType<typeof live.adminClient>, name: string) =>
  (await admin.query("select count(*)::int as n from pg_tables where schemaname='public' and tablename=$1", [name])).rows[0].n;

test("migration PG: full real 0001–0030 applied once, no seed, checksummed replay and readiness", async t => {
  const { db, admin } = await fixture(t);
  assert.deepEqual(await m.applyDeploymentMigrations(db, inventory), { applied: 31, total: 31 });
  const rows = (await admin.query("select name,checksum from pac_schema_migrations order by name")).rows;
  assert.equal(rows.length, 31);
  assert.equal(rows[24].name, "0025_project_planning_generation.sql");
  assert.equal(rows[25].name, "0026_project_planning_api_reservations.sql");
  assert.equal(rows[26].name, "0027_project_planning_api_cost_evidence.sql");
  assert.deepEqual(rows, (await m.readDeploymentMigrations(inventory)).map(({ name, checksum }) => ({ name, checksum })));
  assert.equal((await admin.query("select count(*)::int as n from workspaces")).rows[0].n, 0);
  assert.deepEqual(await m.applyDeploymentMigrations(db, inventory), { applied: 0, total: 31 });
  assert.equal(await health.databaseIsReady(db), true);
});
test("migration PG: checksum drift blocks before later SQL, original history retained", async t => {
  const { db, admin } = await fixture(t), dir = await directory(t, { "0001_a.sql": "create table first_table(n int);" });
  await m.applyDeploymentMigrations(db, dir);
  const before = (await admin.query("select * from pac_schema_migrations")).rows;
  await writeFile(join(dir, "0001_a.sql"), "create table first_table(n int); -- drift");
  await writeFile(join(dir, "0002_b.sql"), "create table forbidden_later(n int);");
  await assert.rejects(m.applyDeploymentMigrations(db, dir), /^Error: migration_gate_denied$/u);
  assert.deepEqual((await admin.query("select * from pac_schema_migrations")).rows, before);
  assert.equal(await tableCount(admin, "forbidden_later"), 0);
});
test("migration PG: failure is atomic, later SQL not applied, retry requires corrected trusted file", async t => {
  const { db, admin } = await fixture(t), dir = await directory(t, {
    "0001_a.sql": "begin; create table first_table(n int); commit;",
    "0002_b.sql": "select * from absent_table;",
    "0003_c.sql": "create table forbidden_later(n int);"
  });
  await assert.rejects(m.applyDeploymentMigrations(db, dir), /^Error: migration_gate_denied$/u);
  for (const table of ["first_table", "forbidden_later", "pac_schema_migrations"]) assert.equal(await tableCount(admin, table), 0);
  await writeFile(join(dir, "0002_b.sql"), "insert into first_table values(7);");
  assert.deepEqual(await m.applyDeploymentMigrations(db, dir), { applied: 3, total: 3 });
  assert.equal((await admin.query("select n from first_table")).rows[0].n, 7);
});
test("migration PG: failed append preserves prior committed migration, no history for failure", async t => {
  const { db, admin } = await fixture(t), dir = await directory(t, { "0001_a.sql": "create table first_table(n int);" });
  await m.applyDeploymentMigrations(db, dir);
  await writeFile(join(dir, "0002_b.sql"), "insert into first_table values(9); select * from missing_table;");
  await writeFile(join(dir, "0003_c.sql"), "create table forbidden_later(n int);");
  await assert.rejects(m.applyDeploymentMigrations(db, dir), /migration_gate_denied/u);
  assert.equal((await admin.query("select count(*)::int as n from first_table")).rows[0].n, 0);
  assert.equal((await admin.query("select count(*)::int as n from pac_schema_migrations")).rows[0].n, 1);
  assert.equal(await tableCount(admin, "forbidden_later"), 0);
});
test("migration PG: simultaneous migrators serialize; loser fails closed without applying", async t => {
  const { db, admin, url } = await fixture(t), dir = await directory(t, { "0001_a.sql": "create table first_table(n int);" });
  await m.applyDeploymentMigrations(db, dir);
  await writeFile(join(dir, "0002_b.sql"), "insert into first_table values(1);");
  let locked!: () => void, resume!: () => void;
  const lockReached = new Promise<void>(r => { locked = r; }), released = new Promise<void>(r => { resume = r; });
  // Pause the real PG transaction immediately after its metadata lock is acknowledged.
  const pausing: WorkflowRuntimeDatabase = { async connect() {
    const c = await db.connect(); return { release: d => c.release(d), async query<Row extends Record<string, unknown> = Record<string, unknown>>(text: string, values?: readonly unknown[]) {
      const result = await c.query<Row>(text, values);
      if (text.startsWith("lock table")) { locked(); await released; }
      return result;
    } };
  } };
  const other = pg.createWorkflowRuntimePostgresDatabase({ connectionString: url, maxConnections: 1 });
  const a = m.applyDeploymentMigrations(pausing, dir);
  try {
    await lockReached;
    await assert.rejects(m.applyDeploymentMigrations(other, dir), /migration_gate_denied/u);
    assert.equal((await admin.query("select count(*)::int as n from first_table")).rows[0].n, 0);
  } finally { resume(); await a; await other.close(); }
  assert.equal((await admin.query("select count(*)::int as n from first_table")).rows[0].n, 1);
  assert.deepEqual(await m.applyDeploymentMigrations(db, dir), { applied: 0, total: 2 });
});
test("migration PG: concurrent fresh bootstrap cannot apply any migration twice", async t => {
  const { db, admin, url } = await fixture(t), dir = await directory(t, { "0001_a.sql": "create table first_table(n int); insert into first_table values(1);" });
  const other = pg.createWorkflowRuntimePostgresDatabase({ connectionString: url, maxConnections: 1 });
  try {
    const results = await Promise.allSettled([m.applyDeploymentMigrations(db, dir), m.applyDeploymentMigrations(other, dir)]);
    assert.ok(results.some(r => r.status === "fulfilled" && r.value.applied === 1));
    assert.equal(results.filter(r => r.status === "fulfilled" && r.value.applied === 1).length, 1);
    assert.equal((await admin.query("select count(*)::int as n from first_table")).rows[0].n, 1);
  } finally { await other.close(); }
});
test("migration PG: unknown/gapped metadata or existing unmanaged schema is never auto-adopted", async t => {
  const { db, admin } = await fixture(t), dir = await directory(t, { "0001_a.sql": "select 1;", "0002_b.sql": "select 2;" });
  await admin.query("create table foreign_data(n int)");
  await assert.rejects(m.applyDeploymentMigrations(db, dir), /migration_gate_denied/u);
  assert.equal(await tableCount(admin, "pac_schema_migrations"), 0);
  await admin.query("drop table foreign_data"); await m.applyDeploymentMigrations(db, dir);
  await admin.query("delete from pac_schema_migrations where name='0001_a.sql'");
  await assert.rejects(m.applyDeploymentMigrations(db, dir), /migration_gate_denied/u);
});
test("migration PG: CLI runs only explicit apply, returns fixed safe output and replay counts", async t => {
  const { url } = await fixture(t);
  async function run(args: string[]) {
    const child = spawn(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/deployment/migrate.mts", ...args], { env: { ...process.env, DATABASE_URL: url }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "", error = ""; child.stdout.on("data", b => { out += b; }); child.stderr.on("data", b => { error += b; });
    const code = await new Promise(resolve => child.on("close", resolve)); return { code, out, error };
  }
  assert.deepEqual(await run(["apply"]), { code: 0, out: "migration_gate_ok applied=31 total=31\n", error: "" });
  assert.deepEqual(await run(["apply"]), { code: 0, out: "migration_gate_ok applied=0 total=31\n", error: "" });
  const denied = await run([]); assert.equal(denied.code, 1); assert.equal(denied.out, ""); assert.ok(!denied.error.includes(url));
});

async function trackedThirty(t:TestContext){
 const value=await fixture(t),files=(await m.readDeploymentMigrations(inventory)).filter(row=>row.name!=='0030a_run_attachment_history_integrity.sql');assert.equal(files.length,30);
 await value.admin.query('begin');
 try{
  await value.admin.query("create table public.pac_schema_migrations(name text primary key check(name ~ '^[0-9]{4}_[a-z0-9_]+[.]sql$'),checksum text not null check(checksum ~ '^[a-f0-9]{64}$'),applied_at timestamptz not null default clock_timestamp())");
  for(const file of files){await value.admin.query(m.migrationBody(file.sql));await value.admin.query('insert into public.pac_schema_migrations(name,checksum) values($1,$2)',[file.name,file.checksum]);}
  await value.admin.query('commit');
 }catch(error){await value.admin.query('rollback');throw error;}
 return value;
}
test('0030a tracked populated upgrade retains all30 exact receipts and legacy audit values',async t=>{
 const {db,admin}=await trackedThirty(t);await live.insertWorkspace(admin,live.primaryWorkspace);
 await admin.query("insert into projects(workspace_id,project_key,display_name) values($1,'project-a','Tracked legacy')",[live.primaryWorkspace.id]);
 await admin.query("insert into project_tasks(workspace_id,project_key,task_key,title,task_type,status) values($1,'project-a','tracked-legacy-task','Historical task','feature','draft')",[live.primaryWorkspace.id]);
 await admin.query("insert into audit_events(workspace_id,event_type,entity_type,entity_id,metadata) values($1,'task.run_attached','project_task_run',gen_random_uuid(),$2)",[live.primaryWorkspace.id,{taskId:'tracked-legacy-task',projectId:'project-a',runId:'retained-missing-run'}]);
 const before=(await admin.query('select * from public.pac_schema_migrations order by name')).rows;
 const audits=(await admin.query("select id,workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata,created_at from audit_events where event_type='task.run_attached'")).rows;
 assert.deepEqual(await m.applyDeploymentMigrations(db,inventory),{applied:1,total:31});
 const after=(await admin.query('select * from public.pac_schema_migrations order by name')).rows;assert.deepEqual(after.slice(0,30),before);
 assert.equal(after[30].name,'0030a_run_attachment_history_integrity.sql');
 assert.deepEqual((await admin.query("select id,workspace_id,actor_user_id,event_type,entity_type,entity_id,metadata,created_at from audit_events where event_type='task.run_attached'")).rows,audits);
 assert.equal((await admin.query("select epic_prework($1,'project-a','tracked-legacy-task') safe",[live.primaryWorkspace.id])).rows[0].safe,false);
 assert.deepEqual(await m.applyDeploymentMigrations(db,inventory),{applied:0,total:31});
});
test('0030a reader denies an already-receipted0031 before any correction SQL or metadata change',async t=>{
 const {db,admin}=await trackedThirty(t);
 // Synthetic unexpected receipt only: no0031 migration SQL, schema or frozen WIP is applied.
 await admin.query("insert into public.pac_schema_migrations(name,checksum) values('0031_unexpected_receipt.sql',$1)",['a'.repeat(64)]);
 const before=(await admin.query('select * from public.pac_schema_migrations order by name')).rows;
 const check=(await admin.query("select pg_get_constraintdef(oid) value from pg_constraint where conrelid='public.pac_schema_migrations'::regclass and conname='pac_schema_migrations_name_check'")).rows;
 await assert.rejects(m.applyDeploymentMigrations(db,inventory),/^Error: migration_gate_denied$/u);
 assert.deepEqual((await admin.query('select * from public.pac_schema_migrations order by name')).rows,before);
 assert.deepEqual((await admin.query("select pg_get_constraintdef(oid) value from pg_constraint where conrelid='public.pac_schema_migrations'::regclass and conname='pac_schema_migrations_name_check'")).rows,check);
 assert.equal((await admin.query("select to_regprocedure('public.attachment_correction_available()') value")).rows[0].value,null);
});
