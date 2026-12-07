# PostgreSQL concurrency correction — root cause

2026-12-03. Parent: `dd67e067e87f6fd0da06fbd05a861fc21778b568`. No production code change.

## Observed cause and RED/GREEN

The published Linux run46985618622 reported `unavailable` vs expected `ok` at the enrollment/FeaturePlan Promise.all assertion. The historical hosted log did not contain its SQLSTATE; this report does not retroactively invent one.

A fresh disposable PostgreSQL16 UTF8 reproduction deterministically held the real FeaturePlan task-row lock, then forwarded the real production enrollment NOWAIT query at the exact same workspace/project/task. Narrow driver-boundary instrumentation caught the actual PostgreSQL error code **55P03**, not40P01 or another condition, and rethrew the error unchanged. Only the SQLSTATE was logged, no raw error/SQL/credentials. The old expected-ok assertion was retained in an external probe and failed RED with the same public unavailable status. `probe.log` records 0/1 PASS, actual unavailable / expected ok and `PAC_ROOT_CAUSE_SQLSTATE=55P03`.

This proves a valid intentional lock-conflict schedule contradicts the old unconditional test assertion. It establishes a faulty test assumption, not a demonstrated production-lock defect. The original hosted error cannot independently be assigned a retrospective code. The corrected test removes the contradiction and makes the precise future cause observable.

## Lock policy retained

Enrollment: Owner/project SHARE → Roadmap project guard UPDATE → task FOR UPDATE NOWAIT. FeaturePlan: Owner SHARE → task FOR UPDATE → project SHARE. A waiting project approval UPDATE can participate in a three-way wait cycle if enrollment waits on the task while retaining project SHARE. The existing lock-cycle regression already expects55P03/unavailable and successful later enrollment. Production NOWAIT, lock ordering, authorization, error projection, budgets/financial policy and runtimeDispatchAllowed=false remain byte-identical.

## Minimal test correction

Only `tests/pg/project-roadmap-enrollment.test.mts` behavior changes:

- FeaturePlan-first: a barrier is reached only after the actual task lock succeeds. Enrollment is denied only after observing exactly [55P03] at its target lock. Any other SQLSTATE, missing code or generic unavailable fails the test. Before release, complete project graph/task/journal digests and command/approval/audit/plan counts equal the pre-operation snapshot.
- After FeaturePlan commit/created, the test makes an explicit controlled **enrollment** retry, requires ok/applied, and verifies committed task versions/status/milestone, one milestone/edge, one command/enrollment audit, exactly one enrollment event per task and one FeaturePlan revision/audit. This is not an automatic production/provider retry.
- Enrollment-first: another barrier holds the acquired task lock. pg_stat_activity confirms the actual FeaturePlan query is waiting for Lock; only then enrollment is released. Enrollment and save both commit successfully, with no captured SQLSTATE errors.
- Both orderings require exact-key enrollment and FeaturePlan replays and unchanged final snapshots/counts. Planning drafts and approval/decision counts remain unchanged. The original readiness-audit rollback, lost-COMMIT reconciliation and stale fingerprint assertions remain and pass.

Focused GREEN:2/2; related enrollment/FeaturePlan/recovery lock regressions:38/38; full PostgreSQL:931/931. Probe/test instrumentation is test-only; external harnesses remain outside the repository. No existing test was removed or disabled, and generic unavailable outcomes are not broadly accepted.

## Candidate integrity

Original 776-entry supported manifest remains unchanged as historical input. The new corrected776 manifest changes exactly one input hash: this test file. Production source and lockfile hashes are preserved. The workflow retains every check, test command, egress rule, toolchain pin and cleanup operation; only the active manifest filename/hash and admitted publication paths change. The active publication manifest is refreshed for the complete corrective tree; its dd67 predecessor is archived in history/. Final commit receipt is external to avoid a self-referential commit SHA.

An initial test-helper Promise typing error failed typecheck/build. Only test-local Promise.resolve assignments corrected that typing; assertions/production behavior were unchanged. Initial logs are retained separately; final checks are repeated on the final hash.

Author status: READY FOR RE-GATE; one corrective push requires separate Owner authorization. No push, hosted CI rerun, deployment, merge, runtime activation or OpenAI request is part of this correction.
