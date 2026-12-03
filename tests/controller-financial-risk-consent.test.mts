import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
const url=new URL("../lib/composition/controller-financial-risk-consent.ts",import.meta.url);
const financial=existsSync(url)?await import(url.href) as typeof import("../lib/composition/controller-financial-risk-consent"):null;
// Deliberately synthetic trusted construction; tests do not issue runtime grants.
function fixture(){let connections=0;
 const frame={tenant:{workspaceDatabaseId:"synthetic-workspace"},g:{workspaceId:"workspace",ownerId:"synthetic-owner",projectId:"project",projectTaskId:"task",target:{providerId:"openai",modelId:"synthetic-model",accountId:"synthetic-account"},financialPolicy:{maximumExposureUsdMicros:10000,totalExposureUsdMicros:10000,reservationTtlMs:60000},readPaths:["src/read.ts"],writePaths:["src/write.ts"]},profile:{planId:"plan",planRevision:1,planFingerprint:"p",approvalRequestId:"plan-approval",developmentRunId:"run",attemptNumber:1,authorityGeneration:1,repository:{repositoryId:"repository"},repositoryRevision:1,repositoryUrl:"https://github.com/example/example",baseline:"a".repeat(40)},invocation:{id:"invocation"},request:{requestFingerprint:"b".repeat(64),providerBudgetDefenseEvidence:{limitCents:1}},receipt:{id:"receipt"},database:{connect(){connections++;throw Error("no DB access allowed");}}};
 return{frame,connections:()=>connections};}
test("financial consent mechanism exists independently from transmission consent",()=>{assert.ok(financial);assert.equal(typeof financial.createControllerFinancialRiskConsent,"function");});
test("all five residual risk acknowledgements are explicit, true and immutable",()=>{
 assert.ok(financial);assert.deepEqual(Object.keys(financial.financialRiskAcknowledgements),["internalReservationIsNotInvoiceCap","sessionLimitIsBestEffort","actualChargesMayExceedSessionLimit","guaranteedMaximumChargeNotEstablished","timeoutDoesNotProveTermination"]);
 assert.ok(Object.values(financial.financialRiskAcknowledgements).every(v=>v===true));assert.ok(Object.isFrozen(financial.financialRiskAcknowledgements));
});
test("unauthenticated financial approval performs zero database operations",async()=>{
 assert.ok(financial);const f=fixture();const c=financial.createControllerFinancialRiskConsent(f.frame as unknown as Parameters<typeof financial.createControllerFinancialRiskConsent>[0],async()=>false,{principal:async()=>{},authority:async()=>{}});
 assert.equal((await c.approve({})).status,"blocked");assert.equal((await c.revoke({consentId:c.consentId})).status,"blocked");assert.equal(f.connections(),0);
});
test("forged acknowledgements and hostile getters never create approval or execute getters",async()=>{
 assert.ok(financial);const f=fixture();const c=financial.createControllerFinancialRiskConsent(f.frame as unknown as Parameters<typeof financial.createControllerFinancialRiskConsent>[0],async()=>true,{principal:async()=>{},authority:async()=>{}});let getters=0;
 for(const ack of [{},{...financial.financialRiskAcknowledgements,actualChargesMayExceedSessionLimit:false},Object.defineProperty({},"sessionLimitIsBestEffort",{enumerable:true,get(){getters++;return true;}})]){
 assert.equal((await c.approve({commandId:"risk",requestFingerprint:"b".repeat(64),expiresAt:Date.now()+1000,acknowledgements:ack})).status,"blocked");}
 assert.equal(getters,0);assert.equal(f.connections(),0);
});
test("bindings retain original financial allocation and segregate attempts, provider and policy",()=>{
 assert.ok(financial);const f=fixture();const make=()=>financial.createControllerFinancialRiskConsent(f.frame as unknown as Parameters<typeof financial.createControllerFinancialRiskConsent>[0],async()=>false,{principal:async()=>{},authority:async()=>{}});
 const a=make();assert.equal(a.binding.financialPolicy.maximumExposureUsdMicros,10000);assert.equal(a.binding.providerRequestedLimitCents,1);assert.ok(Object.isFrozen(a.binding));
 f.frame.profile.attemptNumber=2;const b=make();assert.notEqual(a.consentId,b.consentId);assert.notDeepEqual(a.binding,b.binding);
 f.frame.g.target.accountId="other-account";assert.notDeepEqual(b.binding,make().binding);
 f.frame.g.financialPolicy.maximumExposureUsdMicros=20000;assert.notDeepEqual(b.binding,make().binding);assert.equal(a.binding.financialPolicy.maximumExposureUsdMicros,10000);
});

test("actual final authority predicate rejects stale registered repository facts",async()=>{
 const source=readFileSync(new URL("../lib/composition/controller-executor.ts",import.meta.url),"utf8");
 const start=source.indexOf("  async function requireAuthority("),end=source.indexOf("  async function approval(",start);assert.ok(start>=0&&end>start);
 const body=source.slice(start,end);const actual="async function(f,c) "+body.slice(body.indexOf("{"));
 const check=new Function("fact","lockExecutorAuthority","executorAuthorityMatches","deriveExecutorAuthorityFacts","lockExecutorControllerBinding","policy","return ("+actual+")")(
  (v:unknown)=>assert.ok(v),async()=>({status:"active",generation:1}),()=>true,()=>({}),async()=>true,{}) as (f:unknown,c:unknown)=>Promise<void>;
 const frame={tenant:{workspaceDatabaseId:"synthetic"},g:{projectId:"project",projectTaskId:"task",target:{},financialPolicy:{}},profile:{repositoryUrl:"https://github.com/example/approved",repositoryRevision:1,authorityGeneration:1,developmentRunId:"run"},intent:{intentFingerprint:"intent"},configuration:{}};
 const client=(url:string,revision:number)=>({async query(){return{rowCount:1,rows:[{repository_url:url,repository_revision:revision}]};}});
 await check(frame,client(frame.profile.repositoryUrl,1));
 await assert.rejects(check(frame,client("https://github.com/example/foreign",1)));
 await assert.rejects(check(frame,client(frame.profile.repositoryUrl,2)));
});
