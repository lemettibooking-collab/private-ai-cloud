# PAC-AUTO-02C Independent Security Review

Date: 2026-11-27. Reviewer: independent delegated read-only reviewer `/root/live_review`; not the implementation author. Production/tests/migrations were not edited by the reviewer. Attack harnesses live in `/tmp`; PostgreSQL mutations were limited to disposable synthetic databases.

## Verdict

**PASS — narrow durable transport and same-facade synthetic integration security review.** This does not accept complete PAC-AUTO-02C, activate a real profile, approve expenditure, authorize a provider call, or establish feature acceptance. Overall task remains **CONDITIONAL**; real activation remains **BLOCKED**.

## Baseline

At review entry, all listed hashes in PAC-AUTO-02A review (8), lifecycle review (15), and PAC-AUTO-02B review (7) matched. Storage was independently recomputed and remains exact:

```
b07750b43bb724690fec2159f7f39813003e386515c7cee24772699491999e6c  lib/sandbox/single-worker-worktree-storage.ts
219b985efda1a294d8c11b630fc6a5caa782c0eba6c4521b16c8af43a31eb215  tests/single-worker-worktree-storage.test.mts
8f687a7febe4e69ae1faba7e621db9db20b982c89fcd6d371370cecf90abedec  tests/fixtures/single-worker-storage-child.mts
```

The previous reviewed hashes establish entry baselines; changed Controller/preparation files are explicitly part of this corrective integration review. Existing Roadmap changes are preserved.

## Findings and re-gate

The production path uses the original Controller operation CAS, exact prepared receipt/request, immutable Owner command plus audit, current Owner/project/profile/authority checks, existing reservation and durable start capability, same worker facade and lifecycle fence. The provider correlation/identity is persisted; only bounded supported terminal evidence can settle. Duplicate commands, lost start acknowledgement and ambiguous outcomes cannot issue a second POST. GET reconciliation has no create/start fallback. The generic `runtimeDispatchAllowed` remains false.

Initial concrete finding: JSON Unicode escaping bypassed the raw GET credential-echo check. `/tmp/pac02c-retrieval-escaped-echo.mts` reproduced missing rejection. The corrective shared credential isolation helper now checks decoded keys/values and nested JSON proposal strings. The exact formerly failing harness passes; four independent plain/escaped/nested/safe helper assertions pass. SSE also uses the helper before proposal evaluation. **Finding resolved on reviewed bytes.**

A revocation-command deletion attack was rejected by PostgreSQL `roadmap_immutable()` (55000), so it was not classified as an exploitable ordinary-write bypass. The implementation additionally checks revocation audit evidence and authorization-consumption audit pairing.

The first lost-ACK fixture did not intercept the real commented lowercase COMMIT. It was corrected to normalize SQL. The independent corrected test demonstrates zero provider POST and retained exposure. This was a test-instrumentation defect, not evidence of production double dispatch.

## Independent evidence

