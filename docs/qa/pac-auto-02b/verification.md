# PAC-AUTO-02B verification — 2026-11-27

Environment: Node 24.13.1 (required 24.22.2 unavailable in known environment), npm 11.8.0, PostgreSQL 16.15. No package/assertion changes, real provider/OAuth calls, production credentials or positive real profile. PostgreSQL port 55494 was a disposable loopback cluster; each suite created/removed its own test database.

| Check | Actual outcome |
|---|---|
| Reviewed profile/preparation/lifecycle baseline | 23 exact hashes preserved |
| Reviewed storage baseline | 3 exact hashes preserved |
| New Controller-driven PG E2E/adversarial | 6/6 PASS, independent exact-snapshot rerun |
| Existing PG regression | 138/138 PASS |
| Independent new unit + accepted selection | 51/51 PASS |
| Full npm test | 3557/3558 PASS; 1 FAIL; 0 skipped |
| npm run lint | exit 0; only existing unused _sequence warning in unchanged PG test |
| npm run typecheck | exit 0 |
| npm run build | FAIL: Turbopack CSS child-process port binding EPERM |
| git diff --check | PASS |

Full-suite failure is unchanged runtime-contract metadata:

```text
tests/runtime-contract.test.mts
actual:   24.13.1
expected: 24.22.2
tests 3558 / pass 3557 / fail 1 / skipped 0
```

Commands:

```sh
node --test tests/controller-preparation.test.mts
LIVE_PG_TESTS=1 TEST_DATABASE_URL=<disposable-loopback> node --test tests/pg/controller-preparation-e2e.test.mts
npm run lint
npm run typecheck
npm test
npm run build
git diff --check
```

Regression PG selection: development-controller, development-controller-integrity, executor-start-store, executor-controller-binding, ai044-subscription-approvals, ai044-subscription-controller, openai-api-proof, trusted-runtime-profile and worker-lifecycle test files.

The synthetic E2E reaches a real persisted Controller intent/current authority/accepted profile/lifetime and exact Git worktree without fake executor ports. It verifies zero rows in executor_exposure_budgets, executor_attempt_exposures, executor_attempt_events, executor_provider_executions and executor_attempt_results, and no executor Controller operation. Request/budget policy is validated without reserve/bind/start. This is a locked preparation boundary, not a financial/start permit or completed executor result.

Initial implementation findings were corrected before final review: unknown inspection result, final authority race, command-admission ordering, physical retry verification, helper replay-status semantics and task-scope narrowing. The added Owner-revocation test expects the existing Controller's exact recovery_required result and verifies no stale intent/CAS commit. No existing tests were weakened or removed. All final evidence binds the independent seven-file hash snapshot.

Logs here: final E2E, regression PG, focused/independent unit, lint/typecheck, full-suite summary and original build failure. Complete raw full-suite output remains at `/tmp/pac-auto-02b.rSmMlM/unit-full.log`. No successful build or all-green supported-runtime claim is made. Cluster is stopped/deleted after verification; test Git roots/databases are disposed by harnesses.
