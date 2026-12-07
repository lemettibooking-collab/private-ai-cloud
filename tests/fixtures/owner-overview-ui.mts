// Actual JSX rendered against explicit synthetic public projections; no live auth/DB/provider.
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import type { OwnerPlatformView } from '../../lib/composition/owner-platform-console';
import type { Locale } from '../../lib/i18n/locale';
import type { OwnerConsoleShell } from '../../lib/composition/owner-console-read';
const require = createRequire(import.meta.url);
const ts = require('typescript') as typeof import('typescript');
const React = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const root = fileURLToPath(new URL('../../', import.meta.url));
export type AvailableOverview = Extract<OwnerPlatformView, { state: 'available' }>;
export function overviewFixture(): AvailableOverview {
  const project = { projectId: 'project-a', displayName: 'Sample project A', status: 'active' as const, repository: { url: 'https://github.com/example/project-a', defaultBranch: 'main' } };
  return {
    state: 'available', workspaceName: 'WORKSPACE_SENTINEL_NOT_IN_HEADER', projects: [project], selected: project,
    filters: { model: '', period: '30', status: '' }, runtimeDispatchAllowed: false, providerBilling: 'not_integrated',
    security: { recoveryTasks: 0, pendingGates: 0, recoveryExposures: 0, fencedAttempts: 0, pilotReceipt: 'not_inspected' },
    invocations: [], exposures: [], approvals: [], audit: [], truncated: { invocations: false, exposures: false, approvals: false, audit: false },
  };
}
export function overviewRenderer(locale: Locale, view: OwnerPlatformView = overviewFixture(), options: { baseline?: boolean; provider?: unknown; chatgpt?: unknown } = {}) {
  const cache = new Map<string, Record<string, unknown>>();
  const calls = { filters: [] as unknown[], provider: 0, chatgpt: 0 };
  const link = ({ children, href, ...props }: { children?: import('react').ReactNode; href: string }) => React.createElement('a', { ...props, href }, children);
  const mocks: Record<string, unknown> = {
    'next/link': { default: link },
    'next/image': { default: (input: Record<string, unknown>) => { const props = { ...input }; delete props.preload; delete props.unoptimized; return React.createElement('img', props); } },
    'next/navigation': { usePathname: () => '/security', useRouter: () => ({ refresh() {} }) },
    '@/components/shell/app-shell': { AppShell: ({ children, selectedProject }: { children?: import('react').ReactNode; selectedProject?: { projectId: string } | null }) => React.createElement('div', { 'data-project': selectedProject?.projectId ?? 'all' }, children) },
    '@/lib/i18n/locale.server': { getI18n: async () => ({ locale }) },
    '@/lib/composition/owner-platform-console.server': { loadOwnerPlatformConsole: async (filters: unknown) => { calls.filters.push(filters); return view; } },
    '@/lib/composition/openai-api-access.server': { loadOpenAIApiAccess: async () => { calls.provider++; return options.provider ?? { state: 'not_connected', limits: null, executionAvailable: false }; } },
    '@/lib/composition/chatgpt-integration.server': { loadChatGPTIntegration: async () => { calls.chatgpt++; return options.chatgpt ?? { state: 'unavailable' }; } },
  };
  function load(path: string): Record<string, unknown> {
    const full = resolve(root, path);
    if (cache.has(full)) return cache.get(full)!;
    const baselineFiles = ['app/security/page.tsx', 'app/usage/page.tsx', 'app/settings/page.tsx', 'components/shell/topbar.tsx'];
    const source = options.baseline && baselineFiles.includes(path)
      ? execFileSync('git', ['show', `HEAD:${path}`], { cwd: root, encoding: 'utf8' }) : readFileSync(full, 'utf8');
    const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    const exports: Record<string, unknown> = {}; cache.set(full, exports);
    new Function('require', 'exports', output)((name: string) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (['react', 'react/jsx-runtime'].includes(name)) return require(name);
      if (name.startsWith('@/') || name.startsWith('.')) {
        const candidate = name.startsWith('@/') ? resolve(root, name.slice(2)) : resolve(dirname(full), name);
        const file = [candidate, candidate + '.ts', candidate + '.tsx'].find(p => existsSync(p));
        if (!file || /\/lib\/(?:db|composition|providers|integrations)\//u.test(file)) throw Error('Unexpected non-presentation import');
        return load(file.slice(root.length));
      }
      if (name === 'node:util/types') return require(name);
      throw Error('Unexpected dependency: ' + name);
    }, exports);
    return exports;
  }
  return {
    calls,
    load,
    async page(route: 'security' | 'usage' | 'settings', raw: Record<string, unknown> = {}) {
      const page = load(`app/${route}/page.tsx`).default as (props: unknown) => Promise<import('react').ReactNode>;
      return renderToStaticMarkup(await page({ searchParams: Promise.resolve(raw) }));
    },
    async loading(route: 'security' | 'usage' | 'settings') {
      const page = load(`app/${route}/loading.tsx`).default as () => Promise<import('react').ReactNode>;
      return renderToStaticMarkup(await page());
    },
    topbar(shell: OwnerConsoleShell) {
      const topbar = load('components/shell/topbar.tsx').Topbar as (props: unknown) => import('react').ReactNode;
      const messages = load('lib/i18n/messages.ts').messages as Record<Locale, unknown>;
      return renderToStaticMarkup(topbar({ shell, selectedProject: view.state === 'available' ? view.selected : null, locale, t: messages[locale] }));
    },
  };
}
