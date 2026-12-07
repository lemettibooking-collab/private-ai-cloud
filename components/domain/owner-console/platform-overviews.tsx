import Link from 'next/link';
import type { ReactNode } from 'react';
import type { OwnerPlatformView } from '@/lib/composition/owner-platform-console';
import type { OpenAIApiAccessView } from '@/types/openai-api-access';
import type { ChatGPTIntegrationView } from '@/lib/composition/chatgpt-integration.server';
import type { Locale } from '@/lib/i18n/locale';
import { ownerOverviewCopy } from '@/lib/i18n/owner-overview-copy';
import { SectionCard } from '@/components/ui/section-card';
import { overviewTimestamp, overviewUsd } from '@/components/domain/owner-console/platform-presentation';

type Available = Extract<OwnerPlatformView, { state: 'available' }>;
type Props = { view: Available; locale: Locale };
const grid = 'grid gap-4 md:grid-cols-2';
const linkClass = 'text-accent underline underline-offset-2';
const dataClass = 'grid gap-3 text-sm sm:grid-cols-2';
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs text-ink-3">{label}</dt><dd className="mt-1 break-words [overflow-wrap:anywhere]">{children}</dd></div>;
}
function Technical({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <details className="mt-3 text-xs text-ink-3"><summary className="cursor-pointer py-1">{ownerOverviewCopy[locale].details}</summary><dl className="mt-2 grid gap-3 break-words [overflow-wrap:anywhere] sm:grid-cols-2">{children}</dl></details>;
}
function Label({ value, locale }: { value: string | null; locale: Locale }) {
  const c = ownerOverviewCopy[locale];
  return value !== null && Object.hasOwn(c.states, value) ? c.states[value as keyof typeof c.states] : c.unknown;
}
function Time({ value, locale }: { value: string; locale: Locale }) {
  const text = overviewTimestamp(value, locale);
  return text ? <time>{text}</time> : <span>{ownerOverviewCopy[locale].unknown}</span>;
}
function Money({ value, cents = false, locale }: { value: number | null; cents?: boolean; locale: Locale }) {
  return overviewUsd(value, cents ? 100 : 1000000, locale) ?? ownerOverviewCopy[locale].unknown;
}
export function OverviewState({ state, locale }: { state: OwnerPlatformView['state']; locale: Locale }) {
  const c = ownerOverviewCopy[locale];
  return <p role="status" className="pac-surface p-4 text-sm">{state === 'invalid_filter' ? c.invalid : c.unavailable}</p>;
}
function Scope({ view, locale }: Props) {
  const c = ownerOverviewCopy[locale];
  return <p className="text-sm text-ink-2">{c.scope}: {view.selected?.displayName ?? c.all} · {c.readOnly}</p>;
}
function Bound({ truncated, locale }: { truncated: boolean; locale: Locale }) {
  const c = ownerOverviewCopy[locale];
  return <p role={truncated ? 'note' : undefined} className="text-xs text-ink-3">{truncated ? c.truncated : c.bounded}</p>;
}
export function SecurityOverview({ view: v, locale, provider }: Props & { provider: OpenAIApiAccessView | null }) {
  const c = ownerOverviewCopy[locale];
  return <div className="space-y-4">
    <Scope view={v} locale={locale}/>
    <div className={grid}>
      <SectionCard title={c.execution}><p>{v.runtimeDispatchAllowed === false ? c.executionLocked : c.unknown}</p><p className="mt-2 text-sm text-ink-2">{c.separateAuthority}</p></SectionCard>
      <SectionCard title={c.provider}><p>OpenAI API: <Label value={provider?.state ?? null} locale={locale}/></p><p className="mt-2 text-sm text-ink-2">{c.connectionOnly}</p></SectionCard>
      <SectionCard title={c.recovery}><dl className={dataClass}><Field label={c.recovery}>{v.security.recoveryTasks}</Field><Field label={c.recoveryExposures}>{v.security.recoveryExposures}</Field></dl><p className="mt-2 text-sm text-ink-2">{c.zeroNotSafe}</p></SectionCard>
      <SectionCard title={c.pending}><p className="text-xl tabular-nums">{v.security.pendingGates}</p><p className="mt-2 text-sm text-ink-2">{c.pendingHelp}</p></SectionCard>
    </div>
    <SectionCard title={c.durable}><dl className={dataClass}><Field label={c.fenced}>{v.security.fencedAttempts}</Field><Field label={c.hostReceipt}>{c.unknown}</Field></dl><p className="mt-2 text-sm text-ink-2">{c.hostUnknown}</p>
      <Technical locale={locale}><Field label="runtimeDispatchAllowed">{String(v.runtimeDispatchAllowed)}</Field><Field label="pilotReceipt">{v.security.pilotReceipt}</Field><Field label={c.rawStatus}>{provider?.state ?? c.unknown}</Field></Technical>
    </SectionCard>
    <SectionCard title={c.approvals} description={c.approvalWarning}>
      {!v.approvals.length ? <p>{c.noApprovals}</p> : <ul className="divide-y divide-line">{v.approvals.map(a => <li className="py-3" key={a.approvalRequestId}>
        <p className="break-words [overflow-wrap:anywhere]">{a.projectId} / {a.taskId} · {c.revision} {a.revision}</p>
        <p className="mt-1 text-sm"><Label value={a.status} locale={locale}/> · {a.current ? c.currentBinding : c.historical}</p>
        <Link className={linkClass} href={`/tasks/${encodeURIComponent(a.taskId)}/development?project=${encodeURIComponent(a.projectId)}`}>{c.task}</Link>
        <Technical locale={locale}><Field label={c.approvalId}>{a.approvalRequestId}</Field><Field label={c.rawStatus}>{a.status}</Field><Field label={c.fingerprint}>{a.fingerprint}</Field><Field label={c.binding}>{a.bindingFingerprint}</Field><Field label={c.taskVersion}>{a.taskVersion}</Field></Technical>
      </li>)}</ul>}
      <Bound truncated={v.truncated.approvals} locale={locale}/>
    </SectionCard>
    <SectionCard title={c.audit}>
      {!v.audit.length ? <p>{c.noAudit}</p> : <ul className="divide-y divide-line">{v.audit.map((a, n) => <li className="py-3" key={n}>
        <p>{Object.hasOwn(c.events, a.eventType) ? c.events[a.eventType as keyof typeof c.events] : c.event}</p>
        <p className="text-sm text-ink-2"><Time value={a.createdAt} locale={locale}/></p>
        <Technical locale={locale}><Field label={c.rawStatus}>{a.eventType}</Field><Field label={c.rawTime}>{a.createdAt}</Field></Technical>
      </li>)}</ul>}
      <Bound truncated={v.truncated.audit} locale={locale}/>
    </SectionCard>
  </div>;
}
const filterStatuses = ['', 'running', 'succeeded', 'failed', 'outcome_unknown', 'reserved', 'prepared', 'start_committed', 'cancelled', 'reconciliation_required', 'settled'];
export function UsageOverview({ view: v, locale }: Props) {
  const c = ownerOverviewCopy[locale];
  return <div className="space-y-4">
    <Scope view={v} locale={locale}/>
    <form action="/usage" method="get" className="pac-surface grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5">
      <label className="grid min-w-0 gap-1 text-sm">{c.project}<select className="pac-control min-w-0 p-2" name="project" defaultValue={v.selected?.projectId ?? ''}><option value="">{c.all}</option>{v.projects.map(p => <option key={p.projectId} value={p.projectId}>{p.displayName}</option>)}</select></label>
      <label className="grid min-w-0 gap-1 text-sm">{c.model}<input className="pac-control min-w-0 p-2" name="model" maxLength={128} defaultValue={v.filters.model}/></label>
      <label className="grid min-w-0 gap-1 text-sm">{c.period}<select className="pac-control p-2" name="period" defaultValue={v.filters.period}>{['1', '7', '30', '90', 'all'].map(n => <option key={n} value={n}>{n === 'all' ? c.allTime : `${n} ${n === '1' ? c.day : c.days}`}</option>)}</select></label>
      <label className="grid min-w-0 gap-1 text-sm">{c.status}<select className="pac-control min-w-0 p-2" name="status" defaultValue={v.filters.status}>{filterStatuses.map(s => <option key={s} value={s}>{s === '' ? c.allStatuses : <Label value={s} locale={locale}/>}</option>)}</select></label>
      <button type="submit" className="pac-control p-2 text-sm">{c.apply}</button>
    </form>
    <div className="grid gap-4 lg:grid-cols-3">
      <SectionCard title={c.invocations}><p className="text-xl tabular-nums">{c.shown}: {v.invocations.length}</p><Bound truncated={v.truncated.invocations} locale={locale}/></SectionCard>
      <SectionCard title={c.exposures}><p className="text-xl tabular-nums">{c.shown}: {v.exposures.length}</p><Bound truncated={v.truncated.exposures} locale={locale}/></SectionCard>
      <SectionCard title={c.confirmed}><p>{c.unknown}</p><p className="mt-2 text-sm text-ink-2">{c.billingUnknown}</p></SectionCard>
    </div>
    <p className="text-sm text-ink-2">{c.categories}</p>
    <SectionCard title={c.invocations}>
      {!v.invocations.length ? <p>{c.noInvocations}</p> : <ul className="divide-y divide-line">{v.invocations.map(i => <li className="space-y-3 py-4" key={`${i.projectId}:${i.invocationId}`}>
        <p className="break-words [overflow-wrap:anywhere]">{i.projectId} · {i.model} · <Label value={i.status} locale={locale}/></p><Time value={i.createdAt} locale={locale}/>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
          <Field label={c.input}>{i.inputTokens ?? c.unknown}</Field><Field label={c.output}>{i.outputTokens ?? c.unknown}</Field><Field label={c.total}>{i.totalTokens ?? c.unknown}</Field>
          <Field label={c.estimate}><Money value={i.estimatedCostUsdMicros} locale={locale}/></Field><Field label={c.reservedCost}><Money value={i.reservedCostUsdMicros} locale={locale}/></Field><Field label={c.reservedTokens}>{i.reservedTokens ?? c.unknown}</Field>
          <Field label={c.reservationStatus}><Label value={i.reservationStatus} locale={locale}/></Field>
        </dl>
        <Technical locale={locale}><Field label={c.invocationId}>{i.invocationId}</Field><Field label={c.rawStatus}>{i.status} / {i.reservationStatus ?? c.unknown}</Field><Field label={c.rawTime}>{i.createdAt}</Field><Field label={c.rawCost}>{i.estimatedCostUsdMicros ?? c.unknown} / {i.reservedCostUsdMicros ?? c.unknown}</Field></Technical>
      </li>)}</ul>}
      <Bound truncated={v.truncated.invocations} locale={locale}/>
    </SectionCard>
    <SectionCard title={c.exposures}>
      {!v.exposures.length ? <p>{c.noExposures}</p> : <ul className="divide-y divide-line">{v.exposures.map((e, n) => <li className="space-y-3 py-4" key={n}>
        <p className="break-words [overflow-wrap:anywhere]">{e.projectId} · {e.model ?? c.unknown} · <Label value={e.state} locale={locale}/></p><Time value={e.createdAt} locale={locale}/>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
          <Field label={c.input}>{e.inputTokens ?? c.unknown}</Field><Field label={c.output}>{e.outputTokens ?? c.unknown}</Field><Field label={c.total}>{e.totalTokens ?? c.unknown}</Field>
          <Field label={c.maxExposure}><Money value={e.maximumExposureUsdMicros} locale={locale}/></Field><Field label={c.observed}><Money value={e.providerObservedCents} cents locale={locale}/><p className="text-xs text-ink-3">{c.notInvoice}</p></Field><Field label={c.reconciliation}><Label value={e.reconciliation} locale={locale}/></Field>
        </dl>
        <Technical locale={locale}><Field label={c.rawStatus}>{e.state} / {e.reconciliation}</Field><Field label={c.rawTime}>{e.createdAt}</Field><Field label={c.rawCost}>{e.maximumExposureUsdMicros}</Field><Field label={c.rawObserved}>{e.providerObservedCents ?? c.unknown}</Field></Technical>
      </li>)}</ul>}
      <Bound truncated={v.truncated.exposures} locale={locale}/>
    </SectionCard>
  </div>;
}
export function SettingsOverview({ view: v, locale, openai, chatgpt }: Props & { openai: OpenAIApiAccessView | null; chatgpt: ChatGPTIntegrationView | null }) {
  const c = ownerOverviewCopy[locale];
  const chatStatus = chatgpt?.state === 'available' ? chatgpt.status.state : chatgpt?.state ?? null;
  const limits = openai?.limits;
  return <div className="space-y-4">
    <p className="text-sm text-ink-2">{c.readOnly}</p>
    <SectionCard title={c.projects} description={c.repositoryHelp}>
      {!v.projects.length ? <p>{c.noProjects}</p> : <ul className="divide-y divide-line">{v.projects.map(p => <li className="space-y-2 py-3" key={p.projectId}><Link className={linkClass} href={`/projects/${encodeURIComponent(p.projectId)}`}>{p.displayName}</Link><dl className={dataClass}><Field label={c.repository}>{p.repository?.url ?? c.unknown}</Field><Field label={c.branch}>{p.repository?.defaultBranch ?? c.unknown}</Field></dl><Technical locale={locale}><Field label={c.project}>{p.projectId}</Field></Technical></li>)}</ul>}
    </SectionCard>
    <SectionCard title={c.providers} description={c.connectionOnly}><dl className={dataClass}><Field label="OpenAI API"><Label value={openai?.state ?? null} locale={locale}/></Field><Field label="ChatGPT"><Label value={chatStatus} locale={locale}/></Field><Field label={`OpenAI · ${c.selectedModel}`}>{limits?.model ?? c.unknown}</Field><Field label={`ChatGPT · ${c.selectedModel}`}>{chatgpt?.state === 'available' ? chatgpt.status.selectedModel ?? c.unknown : c.unknown}</Field></dl><p className="mt-3"><Link className={linkClass} href="/settings/integrations">{c.integrations}</Link></p></SectionCard>
    <SectionCard title={c.budgets} description={c.limitsHelp}>
      {!limits ? <p>{c.noLimits}</p> : <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-3"><Field label={c.maxContextBytes}>{limits.maxContextBytes}</Field><Field label={c.maxInputTokens}>{limits.maxInputTokens}</Field><Field label={c.maxOutputTokens}>{limits.maxOutputTokens}</Field><Field label={c.maxInvocationCostUsdMicros}><Money value={limits.maxInvocationCostUsdMicros} locale={locale}/></Field><Field label={c.dailyBudgetUsdMicros}><Money value={limits.dailyBudgetUsdMicros} locale={locale}/></Field></dl>}
      <p className="mt-3"><Link className={linkClass} href="/usage">{c.usageLink}</Link></p>
    </SectionCard>
    <SectionCard title={c.permissions}><p>{v.runtimeDispatchAllowed === false ? c.executionLocked : c.unknown}</p><p className="my-2 text-sm text-ink-2">{c.separateAuthority}</p><Link className={linkClass} href="/security">{c.securityLink}</Link></SectionCard>
    <SectionCard title={c.system}><p>{c.readAvailable}</p><p className="mt-2 text-sm text-ink-2">{c.planned}</p><Technical locale={locale}><Field label={c.workspace}>{v.workspaceName}</Field><Field label="runtimeDispatchAllowed">{String(v.runtimeDispatchAllowed)}</Field><Field label={c.provider}>{openai?.state ?? c.unknown} / {chatStatus ?? c.unknown}</Field><Field label={c.confirmed}>{v.providerBilling}</Field></Technical></SectionCard>
  </div>;
}
