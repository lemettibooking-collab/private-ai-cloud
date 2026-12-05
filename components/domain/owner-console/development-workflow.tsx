'use client';
import { useActionState } from 'react';
import type { OwnerDevelopmentIntent } from '@/lib/roadmap/owner-development-workflow';
import { ownerDevelopmentWorkflowAction } from '@/app/tasks/[taskId]/development/workflow-actions';
import { ownerWorkflowCopy } from '@/lib/i18n/owner-workflow';
export function DevelopmentWorkflowForm({intent,label,locale}:{intent:OwnerDevelopmentIntent;label:string;locale:string}){
 const [state,action,pending]=useActionState(ownerDevelopmentWorkflowAction,{status:'idle'}),c=ownerWorkflowCopy(locale);
 const messages:Record<string,string>={applied:c.applied,replayed:c.replayed,conflict:c.conflict,recovery_required:c.recovery_required,invalid_input:c.invalid_input,unauthenticated:c.unauthenticated,unavailable:c.unavailable};
 return <form action={action} className="space-y-2">
  {Object.entries(intent).map(([key,value])=><input key={key} type="hidden" name={key} value={value}/>)}
  <button className="pac-control px-3 py-2 text-sm" disabled={pending||state.status==='applied'||state.status==='replayed'}>{pending?c.pending:label}</button>
  <p role="status" aria-live="polite" className="text-sm text-ink-2">{state.status==='idle'?'':messages[state.status]??c.unavailable}</p>
 </form>;
}
