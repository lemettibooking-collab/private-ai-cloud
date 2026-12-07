import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {WorkflowRuntimeDatabase} from '../lib/db/workflow-runtime-store';
const mutations=await import(new URL('../lib/tasks/owner-task-mutations.ts',import.meta.url).href) as typeof import('../lib/tasks/owner-task-mutations');
for(const code of ['08006','08003','08000','23514'])test(`Owner task transaction destroys connection-class ${code} even when ROLLBACK succeeds`,async()=>{
 let destroyed:boolean|undefined;const statements:string[]=[];
 const database={connect:async()=>({query:async(sql:string)=>{statements.push(sql);return {rows:[],rowCount:0};},release:(value:boolean)=>{destroyed=value;}})} as unknown as WorkflowRuntimeDatabase;
 const error=Object.assign(new Error('private injected transport condition'),{code});
 await assert.rejects(mutations.inTransaction(database,async()=>{throw error;}),e=>e===error);
 assert.ok(statements.some(s=>s.includes('rollback')));assert.ok(!statements.some(s=>s.includes('commit')));
 assert.equal(destroyed,code.startsWith('08'));
});
