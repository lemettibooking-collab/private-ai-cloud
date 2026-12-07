import Link from 'next/link';
import { SectionCard } from '@/components/ui/section-card';
import { loadOwnerPlatformConsole } from '@/lib/composition/owner-platform-console.server';
import { platformCopy } from '@/lib/i18n/platform-console';
export async function RoadmapApprovalQueue({project,locale}:{project:unknown;locale:string}){
 const v=await loadOwnerPlatformConsole({project}),c=platformCopy(locale);
 return <SectionCard title={c.approvals}>
  {v.state!=='available'?<p>{c.unavailable}</p>:<>
   {v.approvals.length?<ul className="divide-y divide-line">{v.approvals.map(a=><li className="space-y-1 py-3" key={a.approvalRequestId}>
    <p>{a.projectId} / {a.taskId} · {c.revision} {a.revision} · {a.status}</p><p className="break-all font-mono text-xs">{a.fingerprint}</p>
    {a.current?<Link className="text-accent underline" href={`/approvals/${encodeURIComponent(a.approvalRequestId)}`}>{c.review}</Link>:<p>{c.stale}</p>}
   </li>)}</ul>:<p>{c.noApprovals}</p>}{v.truncated.approvals&&<p>{c.truncated}</p>}
  </>}
 </SectionCard>;
}
