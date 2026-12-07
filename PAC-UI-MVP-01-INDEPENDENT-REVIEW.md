# PAC-UI-MVP-01 — Independent scoped review

Verdict: **PASS for the reviewed security/code scope**, after correction and independent regression proof of the findings below. **Overall release verification remains pending**: this report does not declare the unfinished full PostgreSQL run or final process exit statuses successful.

Baseline: `3808cbaebb2a71d7a984eff55de7628185b36ee9`. Candidate: `/private/tmp/pac-ui-mvp-01`. Review date: 2026-12-05. Reviewer is independent of the author. Candidate source, tests, migrations and dependencies were not edited by this reviewer. All attack mutations were confined to disposable copies outside the repository. No production, VPS, provider, OAuth or deployment operation was performed.

## Reviewed boundaries

Reviewed new Owner workflow facade, Server Action and server composition; public platform read projections, new Usage/Security views and approvals/detail integration; navigation, Settings and explicit demo labels; changed tests and the branch-specific CI integrity guards. The existing accepted Controller/Executor, financial approval/start fence, G2/G3 and Owner-consent implementation remains outside the changed production behavior and is preserved.

The facade accepts only eight bounded operations: enroll, ready, claim, wait, request, approve, reject and consume. It exposes no model invocation, executor dispatch, Git action, arbitrary state-transition API, patch application or financial-consent bypass. `runtimeDispatchAllowed=false` remains explicit. Approval consumption is a durable domain operation, not evidence that a provider may start.

Each mutation and reconciliation rechecks the authenticated Owner identity, active membership/role, trusted tenant and exact project/task/immutable FeaturePlan binding. Approval decisions/consumption additionally check the persisted approval fingerprint and expected task version. A distinct immutable UI intent journal binds the full submitted intent; `intent_bound` is not presented as an operation outcome. Public output uses bounded explicit projections, not raw Controller snapshots, audit metadata, connection strings or driver errors.

The task lock uses `FOR UPDATE NOWAIT` after the project guard. Existing FeaturePlan concurrency cannot turn a lock conflict into a wait cycle. The reviewed deterministic tests exercise both transaction orderings and capture SQLSTATE 55P03; unavailable is not treated as successful enrollment. Audit and journal mutations share the domain transaction.

The platform reader scopes SQL by trusted workspace and validated project IDs. Invalid filters do not broaden access. Provider billed cost and host receipt state remain explicitly unknown where the data source cannot establish them. Localization changes affect labels only. The previous approval detail was a prototype fallback; the new detail reads actual bound FeaturePlan approvals without that fallback.

## Findings corrected and independently verified

1. **Authorization before tenant reads.** Null session now returns before resolving the tenant or reading business data. Ten independent hostile/null-session and invalid-filter probes passed: DB connections 0, external calls 0, accessor invocations 0. Evidence: `DENIAL-PROBES.json` in the independent evidence directory. These probes used injected fake DB objects, not production.
2. **Plan metadata race.** Enrollment now compares the preflight immutable plan ID, revision and fingerprint with the submitted intent before deriving metadata, then checks again under the transaction task lock. Removing only the added preflight check in a disposable copy produced RED: stale metadata enrollment was applied when conflict was required. The corrected copy produced GREEN, 1/1.
3. **Legacy command collision.** A workspace-wide command replay from another task is rejected before milestone creation. Removing only the new guard in a disposable copy produced RED with an orphan milestone; corrected behavior produced GREEN, 1/1. This closes a collision with accepted legacy writers that do not have the new UI journal.
4. **Uncertain COMMIT reconciliation must not recreate preparation.** A COMMIT failure before send previously returned recovery_required while reconciliation inserted an orphan milestone. Independent RED: events 0, milestone count 0→1, fresh enrollment unavailable. Corrected GREEN: recovery_required, events 0, milestone count 0→0, fresh enrollment applied, 1/1. Subsequent authorized connections now perform authorization and binding reads only; they do not insert UI intent, milestone or associated audit preparation.

