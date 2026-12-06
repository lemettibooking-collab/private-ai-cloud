import { AppShell } from '@/components/shell/app-shell';
import { PageHeader } from '@/components/ui/page-header';
import { OverviewState, UsageOverview } from '@/components/domain/owner-console/platform-overviews';
import { loadOwnerPlatformConsole } from '@/lib/composition/owner-platform-console.server';
import { getI18n } from '@/lib/i18n/locale.server';
import { ownerOverviewCopy } from '@/lib/i18n/owner-overview-copy';
export default async function UsagePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams, { locale } = await getI18n(), c = ownerOverviewCopy[locale];
  const view = await loadOwnerPlatformConsole({ ...raw, project: raw.project === '' ? undefined : raw.project });
  return <AppShell selectedProject={view.state === 'available' ? view.selected : null}>
    <PageHeader title={c.usage} description={c.description}/>
    {view.state === 'available' ? <UsageOverview view={view} locale={locale}/> : <OverviewState state={view.state} locale={locale}/>}
  </AppShell>;
}
