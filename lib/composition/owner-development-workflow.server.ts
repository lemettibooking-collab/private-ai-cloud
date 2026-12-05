import 'server-only';
import { connection } from 'next/server';
import { auth } from '../auth/next-auth.server';
import { createWorkflowRuntimePostgresDatabase } from '../db/postgres';
import { createOwnerDevelopmentWorkflow } from '../roadmap/owner-development-workflow';
async function withWorkflow<T>(work:(service:ReturnType<typeof createOwnerDevelopmentWorkflow>)=>Promise<T>){
 const session=await auth(),database=createWorkflowRuntimePostgresDatabase({connectionString:process.env.DATABASE_URL,maxConnections:2});
 try{return await work(createOwnerDevelopmentWorkflow({database,domainWorkspaceId:process.env.APP_DEMO_WORKSPACE_SLUG??'',session}));}
 finally{await database.close().catch(()=>undefined);}
}
export async function loadOwnerDevelopmentWorkflow(projectId:string,taskId:string){
 await connection();try{return await withWorkflow(s=>s.read(projectId,taskId));}catch{return {status:'unavailable' as const};}
}
export async function submitOwnerDevelopmentWorkflow(form:FormData){
 const values:Record<string,unknown>=Object.create(null);
 for(const [key,value] of form){if(key.startsWith('$ACTION_'))continue;if(typeof value!=='string'||Object.hasOwn(values,key))return {status:'invalid_input'};values[key]=value;}
 for(const key of ['expectedVersion','expectedControllerRevision','revision']){
  if(typeof values[key]!=='string'||!/^\d{1,9}$/u.test(values[key]))return{status:'invalid_input'};values[key]=Number(values[key]);
 }
 try{return await withWorkflow(s=>s.submit(values));}catch{return{status:'unavailable'};}
}
