import { getI18n } from '@/lib/i18n/locale.server';
import { ownerOverviewCopy } from '@/lib/i18n/owner-overview-copy';
export default async function Loading() {
  const { locale } = await getI18n();
  return <p role="status" aria-live="polite" className="p-6">{ownerOverviewCopy[locale].loading}</p>;
}
