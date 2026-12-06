import { AppShell } from '@/components/shell/app-shell';
import { PageHeader } from '@/components/ui/page-header';
import { OverviewState, SettingsOverview } from '@/components/domain/owner-console/platform-overviews';
import { loadOwnerPlatformConsole } from '@/lib/composition/owner-platform-console.server';
import { loadChatGPTIntegration } from '@/lib/composition/chatgpt-integration.server';
import { loadOpenAIApiAccess } from '@/lib/composition/openai-api-access.server';
import { getI18n } from '@/lib/i18n/locale.server';
import { ownerOverviewCopy } from '@/lib/i18n/owner-overview-copy';
export default async function SettingsPage() {
  const { locale } = await getI18n(), c = ownerOverviewCopy[locale], view = await loadOwnerPlatformConsole();
  const [chatgpt, openai] = view.state === 'available' ? await Promise.all([loadChatGPTIntegration(), loadOpenAIApiAccess()]) : [null, null];
  return <AppShell><PageHeader title={c.settings} description={c.description}/>
    {view.state === 'available' ? <SettingsOverview view={view} locale={locale} openai={openai} chatgpt={chatgpt}/> : <OverviewState state={view.state} locale={locale}/>}
  </AppShell>;
}
