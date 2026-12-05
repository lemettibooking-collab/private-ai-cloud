import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { loadOwnerDevelopmentWorkflow } from '@/lib/composition/owner-development-workflow.server';
import { SectionCard } from '@/components/ui/section-card';
import { DevelopmentWorkflowForm } from './development-workflow';
import { ownerWorkflowCopy } from '@/lib/i18n/owner-workflow';
import type { DevelopmentOwnerOperation, OwnerDevelopmentIntent } from '@/lib/roadmap/owner-development-workflow';
export async function DevelopmentWorkflowPanel({projectId,taskId,locale}:{projectId:string;taskId:string;locale:string}){
 const r=await loadOwnerDevelopmentWorkflow(projectId,taskId),c=ownerWorkflowCopy(locale);
 if(r.status!=='ok')return <SectionCard title={c.title}><p>{c.unavailable}</p></SectionCard>;
 const v=r.value,p=v.plan,approval=v.approvals.find(a=>a.status==='pending')??v.approvals.find(a=>a.status==='approved');
 const operations:DevelopmentOwnerOperation[]=!p||v.approved?[]:!v.enrolled?['enroll']:v.status==='draft'?['ready']:v.status==='ready'?['claim']:v.status==='planning'?['wait']:v.status==='waiting_owner'?approval?.status==='pending'?['approve','reject']:approval?.status==='approved'?['consume']:v.approvals.some(a=>a.status==='rejected')?[]:['request']:[];
 return <SectionCard title={c.title}><p className="text-sm text-ink-3">{c.boundary}</p>
  <dl className="my-3 text-sm"><dt>{c.status}</dt><dd>{v.status}</dd><dt>{c.version}</dt><dd>{v.version} / {v.controllerRevision}</dd>
   {p&&<><dt>{p.planId} · {c.revision} {p.revision}</dt><dd className="break-all font-mono">{c.fingerprint}: {p.fingerprint}</dd><dd className="break-all font-mono">{c.execution}: {p.executionFingerprint}</dd><dd>{p.allowedPaths.join(', ')}</dd></>}
  </dl>
  {p&&<details className="my-3 text-sm"><summary>{p.title}</summary><p>{p.goal}</p>{p.steps.map(t=><div key={t.id} className="my-3"><h3>{t.title} · {t.risk}</h3><dl>{Object.entries({scope:t.scope,nonGoals:t.nonGoals,allowedPaths:t.allowedPaths,acceptanceCriteria:t.acceptanceCriteria,verificationCommands:t.verificationCommands}).map(([label,items])=><div key={label}><dt>{(c as Record<string,string>)[label]}</dt><dd><ul>{items.map((item,n)=><li className="whitespace-pre-wrap" key={n}>{item}</li>)}</ul></dd></div>)}</dl></div>)}</details>}
  {!p&&<p>{c.noPlan}</p>}{v.approved&&<><p>{c.approved}</p><Link className="text-accent underline" href="/workflows/development-execution/pilot">{c.pilotLink}</Link></>}
  {v.approvals.some(a=>a.status==='rejected')&&<p>{c.rejected}</p>}
  <div className="flex flex-wrap gap-3">{operations.map(operation=>{
   const intent:OwnerDevelopmentIntent={operation,commandId:randomUUID(),projectId,taskId,expectedVersion:v.version,expectedControllerRevision:v.controllerRevision,planId:p!.planId,revision:p!.revision,fingerprint:p!.fingerprint,approvalRequestId:approval?.approvalRequestId??'',bindingFingerprint:approval?.bindingFingerprint??''};
   return <DevelopmentWorkflowForm key={`${operation}:${v.version}:${v.controllerRevision}:${p!.fingerprint}:${approval?.status}`} intent={intent} label={c[operation]} locale={locale}/>;
  })}</div></SectionCard>;
}
