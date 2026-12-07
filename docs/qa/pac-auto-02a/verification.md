# PAC-AUTO-02A corrective profile verification

Date: 2026-11-27. Node **24.13.1**, npm **11.8.0**. Required Node **24.22.2** unavailable at inspected standard locations; assertions/package versions unchanged. No automated provider/executor/OAuth network calls. PostgreSQL 16.15 used only as a disposable local fixture, port 55492, test-specific databases removed by harness.

| Check | Actual result |
|---|---|
| Reviewed storage hashes | All three exact matches, before/after work |
| `npm run lint` | exit 0; one existing unused `_sequence` warning in unchanged `tests/pg/feature-plan-revisions.test.mts` |
| `npm run typecheck` | exit 0 on final source/tests |
| New profile + preparation unit suites | 3/3 PASS, independent rerun |
| Reviewed storage unit suite | 8/8 PASS, independent rerun |
| New profile + preparation PG suites | 2/2 PASS, independent rerun |
| Existing Controller + integrity + executor-start PG suites | 66/66 PASS |
| Final `npm test` with local socket permission | 3,554/3,555 PASS, 1 FAIL: required Node version assertion |
| Original `npm run build` | FAIL: Google Fonts fetch |
| Network-permitted build retry | FAIL: Turbopack child-process port binding EPERM; no successful supported-environment build |
| `git diff --check` | PASS |

Existing PostgreSQL regression command:

```sh
LIVE_PG_TESTS=1 TEST_DATABASE_URL=<disposable-loopback-cluster> node --test tests/pg/development-controller.test.mts tests/pg/development-controller-integrity.test.mts tests/pg/executor-start-store.test.mts
```

New PostgreSQL command:

```sh
LIVE_PG_TESTS=1 TEST_DATABASE_URL=<disposable-loopback-cluster> node --test tests/pg/trusted-runtime-profile.test.mts tests/pg/trusted-development-preparation.test.mts
```

Final unit failure is unchanged environment validation:

```text
tests/runtime-contract.test.mts: runtime and verification metadata matches the supported contract
actual:   24.13.1
expected: 24.22.2
tests 3555, pass 3554, fail 1, skipped 0
```

Initial sandbox unit attempt: 3,539/3,552 PASS, 13 failures (12 loopback EPERM + Node mismatch). First retry before final import fix: 3,551/3,554 PASS, with two dependency-boundary failures due to new direct task-mutation helper imports, plus Node mismatch. Corrected production imports to existing executor transaction helpers; no existing test changed. Final dependency-focused suites: 41/41 PASS. Initial PG setup failures were corrected to use the existing Controller APIs and exact config fields; final tests pass without assertion weakening. New resolver has a deterministic positive synthetic fixture, not just all-deny tests.

Evidence files here retain original font failure, failed independent network/process build retry, final lint/typecheck/PG logs, independent reruns and worker-lifetime counterexample. Raw full-suite attempts remain in `/tmp/pac-auto-02a.cYTYxK/{unit.log,unit-unsandboxed.log,unit-final.log}`. No production secrets were read or copied. The temporary PostgreSQL cluster is stopped/deleted at task completion; evidence logs remain.

Narrow independent profile review: **PROFILE_RESOLVER_ACCEPTED**, facts only. **REAL_PROFILE_ACTIVATED=false**. Full integrated worker/Controller execution remains **NOT READY**. Synthetic positives do not grant access to the real application checkout.
