import type { Locale } from '@/lib/i18n/locale';
// Display only. Require an explicit stored offset; never assume the browser/host timezone.
export function overviewTimestamp(value: string, locale: Locale): string | null {
  if (!/(?:Z|[+-]\d{2}(?::?\d{2})?)$/u.test(value)) return null;
  const date = new Date(value.replace(/([+-]\d{2})$/u, '$1:00'));
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
  }).format(date) + ' UTC';
}
export function overviewUsd(value: number | null, divisor: 100 | 1000000, locale: Locale): string | null {
  if (value === null || !Number.isSafeInteger(value) || value < 0) return null;
  return new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 6,
  }).format(value / divisor);
}