The reconciliation connection counter was reviewed against every exposed operation. Per submit, factory constructors do not acquire a connection; the first wrapped connection performs the one mutation, and subsequent wrapped connections are the existing domain reconciliation path. Identity resolution and enrollment preflight use the original DB outside that counter. None of the eight branches calls a wrapped store read/replay before mutating. This assumption must be retained or explicitly re-reviewed if facade call sequencing changes. Reconciliation locks existing project/workspace/guard rows and the task, and does not upsert a guard.

The form parser also uses `Object.create(null)`, preventing prototype-named submitted fields from being silently absorbed by an ordinary object's inherited setter. No general authorization relaxation was introduced.

## Independent execution evidence

Node 24.22.2 and PostgreSQL 16.15 UTF8 were used locally on macOS, with a private Unix socket and TCP listening disabled. This establishes local PostgreSQL behavior, not GitHub-hosted Linux execution.

| Independent regression | RED exit / passed tests | GREEN exit / passed tests |
| --- | --- | --- |
| Predicted revision metadata race | 1 / 0 | 0 / 1 |
| Legacy command collision | 1 / 0 | 0 / 1 |
| COMMIT failure before send | 1 / 0 | 0 / 1 |

All RED failures were expected regression detections. No test assertion was weakened. Own helper databases remaining: 0. Each own cluster was stopped (exit 0), confirmed stopped (pg_ctl status 3), and its data/socket and throwaway source removed. No credential material or production data was copied.

Evidence directory: `/private/tmp/pac-ui-mvp-01-independent-20261205`. `RESULT.json` records the first two RED/GREEN cases; `COMMIT-RECONCILIATION-RED.json` and `COMMIT-RECONCILIATION-GREEN.json` record the third. The first independent harness attempt needed an explicit TAP reporter for its result parser; that harness-only adjustment and original evidence were preserved. The candidate was unchanged.

Earlier regression tests used test hash `2a8a3051d7c284da8ae464d62c20966c75ed0ea9e1e2e0675f0081c5e476ba4e`. The author's later module→workflow test binding rename was independently reconstructed byte-for-byte (`TEST-IDENTIFIER-RENAME.json`), proving unchanged assertions. The subsequent added before-COMMIT regression is included in the final hash below.

## CI and verification status

The new CI workflow reuses the accepted three-job pattern. Compared with the accepted pilot workflow, material changes are its name, exact feature-branch trigger and new candidate manifest/checker references. Unprivileged test execution, clean environment, restricted outbound network, full default test commands, PostgreSQL cleanup, Docker receipt persistence and before/after source integrity remain in place. Historical guards/manifests are preserved. No OpenAI credentials, runtime unlock or manual dispatch was added. This is a source review of the workflow; no hosted run has been claimed or performed here.

At report time, inspected author evidence shows earlier full unit-release 3632/3632, no failures or skips; focused-reconciliation 22/22, no failures or skips. The author then supplied actual observed process completions: focused-reconciliation exit 0, lint-release exit 0 (one pre-existing unused-variable warning), typecheck-release exit 0 and build-accepted exit 0. The newest unit-accepted run and full pg-release completion remain pending and must be recorded separately by the author. The pg-release log is incomplete; preserved earlier pg-final/pg-full failures are not represented as a successful full run. Earlier lint/typecheck failures were retained, corrected and rerun. Passing focused cases do not replace the required full default PostgreSQL suite.

## Limitations and remaining gates

No blocker remains in the reviewed diff after the three independently proven transactional fixes. Overall task completion still requires final exact-source full-suite, lint/typecheck/build and integrity exit evidence, including cleanup. Author-owned final machine verification must be attached without changing this independent review's scope or retroactively claiming pending checks passed.

No existing production Owner/Workspace/Project/Task lifecycle was modified or exercised. Anonymous HTTP responses and fake-transport tests do not establish an authenticated production E2E or a real provider smoke. Deployment, real task operation, protected grant/key provisioning and any real provider request require their separately authorized stages. No global Executor unlock is authorized or implied.

