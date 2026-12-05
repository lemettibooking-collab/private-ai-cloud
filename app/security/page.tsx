import { AppShell } from '@/components/shell/app-shell';
import { SectionCard } from '@/components/ui/section-card';
import { PageHeader } from '@/components/ui/page-header';
import { loadOwnerPlatformConsole } from '@/lib/composition/owner-platform-console.server';
import { loadOpenAIApiAccess } from '@/lib/composition/openai-api-access.server';
import { getI18n } from '@/lib/i18n/locale.server';
import { platformCopy } from '@/lib/i18n/platform-console';
export default async function SecurityPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {locale}=await getI18n(),c=platformCopy(locale),v=await loadOwnerPlatformConsole({project:(await searchParams).project});
 const provider=v.state==='available'?await loadOpenAIApiAccess():null;
 return <AppShell selectedProject={v.state==='available'?v.selected:null}><PageHeader title={c.security} description={c.securityBoundary}/>
  {v.state!=='available'?<p>{c.unavailable}</p>:<div className="space-y-4">
   <SectionCard title={c.control}><p>{c.generic}</p><p>{c.owner}</p><p>{c.pilot}</p><p>{c.action}</p></SectionCard>
   <SectionCard title={c.gates}><p>{c.antiReplay}</p><dl>
    {[[c.recovery,v.security.recoveryTasks],[c.reconciliation,v.security.recoveryExposures],[c.pending,v.security.pendingGates],[c.fences,v.security.fencedAttempts]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
   </dl><p>OpenAI API: {provider?.state??c.unknown}</p></SectionCard>
   <SectionCard title={c.approvals}>{v.approvals.length? <ul>{v.approvals.map(a=><li key={a.approvalRequestId}>{a.projectId} / {a.taskId} · {c.revision} {a.revision} · {a.status} · {a.current?'CURRENT':'HISTORICAL'}</li>)}</ul>:<p>{c.noApprovals}</p>}{v.truncated.approvals&&<p>{c.truncated}</p>}</SectionCard>
   <SectionCard title={c.audit}>{v.audit.length?<ul>{v.audit.map((a,n)=><li key={n}>{a.createdAt} · {a.eventType}</li>)}</ul>:<p>{c.emptyAudit}</p>}{v.truncated.audit&&<p>{c.truncated}</p>}</SectionCard>
   <p>{c.planned}</p>
  </div>}
 </AppShell>;
}
