import { AppShell } from '@/components/shell/app-shell';
import { PageHeader } from '@/components/ui/page-header';
import { OverviewState, SecurityOverview } from '@/components/domain/owner-console/platform-overviews';
import { loadOwnerPlatformConsole } from '@/lib/composition/owner-platform-console.server';
import { loadOpenAIApiAccess } from '@/lib/composition/openai-api-access.server';
import { getI18n } from '@/lib/i18n/locale.server';
import { ownerOverviewCopy } from '@/lib/i18n/owner-overview-copy';
export default async function SecurityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale } = await getI18n(), c = ownerOverviewCopy[locale];
  const view = await loadOwnerPlatformConsole({ project: (await searchParams).project });
  const provider = view.state === 'available' ? await loadOpenAIApiAccess() : null;
  return <AppShell selectedProject={view.state === 'available' ? view.selected : null}>
    <PageHeader title={c.security} description={c.description}/>
    {view.state === 'available' ? <SecurityOverview view={view} locale={locale} provider={provider}/> : <OverviewState state={view.state} locale={locale}/>}
  </AppShell>;
}
