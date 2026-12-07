import Link from 'next/link';
import { AppShell } from '@/components/shell/app-shell';
import { SectionCard } from '@/components/ui/section-card';
import { DevelopmentWorkflowPanel } from '@/components/domain/owner-console/development-workflow-panel';
import { loadOwnerPlatformConsole } from '@/lib/composition/owner-platform-console.server';
import { getI18n } from '@/lib/i18n/locale.server';
import { platformCopy } from '@/lib/i18n/platform-console';
export default async function ApprovalDetailPage({params}:{params:Promise<{approvalId:string}>}){
 const {approvalId}=await params,{locale}=await getI18n(),c=platformCopy(locale),v=await loadOwnerPlatformConsole();
 const approval=v.state==='available'?v.approvals.find(a=>a.approvalRequestId===approvalId):null;
 return <AppShell><SectionCard title={c.approvals}>
  {!approval?<p>{c.unavailable}</p>:<><p>{approval.projectId} / {approval.taskId} · {c.revision} {approval.revision} · {approval.status}</p>
   <p className="break-all font-mono text-xs">{approval.fingerprint}</p>
   {approval.current?<DevelopmentWorkflowPanel projectId={approval.projectId} taskId={approval.taskId} locale={locale}/>:<p>{c.stale}</p>}
  </>}
  <Link className="text-accent underline" href="/approvals">{c.approvals}</Link>
 </SectionCard></AppShell>;
}
