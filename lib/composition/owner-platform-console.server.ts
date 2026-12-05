import 'server-only';
import { connection } from 'next/server';
import { auth } from '../auth/next-auth.server';
import { createWorkflowRuntimePostgresDatabase } from '../db/postgres';
import { createOwnerPlatformConsole, type PlatformFilters } from './owner-platform-console';
export async function loadOwnerPlatformConsole(filters:PlatformFilters={}){
 await connection();let database:ReturnType<typeof createWorkflowRuntimePostgresDatabase>|null=null;
 try{const session=await auth();database=createWorkflowRuntimePostgresDatabase({connectionString:process.env.DATABASE_URL,maxConnections:2});
 return await createOwnerPlatformConsole({database,domainWorkspaceId:process.env.APP_DEMO_WORKSPACE_SLUG??'',session}).read(filters);
 }catch{return{state:'unavailable' as const};}finally{await database?.close().catch(()=>undefined);}
}
