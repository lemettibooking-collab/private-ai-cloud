import { test } from 'node:test';
import assert from 'node:assert/strict';
const m=await import(new URL('../lib/roadmap/owner-development-workflow.ts',import.meta.url).href) as typeof import('../lib/roadmap/owner-development-workflow');
const valid={operation:'enroll',commandId:'command-1',projectId:'project-a',taskId:'task-a',expectedVersion:0,expectedControllerRevision:0,planId:'plan-a',revision:3,fingerprint:'a'.repeat(64),approvalRequestId:'',bindingFingerprint:''};
test('Owner workflow accepts only bounded declared plan-bound intents',()=>{
 assert(m.captureOwnerDevelopmentIntent(valid));for(const patch of [{operation:'execute'},{expectedVersion:-1},{revision:0},{fingerprint:'short'},{workspaceId:'injected'},{operation:'approve'},{commandId:'A'}])assert.equal(m.captureOwnerDevelopmentIntent({...valid,...patch}),null);
 let executed=false;assert.equal(m.captureOwnerDevelopmentIntent({...valid,get taskId(){executed=true;return'task-a';}}),null);assert.equal(executed,false);
});