- New production-transport unit tests independently rerun: **7/7 PASS**, `/tmp/pac02c-independent-transport-unit.log`; account branding, authorization after credential lookup, GET-only behavior, timeout and plain/escaped/nested credential denial.
- Current focused deterministic regression: **52/52 PASS**, zero skipped, `/tmp/pac02c-independent-unit-final.log`.
- Final transport-byte PostgreSQL re-gate: **3/3 PASS** (actual Controller→SSE settlement/cleanup, lost start COMMIT acknowledgement, unknown POST→authenticated GET-only settlement without another POST), `/tmp/pac02c-independent-final-regate.log`.
- Earlier full synthetic integration run: **14/15 PASS**; sole failure was the subsequently corrected COMMIT interception above. It independently exercised absent/revoked/wrong/unauthenticated consent, stale profile, concurrent Controller commands, restarted worker denial, expiry, audit deletion and budget conflict. `/tmp/pac-auto-02c-independent-executor-pg-final.log`.
- Corrected lost-ACK case separately **1/1 PASS**, `/tmp/pac02c-independent-lost-final.log`.
- `npm run typecheck`: **PASS**, `/tmp/pac02c-independent-typecheck-final.log`. `git diff --check`: **PASS** at review.
- A further independent same-database re-gate on the final fixture: **3/3 PASS** (positive terminal/cleanup, never-resolving POST with explicit 20 ms timeout and full retained exposure/no duplicate, escaped nested SSE credential with no persisted result or credential audit). `/tmp/pac02c-independent-final-echo-timeout.log`.
- Superseded author runs were not green: 25/26 (`/tmp/pac02c-pg-final.log`, 100 ms positive-case timeout), then 26/27 (`/tmp/pac02c-pg-green.log`, reused synthetic provider session ID). The latter hit the existing global provider/account/session uniqueness constraint after an earlier fixture, poisoned the store conservatively, and retained full `start_committed` exposure before credential parsing. Each isolated wrapped/unwrapped credential case passed. Synthetic sessions/turns are now unique per workspace, ordinary cases have a 5000 ms timeout, and an explicit never-resolving 20 ms case tests actual timeout behavior. No production weakening was needed.
- Final author combined disposable PostgreSQL run independently inspected: **28/28 PASS**, zero failed/skipped: 17 new production-composition cases, 6 accepted preparation cases, 5 lifecycle cases. Includes the prior `activeWorkers=2` counterexample (observed maximum 1), two separate Node processes, terminal cleanup/release, and unknown/crash fencing. `/tmp/pac02c-pg-green-final.log`. This supersedes the failed fixture runs above.
- Author-reported final complete deterministic suite: **3564 PASS / 1 FAIL of 3565**, with the sole failure enforcing Node 24.22.2 while this environment runs 24.13.1. This is not reported as a full-suite PASS. Author-reported lint/typecheck PASS; supported-version rerun remains required.

No live provider/SDK/OAuth calls, real financial exposure, production secrets, migration 0030, commit, push, merge or deploy were performed by this review. Node was 24.13.1, not the required 24.22.2; supported-environment/full build evidence remains separate.

## Remaining limitations

1. A fresh factory after process restart cannot reconstruct its private prepared frame/worker facade. It remains BLOCKED and preserves the unresolved lifetime/exposure; there is no second start. Supported read-only restart recovery and terminal cleanup need an explicit future constrained recovery connection.
2. Transmission consent expires within 60 seconds and its immutable consumption is tied to that authorization ID. After expiry, replacement consent cannot recover the old run through this root; retrieval stays BLOCKED. Revoked/missing profiles also retain resources rather than bypass authority.
3. Quality/security/code acceptance and actual pilot feature acceptance are not supplied by this executor-only root. No automatic success or acceptance is inferred from model settlement.
4. No real approved project/runtime profile, real account credential binding, Owner spend/egress decision, supported-version CI/build, or live bounded smoke is accepted here. No source checkout is approved by its filesystem permissions.

Selected independent logs are copied under `docs/qa/pac-auto-02c/independent-*`.

## Exact reviewed file hashes

```
a9d7f69365a48610b637652b5696edd310fcc274c7fbcde0af9f5bbe0361b974  lib/composition/controller-executor.ts
75fcc98397fbc98ca356e654fdbf645fbf37f13d311ac7d9b794d7a3d8fdace2  lib/composition/controller-executor.server.ts
c1261c0fdc58b70cb435ba2213545ba6d9bcf621a90c2ff175d25f7df9168c1b  lib/composition/controller-preparation.ts
b826944708ed4704e3fc3d36e250c373097fc1970941e309ae17bd62a5affd74  lib/roadmap/development-controller.ts
5ca5e9920c3ff5aaa26d4248fac84d0a30c82882e24e3d84b3cb5834da48bb18  lib/executors/openai-agents-executor.ts
517748269fddbc819da808a2907bedbd222c8495e0e24ac68ffe17604a6ea1d8  lib/executors/openai-agents-retrieval.ts
d7e98fc2e71ef84e3d5fce761f7963c2dd377b558d15fa0bc3c136c08c27fcc2  lib/executors/openai-agents-reconciliation.ts
e2ab5222935013caca23b5d79a45c3c1bb6a19e1a50551e1c1e1543c484f239a  lib/executors/executor-credential-isolation.ts
048b7963414fdef8a8bf75ec4ecf91822ae7aed5ef341014858a338e20b3a3f3  tests/pg/controller-executor-e2e.test.mts
f85438a6ad955d6c29f1a97edc726b1379a78de6457715b4b5d8bb9914dda599  tests/controller-executor.test.mts
```

Final independent verdict: **PASS for the scoped security implementation; CONDITIONAL for task completion; BLOCKED for real activation/spend/live feature acceptance.**
