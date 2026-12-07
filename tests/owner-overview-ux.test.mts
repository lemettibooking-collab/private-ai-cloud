import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { OwnerConsoleShell } from '../lib/composition/owner-console-read';
const fixture = await import(new URL('./fixtures/owner-overview-ui.mts', import.meta.url).href) as typeof import('./fixtures/owner-overview-ui.mts');
const baseline = process.env.PAC_OWNER_UI_RED === '1';
const render = (locale: 'ru' | 'en', view = fixture.overviewFixture(), options = {}) => fixture.overviewRenderer(locale, view, { ...options, baseline });
const expected = {
  ru: { security: 'Обзор безопасности', usage: 'Обзор использования', settings: 'Настройки', unknown: 'Неизвестно', historical: 'Историческая связь', current: 'Связь отмечена актуальной', approved: 'Решение: одобрено', truncated: 'Достигнут лимит выборки.', noUsage: 'По выбранным фильтрам записей вызовов моделей нет.', noExposure: 'По выбранным фильтрам записей рисков расходов исполнителя нет.', receipt: 'Запись запуска на хосте не исследована.', warning: 'Историческое решение не даёт текущего права на исполнение.' },
  en: { security: 'Security overview', usage: 'Usage overview', settings: 'Settings', unknown: 'Unknown', historical: 'Historical binding', current: 'Binding marked current', approved: 'Approved decision', truncated: 'The result limit was reached.', noUsage: 'No model invocation records match these filters.', noExposure: 'No executor exposure records match these filters.', receipt: 'Host receipt has not been inspected.', warning: 'A historical decision is not current execution authority.' },
};
function noExecution(html: string) {
  assert.doesNotMatch(html, /method="post"|\$ACTION_|type="password"|type="hidden"|name="(?:apiKey|transmission|egress|authorizationId)"|controller-executor-pilot-grant|DATABASE_URL|providerSubject|private\/tmp|\.config\//iu);
}
for (const locale of ['ru', 'en'] as const) {
  const c = expected[locale];
  test(`${locale}: actual pages use readable localized headings and show honest empty usage / unknown billing`, async () => {
    const r = render(locale);
    for (const route of ['security', 'usage', 'settings'] as const) {
      const html = await r.page(route); assert.ok(html.includes(c[route])); noExecution(html);
    }
    const usage = await r.page('usage');
    assert.ok(usage.includes(c.noUsage)); assert.ok(usage.includes(c.noExposure)); assert.ok(usage.includes(c.unknown));
    assert.doesNotMatch(usage, /\$0(?:[.,]00)?|0[,.]00\s*(?:USD|\$)/u);
    assert.match(usage, /<form[^>]*action="\/usage"[^>]*method="get"/u);
    assert.ok(!usage.includes('UNKNOWN'));
    assert.ok(usage.includes(locale === 'ru' ? 'Все состояния' : 'All statuses'));
    assert.ok(usage.includes(locale === 'ru' ? '1 день' : '1 day'));
  });
  test(`${locale}: costs, reservations and observations stay distinct; amounts and timestamps are formatted`, async () => {
    const view = fixture.overviewFixture();
    view.invocations = [{ projectId: 'project-a', invocationId: 'inv-1', model: 'model-a', status: 'succeeded', inputTokens: 10, outputTokens: null, totalTokens: null, estimatedCostUsdMicros: 1230000, reservedTokens: 100, reservedCostUsdMicros: 2500000, reservationStatus: 'settled', createdAt: '2026-12-05 10:11:12+00' }];
    view.exposures = [{ projectId: 'project-a', model: null, state: 'settled', reconciliation: 'usage_unknown', maximumExposureUsdMicros: 10000000, inputTokens: null, outputTokens: null, totalTokens: null, providerObservedCents: 325, createdAt: '2026-12-05T13:11:12+03:00' }];
    const html = await render(locale, view).page('usage');
    assert.ok(html.includes('inv-1')); assert.ok(html.includes('UTC')); assert.ok(html.includes(c.unknown));
    for (const number of [1.23, 2.5, 10, 3.25]) assert.ok(html.includes(new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 6 }).format(number)));
    assert.ok(html.includes(locale === 'ru' ? 'не подтверждённый счёт' : 'not a confirmed invoice'));
    noExecution(html);
    view.invocations[0].estimatedCostUsdMicros = null; view.invocations[0].reservedCostUsdMicros = null; view.exposures[0].providerObservedCents = null;
    const missing = await render(locale, view).page('usage'); assert.ok(missing.includes(c.unknown)); assert.ok(!missing.includes('$0.00'));
  });
  test(`${locale}: truncated lists never claim exact global totals`, async () => {
    const view = fixture.overviewFixture();
    view.truncated = { invocations: true, exposures: true, approvals: true, audit: true };
    for (const route of ['usage', 'security'] as const) {
      const html = await render(locale, view).page(route); assert.ok(html.includes(c.truncated));
    }
  });
  test(`${locale}: approved/current and historical decisions do not confer execution authority`, async () => {
    const view = fixture.overviewFixture();
    const approval = { projectId: 'project-a', taskId: 'task-a', approvalRequestId: 'approval-1', revision: 1, fingerprint: 'a'.repeat(64), bindingFingerprint: 'b'.repeat(64), taskVersion: 4, status: 'approved', current: true };
    view.approvals = [approval, { ...approval, approvalRequestId: 'approval-2', current: false }];
    const html = await render(locale, view).page('security');
    for (const text of [c.current, c.historical, c.approved, c.warning, 'approval-1', 'approval-2']) assert.ok(html.includes(text));
    assert.match(html, /href="\/tasks\/task-a\/development\?project=project-a"/u); noExecution(html);
    assert.doesNotMatch(html, /<form|<button/u);
  });
  test(`${locale}: zero DB recovery counters never imply safe or known host state`, async () => {
    const html = await render(locale).page('security');
    assert.ok(html.includes(c.receipt)); assert.ok(html.includes(c.unknown));
    assert.ok(html.includes(locale === 'ru' ? 'Нулевые счётчики проблем не доказывают безопасность.' : 'Zero recorded issues does not prove security.'));
    assert.match(html, /runtimeDispatchAllowed<\/dt><dd[^>]*>false</u);
  });
  test(`${locale}: events have readable names, raw codes remain in details, UTC is explicit`, async () => {
    const view = fixture.overviewFixture();
    view.audit = [{ eventType: 'roadmap.approval_decided', createdAt: '2026-12-05T13:11:12+03:00' }, { eventType: 'task.future_event', createdAt: 'bad-date' }];
    const html = await render(locale, view).page('security');
    assert.ok(html.includes(locale === 'ru' ? 'Решение по FeaturePlan записано' : 'FeaturePlan decision recorded'));
    assert.ok(html.includes('roadmap.approval_decided')); assert.ok(html.includes('task.future_event')); assert.ok(html.includes('UTC')); assert.ok(html.includes(c.unknown));
  });
  test(`${locale}: existing Settings routes only, read-only groups and unknown limits`, async () => {
    const html = await render(locale).page('settings');
    for (const route of ['/projects/project-a', '/settings/integrations', '/usage', '/security']) assert.ok(html.includes(`href="${route}"`));
    assert.ok(html.includes(locale === 'ru' ? 'Лимиты недоступны.' : 'Limits unavailable.'));
    assert.doesNotMatch(html, /<input|<button|<form/u); noExecution(html);
  });
  test(`${locale}: denied states have no records, integration reads, filters or actions`, async () => {
    const responses = [];
    for (const state of ['unavailable', 'unauthenticated', 'project_unavailable'] as const) {
      const r = fixture.overviewRenderer(locale, { state }, { baseline });
      for (const route of ['security', 'settings', 'usage'] as const) {
        const html = await r.page(route); noExecution(html); assert.doesNotMatch(html, /<form|<button|<details/u);
        assert.ok(!html.includes('WORKSPACE_SENTINEL')); responses.push([route, html]);
      }
      assert.equal(r.calls.provider, 0); assert.equal(r.calls.chatgpt, 0);
    }
    for (let i = 3; i < responses.length; i++) assert.equal(responses[i][1], responses[i % 3][1]);
  });
  test(`${locale}: loading is localized and carries no business status`, async () => {
    const r = render(locale);
    for (const route of ['security', 'settings', 'usage'] as const) {
      const html = await r.loading(route); assert.match(html, /role="status"/u); assert.ok(html.includes(locale === 'ru' ? 'Загрузка' : 'Loading')); noExecution(html);
    }
  });
}
test('project/model/period/status selectors reach the existing loader unchanged; only the existing empty project normalization remains', async () => {
  const r = render('en');
  const raw = { project: 'project-a', model: 'exact:model-id', period: '7', status: 'running' };
  const html = await r.page('usage', raw); assert.deepEqual(r.calls.filters[0], raw);
  assert.match(html, /data-project="project-a"/u);
  await r.page('usage', { ...raw, project: '' }); assert.deepEqual(r.calls.filters[1], { ...raw, project: undefined });
  await r.page('usage', { ...raw, project: ['project-a', 'project-b'] }); assert.deepEqual(r.calls.filters[2], { ...raw, project: ['project-a', 'project-b'] });
  await r.page('security', { project: 'project-a' }); assert.deepEqual(r.calls.filters[3], { project: 'project-a' });
  for (const field of ['project', 'model', 'period', 'status']) assert.ok(html.includes(`name="${field}"`));
  for (const status of ['running', 'succeeded', 'failed', 'outcome_unknown', 'reserved', 'prepared', 'start_committed', 'cancelled', 'reconciliation_required', 'settled']) assert.ok(html.includes(`value="${status}"`));
  const invalid = await fixture.overviewRenderer('en', { state: 'invalid_filter' }, { baseline }).page('usage', { period: 'invalid' });
  assert.ok(invalid.includes('Invalid filter')); assert.doesNotMatch(invalid, /<form/u);
});
test('Topbar removes workspace text while preserving product, project, Owner, locale, notifications and scoped Quick Create', () => {
  const view = fixture.overviewFixture();
  const shell = { state: 'available', workspace: { displayName: view.workspaceName }, projects: view.projects, projectsAvailable: true, projectsTruncated: false, pendingApprovals: 2, highRiskApprovals: 1 } as unknown as OwnerConsoleShell;
  for (const locale of ['ru', 'en'] as const) {
    const html = render(locale, view).topbar(shell);
    assert.ok(!html.includes(view.workspaceName)); assert.ok(html.includes('Private AI Cloud')); assert.ok(html.includes('Sample project A'));
    for (const path of ['/dashboard', '/approvals', '/api/auth/signout', '/tasks/new?project=project-a']) assert.ok(html.includes(`href="${path}"`));
    assert.ok(html.includes(locale === 'ru' ? 'Язык' : 'language')); noExecution(html);
  }
});
test('presentation amounts retain micro precision; timestamps never assume an unstated timezone', () => {
  const p = render('en').load('components/domain/owner-console/platform-presentation.ts') as { overviewUsd: (n: number | null, divisor: number, locale: string) => string | null; overviewTimestamp: (v: string, locale: string) => string | null };
  assert.equal(p.overviewUsd(1, 1000000, 'en'), '$0.000001'); assert.equal(p.overviewUsd(null, 1000000, 'en'), null);
  assert.equal(p.overviewTimestamp('2026-12-05 10:11:12', 'en'), null); assert.equal(p.overviewTimestamp('invalid', 'en'), null);
  assert.equal(p.overviewTimestamp('2026-12-05T13:11:12+03:00', 'en'), p.overviewTimestamp('2026-12-05 10:11:12+00', 'en'));
});
test('previous local modifications remain byte-for-byte unchanged when preservation evidence is available', () => {
  const file = new URL('../.next/dev/pac-owner-ui-ux-01/preservation-before.json', import.meta.url);
  if (!existsSync(file)) return;
  const before = JSON.parse(readFileSync(file, 'utf8')) as { files: Record<string, { sha256: string }> };
  for (const [path, record] of Object.entries(before.files)) assert.equal(createHash('sha256').update(readFileSync(new URL('../' + path, import.meta.url))).digest('hex'), record.sha256, path);
});
test('all generated overview links resolve to existing routes; additional DTO metadata is never rendered', async () => {
  const view = fixture.overviewFixture();
  view.approvals = [{ projectId: 'project-a', taskId: 'task-a', approvalRequestId: 'approval-1', revision: 1, fingerprint: 'a'.repeat(64), bindingFingerprint: 'b'.repeat(64), taskVersion: 4, status: 'approved', current: false }];
  Object.assign(view, { privateMetadata: 'DO_NOT_RENDER_EXTRA_METADATA' });
  view.projects = view.projects.map(p => ({ ...p, displayName: '<script>DO_NOT_EXECUTE</script>' }));
  view.selected = view.projects[0];
  for (const locale of ['ru', 'en'] as const) for (const route of ['security', 'usage', 'settings'] as const) {
    const html = await render(locale, view).page(route);
    assert.ok(!html.includes('DO_NOT_RENDER_EXTRA_METADATA')); assert.ok(!html.includes('<script>DO_NOT_EXECUTE'));
    assert.ok(html.includes('&lt;script&gt;DO_NOT_EXECUTE&lt;/script&gt;'));
    for (const match of html.matchAll(/href="([^"]+)"/gu)) {
      const path = match[1].split('?')[0].replace(/^\/projects\/[^/]+$/u, '/projects/[projectId]').replace(/^\/tasks\/[^/]+\/development$/u, '/tasks/[taskId]/development');
      assert.ok(existsSync(new URL('../app' + path + '/page.tsx', import.meta.url)), path);
    }
  }
});
test('Settings displays only factual limits and models without offering activation; RU/EN copy keys match', async () => {
  const r = render('en', fixture.overviewFixture(), { provider: { state: 'connected', executionAvailable: false, limits: { model: 'pinned-model', maxContextBytes: 12345, maxInputTokens: 54321, maxOutputTokens: 321, maxInvocationCostUsdMicros: 1230000, dailyBudgetUsdMicros: 4560000 } } });
  const html = await r.page('settings');
  for (const value of ['pinned-model', '12345', '54321', '321', '$1.23', '$4.56']) assert.ok(html.includes(value));
  assert.doesNotMatch(html, /<form|<input|<button/u); noExecution(html);
  const { ownerOverviewCopy: copy } = r.load('lib/i18n/owner-overview-copy.ts') as { ownerOverviewCopy: Record<string, Record<string, unknown>> };
  assert.deepEqual(Object.keys(copy.ru).sort(), Object.keys(copy.en).sort());
  for (const key of ['states', 'events']) assert.deepEqual(Object.keys(copy.ru[key] as object).sort(), Object.keys(copy.en[key] as object).sort());
});