## Reviewed SHA-256 bindings

- `lib/roadmap/owner-development-workflow.ts`: `c4bb08b59626ba69a9d019c31ac600a4e7beda0486e1bdd04a74e6aca62dacc1`
- `lib/composition/owner-development-workflow.server.ts`: `7673af90ff07d7f3bd8803a2efadf84987d35f9da0302cc4befc5ae2f5160352`
- `lib/composition/owner-platform-console.ts`: `f4847c272de9a1be595186153d73a99966278537b7d696e5da87fc2a33182e73`
- `lib/composition/owner-platform-console.server.ts`: `8398237dec86e12dc6b362dc54d35ac35da2c6884e120c144576b3bf8c7a5f82`
- `app/tasks/[taskId]/development/workflow-actions.ts`: `9ac4890bffbef816f2a1981a8a3048836d8557ed1f0ff3a14ad16caf9b6aae15`
- `.github/workflows/pac-owner-ui.yml`: `5b277248629f6ef02161d0bfdd07ae2327b1917480bc1941e85da34088287f0f`
- `scripts/verification/owner-ui-integrity.mjs`: `a9d4ef61b708d59d21d1c25c4a3f99f50fa5c7bc548c011f56410275962dbf02`
- `tests/pg/owner-development-workflow.test.mts`: `ec0a7fc67169b0d6e89d4f827b969957d9edc3e22c833a5d09e2bd9079447f40`
- `tests/pg/owner-platform-console.test.mts`: `4385563232029913a631525ce866178e0f9319830aca523dd851f85b703d61ec`
- `lib/i18n/messages.ts`: `ec6c7ead25fb63f79c883783c9e3e297a464baf4bb1b80c53acafe3bdae8c088`
- `lib/i18n/platform-console.ts`: `d19488a425b1e4a22990acb9e1da52b9d22f370ea122dde12b40ab091d901c78`

Independent GREEN core hash is identical to the final core hash above. First two RED/GREEN tests examined its pre-reconciliation predecessor `c16679cc9e8379812b8b4539986e0db54dc9f9a0fab63e0f0f78249ea51955bd`; the final reconciliation correction was separately reviewed and tested as described. Complete reviewer evidence hashes are recorded in the accompanying JSON files.

## Final verification checkpoint — 2026-12-05

The earlier pending status above is preserved as the state when the scoped report was first written. A subsequent independent read of the completed final logs confirms: full default PostgreSQL 974/974, full default unit 3632/3632, focused reconciliation 22/22 and loopback contract recheck 62/62; each reports zero failed, cancelled or skipped tests. The author observed exit 0 for each final process, including build-accepted, lint-accepted and typecheck-accepted. Their actual logs were read independently: the production build reaches its finalized route output, typecheck reports no errors and lint reports zero errors with one unchanged baseline unused-variable warning.

All 599 entries in FINAL-SOURCE-SNAPSHOT.json were independently hashed against the candidate: zero missing files or hash mismatches. The workflow core remains `c4bb08b59626ba69a9d019c31ac600a4e7beda0486e1bdd04a74e6aca62dacc1`, identical to the independent reconciliation GREEN. Log and snapshot SHA-256 bindings are preserved in INDEPENDENT-FINAL-CHECKPOINT.json. This 599-entry source snapshot is a source-integrity check; publication evidence files and any final commit inventory must remain separately accounted for.

CLEANUP.json records PostgreSQL16.15 UTF8, zero remaining test databases, stop exit0/status3, removed cluster data/socket and closed local HTTP smoke port. This is consistent with the final local disposable-resource verification; no production resource was touched. The independently operated attack clusters were separately stopped and removed as recorded above.

**Final scoped independent verdict: PASS.** The previously pending local verification gate is now supported by the completed final evidence. This does not claim hosted Linux CI, authenticated production-task E2E, deployment or any real provider call. Those limitations and separate authorization requirements remain unchanged.
