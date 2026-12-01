# Lifecycle verification — 2026-11-27

Environment: Node **24.13.1**, npm **11.8.0**, PostgreSQL **16.15**. Required Node **24.22.2** unavailable in the known environment; package versions/assertions unchanged. No real LLM/provider/executor/OAuth call. All DB/Git fixtures disposable; local PostgreSQL cluster port 55493, separate harness-owned database per test file.

| Check | Actual outcome |
|---|---|
| Eight accepted profile/preparation + three storage baseline hashes | exact matches, preserved |
| New lifecycle PostgreSQL | 5/5 PASS, independently reproduced on final frozen tests |
| Relevant existing PostgreSQL regression | 133/133 PASS |
| New journal/Sandbox + durable-start unit selection | 48/48 PASS |
| Independent existing Sandbox/storage | 212/212 PASS |
| Full `npm test` | 3,556/3,557 PASS, 1 FAIL, 0 skipped |
| `npm run lint` | exit 0; existing unused `_sequence` warning only, unchanged PG test |
| `npm run typecheck` | exit 0 |
| `npm run build` | FAIL: Turbopack creating child process/binding port EPERM |
| `git diff --check` | PASS |

Full-suite failure is the unchanged runtime metadata assertion:

```text
tests/runtime-contract.test.mts
actual: '24.13.1'
expected: '24.22.2'
tests 3557 / pass 3556 / fail 1 / skipped 0
```

Focused commands:

```sh
node --test tests/worker-lifetime-journal.test.mts tests/worker-lifetime-sandbox.test.mts tests/durable-executor-start-store.test.mts
LIVE_PG_TESTS=1 TEST_DATABASE_URL=<throwaway-loopback> node --test tests/pg/worker-lifecycle.test.mts
```

Existing PostgreSQL selection: `development-controller.test.mts`, `development-controller-integrity.test.mts`, `executor-start-store.test.mts`, `executor-controller-binding.test.mts`, `ai044-subscription-approvals.test.mts`, `ai044-subscription-controller.test.mts`, `openai-api-proof.test.mts`, `trusted-runtime-profile.test.mts`.

Behavioral RED/GREEN:

- `executor-baseline-red.log`: exact HEAD store copied outside repo with only runtime imports rewritten; selected new attack test fails because old raw store returns `start_committed` instead of `recovery_required`. `PAC_LIFECYCLE_EXECUTOR_MODULE` is test-only; final/default implementation passes all five cases. Independent reproduction retained in `independent-executor-red.log`.
- `sandbox-baseline-red.log`: byte-identical HEAD Sandbox file in external harness; empty-command preparation assertion fails with actual `deny` vs required `allow`. Final contract admits preparation and rejects execution. Independent reproduction retained in `independent-sandbox-red.log`.
- `prior-counterexample.log`: independently reproduced old storage-only `activeWorkers=2`; final PG test asserts lifetime prevents the overlap.

Initial implementation integration failures were fixed in code: journal semantic equality now normalizes both restored null-prototype snapshots and new domain objects with existing boundedData; terminal proof correctly uses the accepted historical reader's `observed` result with `snapshot.state='settled'`. Neither validation nor existing assertions were weakened. Per-event immutable checkpoints and explicit corruption tests were added in response to independent suffix-truncation review.

Original complete full-suite log retained outside repo: `/tmp/pac-worker-lifecycle.8sR3RX/unit-full.log`. Build failure retained here without changing font/security behavior; this environment has no successful build claim. Supported Node/build verification is still required before operational acceptance.

The disposable PostgreSQL cluster is stopped/deleted after tests; no automatic takeover/retry or real activation was performed. Raw test output here contains synthetic fixture data only, not production credentials or secret file contents.
