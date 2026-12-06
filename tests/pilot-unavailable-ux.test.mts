import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import type { OwnerControllerPilotView } from "../lib/composition/owner-controller-pilot";
const require = createRequire(import.meta.url);
const ts = require("typescript") as typeof import("typescript");
const { renderToStaticMarkup } = require("react-dom/server") as typeof import("react-dom/server");
const { controllerPilotCopy } = await import(new URL("../lib/i18n/controller-pilot-copy.ts", import.meta.url).href) as typeof import("../lib/i18n/controller-pilot-copy");
const pilot = await import(new URL("../lib/composition/owner-controller-pilot.ts", import.meta.url).href) as typeof import("../lib/composition/owner-controller-pilot");
async function render(locale: "ru" | "en", view: OwnerControllerPilotView) {
  const source = await readFile(new URL("../app/workflows/development-execution/pilot/page.tsx", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const deps: Record<string, unknown> = {
    "react/jsx-runtime": require("react/jsx-runtime"),
    "@/lib/i18n/locale.server": { getI18n: async () => ({ locale }) },
    "@/lib/i18n/controller-pilot-copy": { controllerPilotCopy },
    "next/server": { connection: async () => {} },
    "@/lib/composition/owner-controller-pilot.server": { loadOwnerControllerPilot: async () => view },
    "./actions": { ownerControllerPilotAction: () => { throw Error("unexpected action"); } },
  };
  const exports: { default?: () => Promise<import("react").ReactNode> } = {};
  new Function("require", "exports", code)((name: string) => { assert.ok(Object.hasOwn(deps, name), name); return deps[name]; }, exports);
  return renderToStaticMarkup(await exports.default!());
}
const explanations = {
  ru: "Одобрение FeaturePlan не запускает AI. Pilot требует отдельной серверной авторизации и подготовки окружения.",
  en: "FeaturePlan approval does not start AI. Pilot requires separate server authorization and environment preparation.",
};
for (const locale of ["ru", "en"] as const) test(`Pilot unavailable (${locale}) explains prerequisites without claiming approval or revealing internals`, async () => {
  const view = pilot.pilotUnavailable();
  assert.deepEqual(view, { status: "unavailable", runtimeDispatchAllowed: false });
  const html = await render(locale, view);
  assert.ok(html.includes(explanations[locale]));
  assert.doesNotMatch(html, /<form|<button|<input|<dl|grant|\.config|credential|ENOENT|exception|Owner approved|Your FeaturePlan is approved|Ваш.*утвержд/iu);
  assert.ok(!html.includes(controllerPilotCopy[locale].plan));
  const observed = await render(locale, { status: "observed", runtimeDispatchAllowed: false });
  assert.ok(!observed.includes(explanations[locale]));
});
