# PAC-BASELINE-INTEGRATION-02 — BLOCKED

2026-12-06, Europe/Moscow. Local consolidation and two exact UX commits completed.
Publication stopped at the Owner's explicit security/check failure condition.
No push, CI dispatch, main merge, new feature branch, rebase, force operation,
worktree/stash/archive removal, VPS change or live provider operation occurred.

## Committed development line

Approved application baseline: `c778790777db18bf97d397ee97fca8cdd5e7cb28`; image
`sha256:1634b31c419239d7429810d96dd1c03fbd07c00e803cd38e44afb91bf77e028b`.
Owner supplied verified healthy containers and matching 29 migration checksums;
VPS checkout `8e89e034` is not the application source. No VPS contact was made here.

The existing branch fast-forwarded from94306785c100dc00eb0d41a28f84fe5b6bad63c7
through the accepted ancestry to exact c778790, then received:

- `aacc7a0cd7101400551f4929d7270a3ca5f95593` — fix(ui): explain unavailable Pilot prerequisites; exactly four reviewed paths.
- `52814a18d9d4376d23e2888295deb34ada6a69af` — feat(ui): consolidate reviewed Owner Console overviews; exactly twelve reviewed paths.

Current committed tree: `1452479ba7f6b48ea767a9ccbd0a42abe1b45027`,
1035 files. COMMITS.json and HEAD-FILES.json contain modes, Git blobs
and complete SHA-256 file manifests. Both overlay sets match the frozen E2E bytes.

Exact committed paths after the baseline:

- app/workflows/development-execution/pilot/page.tsx
- lib/i18n/controller-pilot-copy.ts
- tests/pg/owner-controller-pilot.test.mts
- tests/pilot-unavailable-ux.test.mts
- app/security/loading.tsx
- app/security/page.tsx
- app/settings/loading.tsx
- app/settings/page.tsx
- app/usage/loading.tsx
- app/usage/page.tsx
- components/domain/owner-console/platform-overviews.tsx
- components/domain/owner-console/platform-presentation.ts
- components/shell/topbar.tsx
- lib/i18n/owner-overview-copy.ts
- tests/fixtures/owner-overview-ui.mts
- tests/owner-overview-ux.test.mts

## Preservation and scope

Independently verified all five archive SHA-256 digests in $HOME/PAC-backups,
every source/PR2 tar member, the manifest bindings, complete Git bundle and all
3,128 original source files before modifications. Ten dirty tracked variants
were copied to holding before individually restoring current-HEAD bytes;433
untracked files were individually verified and relocated to holding (136 baseline
collisions plus excluded/supporting records). No original worktree or archive
was deleted. Full actions and hashes are in PRESERVED-EXCLUDED.json; original
archives remain durable and the additional holding directory is /private/tmp/PAC-BASELINE-INTEGRATION-02/holding.

Both original UI/E2E worktrees remain byte-identical to their saved inventories.
Runtime, finance, provider, recovery, tenant, dependency/lockfile and all29 migration
source files match c778790. The safeLabel proposal and temporary diagnostic probes
were excluded. No new SQL was created, and no existing database was migrated.
PostgreSQL tests initialized only a new disposable fixture cluster, then stopped
and removed it with zero remaining fixture databases.

## Checks

- Exact Node24.22.2/npm11.8.0; fresh npm ci: PASS,380 packages.
- Lint: PASS, one unchanged _sequence warning; typecheck: PASS.
- Full unit:3658/3658 PASS; full PostgreSQL:976/976 PASS; no skips.
- Standard npm run build: PASS with default Turbopack.
- Pilot focused:14/14; combined Owner/i18n/visual/Pilot:57/57 PASS.
- New dependency comparator attack checks:7/7 plus actual fresh-drift denial.
- Workflow YAML structure: PASS. No final hosted source-integrity/Docker claim.
- git diff --check: PASS. External logs/hashes are in VERIFICATION.json.

Initial local audit attempts encountered an npm duplicate-config argument error
(corrected before any CI commit), sandbox DNS failure, and a too-short metadata
time budget. Those attempts were preserved. Fresh network-enabled audit completed
and revealed actual advisory drift; it is not being dismissed as runner noise.

## Blocking dependency drift

Fresh full audit retains10 affected dev package records (8 moderate/1 high/1 critical),
production-only audit0. However cross-spawn's recorded affected range changed
from7.0.0–7.0.6 to7.0.0–7.1.0, with two additional advisory objects:

- [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh): Windows argument injection; affected >=7.0.4,<7.1.0.
- [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f): Windows command injection; affected >=7.0.0,<7.1.1.

The two TypeScript-ESLint package effect lists also differ. DEPENDENCY-DRIFT.json
preserves exact historical/current records. Both advisories describe Windows
conditions; no Linux exploit is asserted. Their applicability and the changed
range nevertheless need independent updated disposition. Existing root PostCSS
and other conditional generated-code QA gates remain unresolved; production-only
zero is not a waiver. No audit-fix, dependency change or new exception was applied.
The proposed gate correctly rejects current findings against the old disposition.

## Pending, uncommitted work

Canonical Roadmap/index and a supporting prerequisites document are prepared:
mandatory Epic Roadmap before first autonomous run,0030–0033 allocation and Security
Policy Generation deferred to the next available contiguous number. No architecture
implementation or independent design acceptance is claimed.

The existing reviewed pac-owner-ui workflow is prepared for the single development
branch, retaining Linux quality/PG/Docker isolation and adding explicit security
and dependency checks. A separate integration manifest/checker preserves historical
candidate manifests unchanged. These changes and this report remain uncommitted
because the dependency gate failed. The complete pending-tree manifest is
CANDIDATE-MANIFEST.sha256; the future checker requires that tree to be committed
before it can establish a green commit-bound integrity receipt.

## GitHub and next boundary

Remote development remains3808cbaebb2a71d7a984eff55de7628185b36ee9. No Actions runs
exist for local head52814a18d9d4376d23e2888295deb34ada6a69af because it was not pushed.
[Run47523886520](https://github.com/lemettibooking-collab/private-ai-cloud/actions/runs/47523886520)
is the previously successful c778790 baseline run only; it is not current-head proof.
No final acceptance is claimed.

Next required step: independently review the fresh dependency drift and provide
an updated explicit disposition or separately scoped remediation. Then review and
commit the pending governance/CI artifacts, regenerate the manifest, verify scope,
recheck remote head/fast-forward and publish only under the Owner's existing
conditional authorization. Observe all required Actions gates on that exact head.

**Final verdict: BLOCKED.** Source/UX consolidation is local; publication and final
acceptance remain blocked by the unsatisfied dependency-security gate.
