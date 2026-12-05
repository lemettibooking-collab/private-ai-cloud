import { AppShell } from '@/components/shell/app-shell';
import { SectionCard } from '@/components/ui/section-card';
import { PageHeader } from '@/components/ui/page-header';
import { loadOwnerPlatformConsole } from '@/lib/composition/owner-platform-console.server';
import { getI18n } from '@/lib/i18n/locale.server';
import { platformCopy } from '@/lib/i18n/platform-console';
export default async function UsagePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const raw=await searchParams,{locale}=await getI18n(),c=platformCopy(locale),v=await loadOwnerPlatformConsole({...raw,project:raw.project===''?undefined:raw.project}),unknown=c.unknown;
 return <AppShell selectedProject={v.state==='available'?v.selected:null}><PageHeader title={c.usage} description={c.description}/>
  {v.state!=='available'?<p role="status">{v.state==='invalid_filter'?c.invalid:c.unavailable}</p>:<div className="space-y-4">
   <form action="/usage" className="pac-surface flex flex-wrap gap-3 p-4">
    <label>{c.project}<select name="project" defaultValue={v.selected?.projectId??''}><option value="">{c.all}</option>{v.projects.map(p=><option key={p.projectId} value={p.projectId}>{p.displayName}</option>)}</select></label>
    <label>{c.model}<input className="pac-control px-2" name="model" maxLength={128} defaultValue={v.filters.model}/></label>
    <label>{c.period}<select name="period" defaultValue={v.filters.period}>{['1','7','30','90','all'].map(n=><option key={n} value={n}>{n==='all'?c.allTime:`${n} d`}</option>)}</select></label>
    <label>{c.status}<select name="status" defaultValue={v.filters.status}>{['','running','succeeded','failed','outcome_unknown','reserved','prepared','start_committed','cancelled','reconciliation_required','settled'].map(n=><option key={n} value={n}>{n||c.all}</option>)}</select></label>
    <button className="pac-control px-3">{c.apply}</button>
   </form>
   <p>{c.billing}</p>{(v.truncated.invocations||v.truncated.exposures)&&<p>{c.truncated}</p>}
   <SectionCard title={`${c.invocations} (${v.invocations.length}${v.truncated.invocations?'+':''})`}>
    {!v.invocations.length&&<p>{c.noUsage}</p>}
    <ul className="divide-y divide-line">{v.invocations.map(i=><li className="py-3 text-sm" key={`${i.projectId}:${i.invocationId}`}>
     <p>{i.projectId} · {i.model} · {i.status} · {i.createdAt}</p><p className="font-mono">{i.invocationId}</p>
     <p>{c.tokens}: {i.inputTokens??unknown} / {i.outputTokens??unknown} / {i.totalTokens??unknown}</p>
     <p>{c.cost}: {i.estimatedCostUsdMicros??unknown}</p><p>{c.reserved}: {i.reservedTokens??unknown} / {i.reservedCostUsdMicros??unknown} · {i.reservationStatus??unknown}</p>
    </li>)}</ul>
   </SectionCard>
   <SectionCard title={`${c.exposures} (${v.exposures.length}${v.truncated.exposures?'+':''})`}>
    {!v.exposures.length&&<p>{c.noUsage}</p>}
    <ul className="divide-y divide-line">{v.exposures.map((e,n)=><li className="py-3 text-sm" key={n}>
     <p>{e.projectId} · {e.model??unknown} · {e.state} / {e.reconciliation} · {e.createdAt}</p>
     <p>{c.tokens}: {e.inputTokens??unknown} / {e.outputTokens??unknown} / {e.totalTokens??unknown}</p><p>{c.reservations}: USD µ {e.maximumExposureUsdMicros}</p>
     <p>{c.observed}: {e.providerObservedCents??unknown}</p>
    </li>)}</ul>
   </SectionCard>
  </div>}
 </AppShell>;
}
