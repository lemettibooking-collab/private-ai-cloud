'use server';
import { revalidatePath } from 'next/cache';
import { submitOwnerDevelopmentWorkflow } from '@/lib/composition/owner-development-workflow.server';
export async function ownerDevelopmentWorkflowAction(_previous:Readonly<{status:string}>,form:FormData){
 const result=await submitOwnerDevelopmentWorkflow(form);
 if(result.status==='applied'||result.status==='replayed'){
  revalidatePath('/tasks','layout');revalidatePath('/approvals');revalidatePath('/roadmap');revalidatePath('/runs');
 }
 return result;
}
