# PAC-AUTO-02C factual verification

Date: 2026-11-27. All provider IO in tests is synthetic; PostgreSQL/Git fixtures are disposable. No real account/expenditure/egress approval is inferred.

| Check | Actual result | Evidence |
|---|---|---|
| Reviewed entry baseline | 8 profile + 15 lifecycle + 7 preparation hashes matched before editing | Independent review baseline |
| Fixed storage baseline after implementation | All 3 exact provided SHA-256 match: STORAGE_BASELINE_VERIFIED | Independent review; storage untouched |
| New deterministic production-boundary unit tests | 7/7 PASS | unit.log; independent-transport-unit.log |
| Final PostgreSQL production pipeline and accepted regressions | 28/28 PASS, zero skipped: 17 new + 6 preparation + 5 lifecycle | postgresql.log |
| Existing multi-process / activeWorkers counterexample | PASS: activeWorkers never exceeded 1; two Node processes; storage lock released while worker active | postgresql.log |
| Relocated previous Controller start guard | RED: positive assertion expects 1 POST, actual 0 | red-controller-guard.log |
| Corrected production Controller start path | GREEN including factual settlement/cleanup | postgresql.log |
| Escaped credential attack | Independent RED reproduced; corrected plain/escaped/nested tests GREEN | Independent review and independent credential logs |
| Lint | PASS, exit 0 | lint.log |
| Typecheck | PASS, exit 0 | typecheck.log; independently repeated |
| Full npm test with required local listener permissions | 3565 tests: 3564 PASS, 1 FAIL (Node pin only), exit 1 | npm-test-summary.log |
| Local npm run build | FAIL: Turbopack process/port creation EPERM | build.log |
| git diff --check | PASS | Final CLI verification |

Local runtime is Node 24.13.1 / npm 11.8.0, not pinned Node 24.22.2. Full supported-version tests/build remain UNVERIFIED; see PAC-AUTO-02C-CI-HANDOFF.md. An earlier sandbox npm-test run had ten additional local-listener EPERM failures; with authorized loopback permissions all ten passed and only the version assertion remains. No test/check was disabled, deleted or weakened.

Prior intermediate integration runs are not represented as green: the lost-ACK test originally matched the wrong COMMIT text; the positive fake transport initially used an unsuitable 100ms deadline under concurrent DB load; fake provider session IDs were initially reused across workspaces and correctly rejected by the existing global provider/account/session uniqueness index. The fixture now normalizes commented COMMIT, uses 5s for non-timeout IO and 20ms for an explicit never-resolving POST timeout, and emits unique session/turn IDs per fixture. No production invariant was relaxed for these corrections. Final combined 28/28 uses those corrected bytes.

The live PostgreSQL test harness creates/drops its own databases. The temporary loopback cluster was stopped and removed after verification. Harness copies were outside the repository. No production database was accessed and the new composition received only synthetic credentials. Env-file contents were not manually inspected. The standard local Next build reported loading the preexisting .env.local, so build-host credential isolation is UNVERIFIED; supported CI must omit host env files.

The implementation patch is limited to 10 files relative to the verified 02B baseline; SHA256SUMS.txt pins their final bytes. It excludes preexisting accepted patch/Roadmap changes. Independent scoped security PASS does not accept full task/activation: restart reconstruction and consent-expiry recovery remain explicitly blocked, alongside supported-environment and real-profile approval requirements.
