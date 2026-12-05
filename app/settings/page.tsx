import Link from 'next/link';
import { AppShell } from '@/components/shell/app-shell';
import { SectionCard } from '@/components/ui/section-card';
import { PageHeader } from '@/components/ui/page-header';
import { loadOwnerPlatformConsole } from '@/lib/composition/owner-platform-console.server';
import { loadChatGPTIntegration } from '@/lib/composition/chatgpt-integration.server';
import { loadOpenAIApiAccess } from '@/lib/composition/openai-api-access.server';
import { getI18n } from '@/lib/i18n/locale.server';
import { platformCopy } from '@/lib/i18n/platform-console';
export default async function SettingsPage(){
 const {locale}=await getI18n(),c=platformCopy(locale),v=await loadOwnerPlatformConsole();
 const [chatgpt,openai]=v.state==='available'?await Promise.all([loadChatGPTIntegration(),loadOpenAIApiAccess()]):[null,null];
 return <AppShell><PageHeader title={c.settings} description={c.description}/>
  {v.state!=='available'?<p>{c.unavailable}</p>:<div className="space-y-4">
   <SectionCard title={`${c.workspace} · READ_ONLY`}><p>{v.workspaceName}</p><p>{c.github}</p><ul>{v.projects.map(p=><li key={p.projectId}><Link className="text-accent underline" href={`/projects/${encodeURIComponent(p.projectId)}`}>{p.displayName}</Link> · {p.repository?.url??c.unknown} · {p.repository?.defaultBranch??c.unknown}</li>)}</ul></SectionCard>
   <SectionCard title={c.integrationStatus}><p>ChatGPT: {chatgpt?.state==='available'?chatgpt.status.state:chatgpt?.state??c.unknown}</p><p>OpenAI API: {openai?.state??c.unknown}</p><Link className="text-accent underline" href="/settings/integrations">{c.integrations}</Link></SectionCard>
   <SectionCard title={`${c.plans} · READ_ONLY`}><p>OpenAI: {openai?.limits?.model??c.unknown}</p>
    {openai?.limits&&<dl>{Object.entries(openai.limits).filter(([k])=>k!=='model').map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>}
    <p>ChatGPT: {chatgpt?.state==='available'?chatgpt.status.selectedModel??c.unknown:c.unknown}</p><p>{c.pilot}</p>
   </SectionCard><p>{c.planned}</p>
  </div>}
 </AppShell>;
}
