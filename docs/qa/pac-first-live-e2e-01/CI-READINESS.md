# PAC-FIRST-LIVE-E2E-01 — Integration and Linux CI readiness

Date: 2026-12-03 (Europe/Moscow). Branch: `ci/pac-first-live-candidate-01`. Parent: `7a623a53c07bda2b4b15b96bce100fa3382a5d51`.

**READY FOR ONE SEPARATELY AUTHORIZED PUSH; READY FOR RE-GATE in Linux CI.** This is preparation, not a Linux CI PASS, a new security acceptance or permission to activate/deploy.

## Exact accepted input and separate publication inventory

Frozen `PAC-AUTO-PILOT-02C-SUPPORTED-CANDIDATE-MANIFEST.sha256`: 776 entries, SHA-256 `4c93e4e0758816f390448a4a90309232b3ddf05e182d3ef261cf2e6a8f9ac07d`. All 775 source files plus the earlier final-verification report remain exact. The complete 20 modified tracked and six new source/test files are imported without further editing. The 52 supported-verification evidence files are copied byte-for-byte, including their original EVIDENCE.sha256.

`SOURCE-INTEGRITY.json` identifies the 26 source changes relative to the parent. `CHANGED-FILES.txt` enumerates the exact full commit delta, including itself and the publication manifest. `PUBLICATION-MANIFEST.sha256` separately covers every tracked file outside the frozen 776-entry input, except itself. The workflow pins that manifest's bytes to its committed Git blob, verifies every entry, rejects non-admitted publication paths, duplicates and non-regular Git tree modes, and checks that frozen input + publication entries + publication manifest exactly equal the committed tree. This avoids self-hash cycles while accounting for every published path. The final external receipt records the commit SHA, parent, exact inventory, tree and publication-manifest hash after the one local commit.

## Workflow review

New file only: `.github/workflows/pac-first-live-candidate.yml`, derived from accepted `.github/workflows/pac-auto-candidate.yml`. The accepted old workflow and `quality.yml` remain unchanged. The old dedicated workflow targets another branch and a historical766 manifest, so cannot verify this candidate.

- Only push to `ci/pac-first-live-candidate-01`; no workflow_dispatch, pull_request, deployment, release or runtime activation job. No push or dispatch has occurred.
- Both jobs use Ubuntu24.04, read-only `contents`, exact `${{ github.sha }}`, persist-credentials=false, fetch-depth0, and the same reviewed pinned checkout/setup-node action revisions. Both historical fixture baselines are ancestors of the parent; required commits/blobs are checked explicitly by the PostgreSQL job.
- Node24.22.2 and npm11.8.0 are asserted before execution. Fresh `npm ci` from unchanged lockfile is mandatory in both jobs. Full `npm test` and full `npm run test:pg` run unchanged; lint, typecheck and standard Next.js production build are required. No test assertions or deadlines were relaxed.
- Reuses reviewed unprivileged pacverify + `env -i` + private HOME + readonly checkout credentials pattern. Candidate network access is restricted by per-UID IPv4/IPv6 rules and an allowlisted proxy to registry.npmjs.org, nodejs.org and existing Google Fonts assets; no provider/OAuth endpoints or OpenAI credentials are supplied. Production auth/model/runtime configuration is absent.
- Frozen input and full publication integrity are checked before setup/execution, inside the isolated copy, and in always() post-verification for each job (six checkpoints). Source changes or extra untracked/unmanifested files fail closed. Logs are streamed completely to the Actions console and tee files before disposable resources are removed.
- PostgreSQL16 is provisioned without Docker; initdb creates only a private loopback disposable cluster with UTF8, verified server version/encoding and200 connections. Full suite is followed by a strict count of all non-template databases other than postgres; any nonzero count fails. EXIT/INT/TERM trap stops/removes the cluster, with an always() fallback requiring verified termination. Private server SQL logs are not published.
- Both jobs retain the reviewed8GiB free disk preflight and90-minute timeout. Stage failures aggregate to job failure; cleanup does not convert test failures to success. No production repository/provider/API surface is added.

Static review: actionlint1.7.12 PASS; YAML parses; bash -n PASS for all14 run blocks. No shellcheck result is claimed. Actual Ubuntu apt/proxy/runner execution remains pending the separately authorized push; local checks cannot substitute for Linux CI.

## Local integration verification and environment evidence

All full tests/checks ran in this integration worktree under Node24.22.2/npm11.8.0 with cleaned HOME/config/env and deterministic external IO. Full unit3598/3598 and full PostgreSQL930/930 passed; lint/typecheck/build/diff-check passed. The existing `_sequence` lint warning remains. Full logs and factual durations are adjacent; `LOCAL-RESULTS.json` is authoritative for counts and exits.

The first local npm ci and initdb attempts encountered ENOSPC, not a source regression. Only our generated cache/build files and the incomplete new dependency directory were removed. The already-verified physical node_modules from the accepted supported npm-ci run was moved to this worktree; it is not a symlink, lockfile is unchanged, dependencies were not upgraded, and the accepted source worktree's dependency symlink was preserved. The fresh local build succeeded; generated .next was then removed to bound disk usage. The disposable local PG used max_wal_size64MB/min_wal_size32MB for host disk capacity; CI uses its normal WAL defaults. This does not claim a fresh successful local npm ci for this phase. Linux CI must independently perform npm ci and all required checks. `resource-notes.json`, `dependency-reuse.json` and preserved install-enospc metadata record this limitation explicitly. `POSTGRES-CLEANUP.txt` records local zero databases and verified cluster teardown.

Raw `.patch` and `.log` evidence is preserved byte-for-byte, including the accepted patch context-space and terminal progress/blank-line formatting in console logs. Git cached whitespace diagnostics for these data files are retained in the external commit receipt. Production source, CI YAML and all non-raw evidence pass a separate cached whitespace check; only explicit raw evidence paths are excluded from that check. No test or source check was removed or weakened. Ordinary worktree git diff --check passes.

## Preserved boundaries and next step

All accepted production code, Controller/Executor behavior, durable Owner consent, read/write context bounds, financial observations and default locks remain byte-identical to the scoped accepted review. G2/G3 nomenclature/scope limitations from the accepted independent report are preserved, not redefined. `runtimeDispatchAllowed=false` remains unchanged. No real provider requests, production credentials/DB changes, VPS modifications, merge, remote push, CI dispatch or runtime activation occurred.

This author does not declare a new independent security gate passed. The accepted security re-gate applies to the unchanged source; the new CI wiring is ready for its Linux re-gate. After that CI succeeds, the next task is backup and upgrade of the existing German VPS installation, not development of another staging platform.

**READY FOR RE-GATE.**
