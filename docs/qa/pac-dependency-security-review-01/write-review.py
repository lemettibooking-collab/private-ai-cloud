import json,hashlib,subprocess,os
from pathlib import Path
r=Path.cwd();out=Path('/private/tmp/PAC-DEPENDENCY-SECURITY-REVIEW-01');before=json.loads((out/'BEFORE.json').read_text());audit=json.loads((out/'audit-full.json').read_text());prod=json.loads((out/'audit-production.json').read_text());lock=json.loads((r/'package-lock.json').read_text());graph=json.loads((out/'EXACT-SPAWN-GRAPH.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
source_digest=hashlib.sha256(json.dumps(before['files'],sort_keys=True,separators=(',',':')).encode()).hexdigest()
advisories=[{'id':'GHSA-ghv9-86vm-4v8m','package':'cross-spawn','installed':'7.0.6','affected_7x':'>=7.0.0 <7.1.0','patched_7x':'7.1.0','affected_6x':'<6.0.7','patched_6x':'6.0.7','os':'Windows cmd.exe only','url':'https://github.com/advisories/GHSA-ghv9-86vm-4v8m'}, {'id':'GHSA-m6qr-m48x-3xhh','package':'cross-spawn','installed':'7.0.6','affected_7x':'>=7.0.4 <7.1.0','patched_7x':'7.1.0','affected_6x':'=6.0.6','patched_6x':'6.0.7','os':'Windows cmd.exe only','url':'https://github.com/advisories/GHSA-m6qr-m48x-3xhh'}, {'id':'GHSA-w3gc-668g-rf8f','package':'cross-spawn','installed':'7.0.6','affected_7x':'>=7.0.0 <7.1.1','patched_7x':'7.1.1','affected_6x':'<6.0.8','patched_6x':'6.0.8','os':'Windows cmd.exe only','url':'https://github.com/advisories/GHSA-w3gc-668g-rf8f'}, {'id':'GHSA-r28c-9q8g-f849','package':'postcss','installed':'8.5.15 root dev / 8.5.23 Next production','affected':'<=8.5.17','patched':'8.5.18','os':'OS-independent filesystem path handling','url':'https://github.com/postcss/postcss/security/advisories/GHSA-r28c-9q8g-f849'}, {'id':'GHSA-fxqj-rqcc-2cmp','package':'postcss','installed':'8.5.15 root dev / 8.5.23 Next production','affected':'<=8.5.22','patched':'8.5.23','os':'OS-independent filesystem path handling','url':'https://github.com/postcss/postcss/security/advisories/GHSA-fxqj-rqcc-2cmp'}, {'id':'GHSA-g3hv-75wg-m249','package':'minimatch','installed':'10.2.5 nested / 3.1.5 root','affected':'>=7.0.0 <11.0.1 (GitHub reviewed/NPM range)','patched':'11.0.1','maintainer_page_note':'maintainer page version field names10.2.6; description discusses that release; broader reviewed range retained conservatively','conditions':'attacker patterns with optimizationLevel>=2','url':'https://github.com/advisories/GHSA-g3hv-75wg-m249'}, {'id':'GHSA-c859-jr93-m5j4','package':'minimatch','installed':'10.2.5 nested / 3.1.5 root','affected':'>=7.4.0 <=11.0.7','patched':'11.0.8','conditions':'escape output reused as trusted literal matching/authorization','url':'https://github.com/isaacs/minimatch/security/advisories/GHSA-c859-jr93-m5j4'}]
conditions=[
'Only the exact Owner-reviewed consolidation source and separately reviewed CI/governance delta; no arbitrary descendant, fork or untrusted PR coverage.',
'CI remains Linux Ubuntu; macOS exception covers trusted local development only. No Windows CI/development execution under this disposition.',
'No untrusted generated-code build/test/lint/QA, CSS/source-map processing or executable configuration is admitted by this disposition.',
'No provider credentials, production DB access, private host mounts, Docker socket grants or new runtime/executor/finance authority.',
'Preserve exact lock/package/config source bindings and full immutable source manifest; fail closed on unknown audit/network/parse/integrity results.',
'Fresh full and production raw audits, original exit codes and stderr evidence must remain visible and retained; production vulnerability set must stay empty.',
'Every current advisory ID/range/severity/node and changed TypeScript-ESLint effect list remains in the exact reviewed signature; never match only counts.',
'Expiration:2026-12-13T23:59:59+03:00, or immediately on scope/OS/lock/config/advisory/source-trust change or suspected exploitation, whichever first.',
'Windows requires cross-spawn7.1.1+ and independent review of Next vendored copy before enablement; root override alone cannot patch vendored code.',
'Generated-code QA remains blocked until PostCSS8.5.23+ is verified on every actual processing path or a separately approved, tested containment exception exists.'
]
review={'task':'PAC-DEPENDENCY-SECURITY-REVIEW-01','date':'2026-12-06','timezone':'Europe/Moscow','mode':'read-only; evidence artifacts outside repository only','verdict':'CONDITIONAL PASS','verdict_scope':'known Owner-reviewed source on Linux CI and trusted macOS local development only; no publication authorization','integration_current_status':'BLOCKED until gate/evidence conditions implemented and separately reviewed','head':before['head'],'head_tree':subprocess.check_output(['git','rev-parse','HEAD^{tree}'],env={**os.environ,'GIT_OPTIONAL_LOCKS':'0'},text=True).strip(),'source_files':len(before['files']),'source_inventory_digest':source_digest,'package_sha256':before['files']['package.json'],'lock_sha256':before['files']['package-lock.json'],'audit_results':json.loads((out/'AUDIT-RESULTS.json').read_text()),'advisories':advisories,'graph':graph,'conditions':conditions,'behavioral_results':json.loads((out/'BEHAVIORAL-RESULTS.json').read_text()),'command_boundary_results':json.loads((out/'COMMAND-BOUNDARY-RESULTS.json').read_text()),'prepared_gate_finding':json.loads((out/'GATE-OUTPUT-FINDING.json').read_text()),'review_independence_limit':'The prepared CI helper was authored by this assistant in the preceding implementation turn. This read-only third-party dependency disposition does not independently accept that helper implementation; its corrective diff needs a different reviewer. No library/dependency fixes were authored here.'}
(out/'DISPOSITION.json').write_text(json.dumps(review,indent=2)+'\n')
findings=[]
for n,v in audit['vulnerabilities'].items():
 paths=v['nodes'];findings.append({'name':n,'severity':v['severity'],'range':v['range'],'installed':[{'path':p,'version':lock['packages'][p]['version'],'dev':lock['packages'][p].get('dev',False)} for p in paths],'via':v['via'],'effects':v['effects']})
(out/'COMPLETE-FINDINGS.json').write_text(json.dumps({'npm_package_records':10,'unique_advisories':7,'records':findings},indent=2)+'\n')
report=f'''PAC-DEPENDENCY-SECURITY-REVIEW-01
Read-only security disposition,2026-12-06 Europe/Moscow

VERDICT: CONDITIONAL PASS, restricted to exact known Owner-reviewed source on
Linux CI and trusted macOS local development. This is not permission to publish,
run AI, deploy or process untrusted generated code. PAC-BASELINE-INTEGRATION-02
remains BLOCKED until the explicit unblocking conditions below are satisfied.
Windows and untrusted generated-code QA are outside the conditional pass.

Review provenance: this is a fresh read-only assessment of third-party dependency
facts, installed source and application trust paths. The prepared CI helper was
authored by this assistant in the preceding implementation turn. Accordingly this
report does not count as independent acceptance of that helper's implementation;
its corrective delta needs a different reviewer. No dependency/library fix is
being authored or self-gated by this review.

A. EXACT BASELINE AND GRAPH

Branch feature/development-agent-module; HEAD {before['head']}.
Committed tree {review['head_tree']}. Also inspected all1045 current source files,
including the uncommitted CI/governance proposals. Inventory digest {source_digest}.
package.json SHA256 {review['package_sha256']}.
package-lock.json SHA256 {review['lock_sha256']}.

One npm-installed cross-spawn instance:
  private-ai-cloud@0.1.0
    dev eslint requirement ^9 -> installed eslint9.39.4
      cross-spawn requirement ^7.0.6 -> installed cross-spawn7.0.6
        path-key3.1.1
        shebang-command2.0.0 -> shebang-regex3.0.0
        which2.0.2 -> isexe2.0.0

Every installed version matches the lock. ESLint is the only lockfile dependency
that directly requires cross-spawn. Installed graph and lock/integrity fields are
in installed-graph.json and EXACT-SPAWN-GRAPH.json.

Next16.4.6 additionally vendors cross-spawn in
node_modules/next/dist/compiled/cross-spawn. Its metadata declares no version.
Bundled source SHA256 {graph['bundled_next_copy']['sha256']}.
Its Windows dispatch is source-visible, and Next references it for compiler/helper,
diagnostic and telemetry operations. This is a separate inventory item, not an
extra installed npm7.0.6 instance. Production-only audit does not attest vendored
code, and a root npm override does not replace this bundle.

B. ADVISORIES, OS AND TRUST BOUNDARIES

Official GitHub reviewed records:
- GHSA-m6qr-m48x-3xhh: affected >=7.0.4,<7.1.0 and6.0.6; patched7.1.0/6.0.7.
  https://github.com/advisories/GHSA-m6qr-m48x-3xhh
- GHSA-w3gc-668g-rf8f: affected >=7.0.0,<7.1.1 and<6.0.8; patched7.1.1/6.0.8.
  https://github.com/advisories/GHSA-w3gc-668g-rf8f
- Existing GHSA-ghv9-86vm-4v8m:7.x affected<7.1.0; patched7.1.0.
  https://github.com/advisories/GHSA-ghv9-86vm-4v8m

All concern Windows cmd.exe processing under their stated command/argument
conditions. Installed7.0.6 is affected by version. A shared package severity of
critical is retained; OS non-applicability does not lower advisory severity.

Linux CI: the Windows parser branch is unreachable. Prepared runners are
ubuntu24.04; generic quality uses ubuntu-latest. The exact known-reviewed-source
checks can receive the conditional disposition while preserving all gates.
Linux VPS: root npm cross-spawn is dev-only and omitted by Docker's production
install. Next's bundled copy remains a separate component; these Windows paths
are not applicable to Linux. No VPS/container was contacted in this review, and
no claim is made that production audit covers every bundled component.
macOS local development: same non-Windows branch result. Only trusted repository
scripts/configuration are covered; developer credentials are not protected from
arbitrary repository code by this conclusion.
Windows current/future development or CI: affected if the relevant command/args
reach cmd.exe. No exception granted. Patch the root instance and independently
inventory/fix/verify vendored Next behavior before enabling Windows.

External behavioral harness ran the actual installed cross-spawn parser with
linux/darwin contexts, hostile-looking command/argument sentinels, and a simulated
win32 positive control. Six non-Windows cases avoided all Windows resolver/escape
calls; the win32 control selected cmd.exe. This is branch-reachability evidence,
not native Windows exploitation or a patched-release compatibility test.

Application reachability inspection:
- ESLint cross-spawn calls are in explicit env-info diagnostics and inspect-config
  handling; normal fixed npm run lint does not select those CLI options.
- Knowledge/task text does not enter a direct application cross-spawn import or
  shell command. Knowledge files are data; no direct HTTP CSS build route found.
- PAC's Git driver uses fixed /usr/bin/git, argument arrays, shell:false, bounded
  outputs/time and sanitized Git environment. Its local verification command
  parser admits exact known commands/bounded test paths, not arbitrary CLI flags.
- Eleven actual command-parser checks denied shell concatenation, env-info,
  inspect-config, arbitrary npm prefixes and traversal; no command was executed.
- This is not proof arbitrary repository code is harmless. Tests, JS/TSX modules,
  package scripts, config, filenames/globs and generated content can execute code
  or influence a build. On Windows they could call cross-spawn directly. On every
  OS code can call native child_process without cross-spawn. Allowed command names,
  shell:false, reviewed file manifests and narrow write paths are not a sandbox.

C. COMPLETE EXISTING-FINDINGS REASSESSMENT

Fresh independent npm11.8.0 audits on isolated exact package/lock copies:
full exit1:10 dev package records,8 moderate/1 high/1 critical,7 unique advisory
IDs. Production exit0:0 findings. Full risk records exactly match the integration
review's fresh snapshot. Raw JSON, raw stderr and actual exit codes are retained;
none of the records or severities was suppressed. Ten records are not ten unique
vulnerabilities. The two new advisories stay under the already-critical
cross-spawn package record, so aggregate counts alone missed the change.

PostCSS: root8.5.15, dev through @tailwindcss/postcss4.3.1, which pins8.5.15;
Next's separate production copy8.5.23. GHSA-r28c-9q8g-f849 affects<=8.5.17,
fixed8.5.18; GHSA-fxqj-rqcc-2cmp affects<=8.5.22, fixed8.5.23.
  https://github.com/postcss/postcss/security/advisories/GHSA-r28c-9q8g-f849
  https://github.com/postcss/postcss/security/advisories/GHSA-fxqj-rqcc-2cmp

These are OS-independent source-map filesystem boundaries. A synthetic-only
external harness reproduced root8.5.15 reading a valid .map outside the CSS
fixture directory, both absolute-without-from and relative traversal-with-from.
Installed8.5.23 rejected both and accepted an in-directory control. Explicit
map:false blocked the old auto-load path. No real secret/map was read. The root
build plugin remains vulnerable even though the Next-owned copy is patched.
Known reviewed source/builds have no identified attacker-CSS ingress; untrusted
CSS/generated source/repositories are not accepted. Immediate fix or separately
approved tested isolation is required BEFORE such QA. Do not waive this because
CSS is dev-only or write scopes exclude .css: arbitrary generated JS/TSX/test
execution can have broader effects.

Minimatch: root3.1.5 is outside these two ranges; TypeScript-ESLint's nested10.2.5
is flagged. GHSA-g3hv-75wg-m249 reviewed range>=7,<11.0.1, patched11.0.1,
requires attacker patterns and optimizationLevel>=2. Its maintainer page's narrow
version field names10.2.6, whereas the reviewed/npm range is broader; retain the
conservative flag for10.2.5. GHSA-c859-jr93-m5j4 affects>=7.4.0,<=11.0.7,
fixed11.0.8; actual installed escape('!secret.txt') produced a negated pattern
matching another filename in the bounded test. No PAC runtime authorization use
of minimatch/escape was found. TypeScript-ESLint's actual call uses dot:true with
no level2 setting; configuration remains trusted. Never use glob escape as an
authorization boundary or allow arbitrary untrusted patterns/configuration.
  https://github.com/advisories/GHSA-g3hv-75wg-m249
  https://github.com/isaacs/minimatch/security/advisories/GHSA-c859-jr93-m5j4

All eight moderate package records remain: @tailwindcss/postcss; the six records
@typescript-eslint/eslint-plugin,parser,type-utils,typescript-estree,utils and
typescript-eslint; plus nested minimatch. The PostCSS root record remains high;
cross-spawn remains critical. COMPLETE-FINDINGS.json preserves exact paths.

Changed audit effects: @typescript-eslint/utils now names eslint-plugin as well
as typescript-eslint; type-utils effects becomes empty. Installed8.62.0 plugin
still directly depends on BOTH utils and type-utils. No package/lock graph changed.
An empty effects list is not proof of removal/fix, and a new effect is not itself
a new code-installation change. Retain the current exact metadata signature and
underlying minimatch findings; do not zero or omit these records.

D. MINIMAL OPTIONS AND RECOMMENDATION

Recommended immediate disposition: retain the exact lock temporarily for the
known Owner-reviewed Linux consolidation verification, with all conditions below.
This addresses OS applicability, not severity, and grants no runtime/publication
power. No urgent Linux VPS patch is established solely by the new Windows-only
advisories. Do not postpone fixes past Windows enablement or generated-code QA.

Minimal root cross-spawn remediation for a separately authorized task: resolve
existing ESLint child to exact7.1.1 (not merely7.1.0) within ^7.0.6. Official npm
7.1.1 metadata is saved; helper dependency ranges remain path-key^3.1.0,
shebang-command^2.0.0,which^2.0.1; Node>=8 fits pinned24.22.2. Prefer a scoped
transitive lock refresh with no new root dependency. If explicit reproducibility
is needed, a narrowly scoped overrides entry eslint -> cross-spawn7.1.1 is an
option requiring its own package/lock diff review. Do not run audit fix or impose
a broad global override. Root remediation does not fix a vendored Next copy.
No package installation, proposed-version compatibility test or fix was run here.

PostCSS: verified @tailwindcss/postcss4.3.2 changes its PostCSS spec to ^8.5.15
and aligns its Tailwind/node/oxide family to4.3.2. It permits a fixed8.5.23+ but
does not guarantee the lock resolves a fixed version. A later coherent family
update must verify actual resolved PostCSS>=8.5.23 on EVERY processing path.
Forcing the current parent's exact8.5.15 pin via a blanket override is not the
preferred compatibility route. No unrelated Next/SDK/framework upgrade is needed
for the root-instance proposal. Test trusted builds and synthetic traversal
regressions in isolated fixtures before acceptance.

Minimatch: prefer a coherent TypeScript-ESLint parent update that permits and
actually resolves11.0.8+. Registry metadata currently shows estree8.74.0 with
minimatch^11.0.1, which permits11.0.8, but the complete family and ESLint/Next-config
compatibility still need review/testing. Do not force11.x into an installed^10.2.2
requirement or update only one tightly coupled8.62.0 package. No automatic major
override is accepted. These are candidate remediation options, not proven fixes.

E. RESIDUAL RISK AND EXPIRATION

The conditional disposition expires2026-12-13 at23:59:59 Europe/Moscow, or earlier
on OS/source/lock/config/advisory/trust changes or suspected exploitation. It
covers only this frozen source plus separately reviewed integration corrections.
It is not a permanent allowance for an arbitrary future descendant or fork.

Required conditions:
''' + '\n'.join(f'{i+1}. {c}' for i,c in enumerate(conditions)) + f'''

CI controls must remain: Node24.22.2/npm11.8.0, fresh npm ci, complete source and
historical-object integrity checks, root-frozen manifest/checker outside writable
source, read-only GitHub token/persist-credentials:false, pacverify execution,
clean environment, bounded proxy/firewall policy, deterministic mock providers,
full security/unit/PG/default-build/Docker checks and verified cleanup. The generic
quality workflow lacks the same dedicated pacverify restriction; it is covered
only for reviewed source and is not certified for untrusted PR/generated code.
Proxy hostname allowlists and before/after hashes do not form a generic sandbox.
No acceptance derives from producer-authored summaries or editable task text.

F. PREPARED CI-GATE FINDINGS AND INDEPENDENCE LIMIT

GATE-01: actual dependency-disposition.mjs captures raw npm audit output but does
not stream or persist it; on success only a summary is printed, and on failure a
fixed label discards the raw reason/evidence. An isolated fake-npm test confirmed
full audit exit1, production exit0, helper exit0 with no raw audit JSON/advisory
IDs in its output and no raw artifact written. This violates this review's audit
visibility requirement. Do not remove the gate, ignore its failure, or change
historical fixture files to make it pass.

The helper also has no explicit conditional expiry/OS/trust-scope enforcement;
merely replacing its historical snapshot with new counts is insufficient. Its
exact JSON comparator currently correctly rejects the new signature. Preserve
that fail-closed behavior while adding a reviewed, dated disposition and raw
evidence retention. The prior script's npm exit1 handling must be reported as a
known-findings disposition, not represented as a clean audit or generated-code
QA permission. This report does not self-accept the earlier-authored helper.

G. EXACT UNBLOCKING INSTRUCTIONS

1. In a separately authorized integration continuation, save this disposition,
fresh full/prod raw JSON, official advisory/release references, source/lock hashes,
OS/trust scope and expiry as NEW immutable review evidence. Preserve old reports
and old audit snapshots unchanged. Do not execute changes during this read-only task.
2. Correct scripts/verification/dependency-disposition.mjs: select the new reviewed
snapshot/descriptor; retain full advisory IDs/ranges/severities/node/effect data;
require production0, current lock/package bindings, approved OS and unexpired
known-source scope. Unknown/new/removed/changed findings must require fresh review.
No blanket severity/count allowlist or automatic acceptance of advisory drift.
Stream/persist BOTH raw audit outputs, actual exits and safe stderr evidence.
Use an explicit CONDITIONAL disposition label for retained findings.
3. Correct .github/workflows/pac-owner-ui.yml to retain/upload the audit and gate
evidence BEFORE cleanup. Preserve every existing quality/security/PG/Docker check,
least-privilege permission, isolation, credential and network restriction. Do not
allow a task/provider/public input to choose a waiver or the expected snapshot.
4. Add meaningful separate review tests for exact accepted fixture, new advisory,
changed range/severity/effects, nonzero prod result, missing/invalid/truncated
report, audit/network error, wrong lock/source, expired disposition, Windows,
untrusted-code scope, descriptor tampering and raw-output retention on failure.
Have a DIFFERENT reviewer gate this CI corrective diff; the preceding author
cannot self-declare that implementation accepted.
5. Regenerate complete self-safe candidate file/commit/tree manifests after the
reviewed governance/CI changes. Verify runtime/finance/tenant/Executor/recovery
hashes, safeLabel exclusion and preserved backups. Run safe supported local checks.
6. Only when the original integration task's conditions hold, recheck actual remote
head and normal fast-forward eligibility, publish under its existing conditional
Owner authorization and observe required GitHub Actions on EXACT published SHA.
This review makes no Git changes or publication. All hosted gates must pass; no
final acceptance follows from production-only0 or this conditional disposition.
7. Before Windows use or untrusted generated-code QA, complete the separately
scoped remediation/isolation work above and obtain its independent gate. A scoped
Linux disposition cannot be reused for those boundaries.

READ-ONLY EVIDENCE AND LIMITS

14 actual parser/map/minimatch checks plus11 real command-parser checks passed;
no executable command was spawned by those checks, no real secret/map was read.
The output-omission test ran only synthetic fake npm child processes, without
network. Native Windows execution was not performed. Fresh audits used only the
public npm registry and isolated unchanged package/lock copies. No full app
regression/CI run is claimed as newly reproduced; prior3658/976 results remain
attributed integration evidence. No dependency install/fix, source/test/migration
change, Git mutation/push, VPS operation, live model or runtime-grant access.

FINAL: CONDITIONAL PASS for the stated OS/trust-scoped dependency disposition.
Current integration/publication is still BLOCKED until steps1–6 are satisfied.
'''
(out/'REPORT.txt').write_text(report)
print(json.dumps({'verdict':'CONDITIONAL PASS','report':str(out/'REPORT.txt'),'source_inventory_digest':source_digest,'fresh_audit_package_records':10,'unique_advisories':7,'production_findings':0,'integration_publication':'BLOCKED pending gated correction'},indent=2))
