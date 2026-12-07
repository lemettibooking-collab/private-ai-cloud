# PAC-CI-PG-RECONCILIATION-01 — Concurrent Settlement Investigation

Local correction and independent security review: **PASS**. Overall publication verdict: **BLOCKED / NOT READY**, pending separately authorized exact-source CI revalidation.

Baseline: branch `feature/development-agent-module`, HEAD `64be4605efabab651e3a3745d8a353be9520614c`. Application patch and regression tests remain local and uncommitted; no push, migration, dependency change, VPS operation or real provider request occurred.

## Root cause and exact interleaving

The failure is a reproducible stale application snapshot, not evidence that PostgreSQL loses settlement or that the assertion is flaky. The unchanged probabilistic concurrency tests passed 2/2 locally; a deterministic barrier reproduces the hosted status mismatch in all three identity variants. Hosted job 146095107728 on run47653671600 failed the original exact assertion in executor-provider-reconciliation.test.mts:144, with [recovery_required, settled] instead of [idempotent, settled]. The original decoded log is preserved.

| Order | Worker A | Worker B | Durable state |
|---|---|---|---|
| 1 | inspectProviderIdentity commits and returns a frozen reconciliation_required snapshot, observedUsage=null | | Held; known/correlated identity |
| 2 | Paused outside all DB transactions, holding no pooled connection | Validates saved GET evidence; records spend; builds per-call terminal receipt | Held until terminal transaction |
| 3 | | recordDefinitiveOutcomeAndSettle inserts exact result, marks settled, releases original exposure and audits in one acknowledged transaction | One immutable result, one settle event, zero original hold |
| 4 | Resumes with old e.state; recordEvidence runs a NEW transaction and sees settled under locks | | Store correctly rejects late evidence with verdict=deny,status=denied |
| 5 old code | Converts any evidence denial into provider_spend_observation_conflict, calls held(), returns recovery_required before terminal comparison | Returns settled | Correct durable settlement, incorrectly classified lagging reader |
| 5 patch | Only ordinary denied permits one new inspectProviderIdentity transaction. Requires allowed settled state and exact exposure/identity request fingerprints | | Committed terminal payload is revalidated by existing store runner |
| 6 patch | Continues complete saved terminal validation and branded receipt capture; unchanged recordDefinitiveOutcomeAndSettle compares exact request/result/usage/spend and returns idempotent | | No mutation, second release or second execution |

RED decisions are recorded as status/reason only: winner settled/null; lagging recovery_required/provider_spend_observation_conflict. GREEN identical decisions are settled/null and idempotent/null. No raw provider data or protected grants are needed to diagnose the race.

## Transaction and resource review

Each store method owns a separate transaction. There is no transaction spanning GETs or the orchestration snapshot. The test barrier occurs only after inspectProviderIdentity has acknowledged COMMIT and released its pooled connection. Actual isolated-server settings are recorded in the full-PG cleanup receipt. The store uses plain BEGIN with no isolation override; PostgreSQL16 default read committed applies. The stale value is the caller's frozen snapshot surviving across transactions, not a held SQL snapshot.

Historical reads/evidence/settlement follow workspace SHARE, project SHARE, workspace budget UPDATE, attempt UPDATE and, for identity operations, provider identity UPDATE. The budget row serializes aggregate hold validation. Every read matches workspace, project, invocation, attempt, executor, target and immutable request bindings; event version and audit integrity are checked. Settled reads additionally call readOutcome, which revalidates canonical result payload, digest, request fingerprint, provenance, timestamps and cyclic relation before allowing any observation. Current-authority checks remain required for START and are not recreated by historical recovery.

recordEvidence deliberately excludes settled rows. Its monotonic usage/spend predicates, audit and state checks remain unchanged. The final settlement method locks the same resources, validates the branded receipt, rejects ambiguous terminality and exact-result/usage/spend contradictions, and either atomically inserts result+settles+releases+audits or reads the already committed identical result. Existing unique keys, immutable terminal rows, single-settle-event index, deferred cyclic FKs and aggregate hold triggers remain unchanged. No optimistic version or lock order changed. Outcome capture is per-call immutable evidence rather than a shared last-response slot.

DB/BEGIN/COMMIT/ROLLBACK failures close the store instance with uncertain=true and status recovery_required; the new branch excludes that status. No SQL or provider retry, reconnect loop, second pooled connection or network operation inside a transaction was added. A transport failure remains unavailable. A missing/nonterminal terminal result remains denied or pending even if a peer has settled. A contradictory proposal/usage/spend remains rejected by the unchanged final fence; a peer's historical result is neither overwritten nor reported as this caller's success.

Related races checked: correlation/session/turn discovery before peer settlement; independent identical settlement; conflicting identity/result; unchanged usage/spend regression and overrun; ambiguous outcomes; lost settlement COMMIT ACK and crash/restart replay; current authority revocation/advance; financial hold/release. The focused real PG suite includes existing competing conflicting identity and result loops. Tests verify one durable result, one settle event, unchanged committed snapshot and GET-only provider access. No broader race fix is claimed.

## Minimal patch

Only lib/executors/openai-agents-reconciliation.ts changes production behavior: eleven added lines and one replacement, using the existing trusted store port. No DB, transaction helper, outcome capture, API, controller, finance, provider dispatch, migration or dependency contract changed. Two existing test files receive additive regressions; every pre-existing assertion stays unchanged.

The confirmation read is not success authority. Its sole effect is allowing the current saved-evidence validation to reach the existing atomic exact-match settlement fence. It runs once only on status denied; conflict, recovery_required, malformed status, current read errors, missing identity/snapshot, non-settled state and request binding mismatches fail closed. There is no catch-and-declare-success path.

## Reproduction and verification

RED-BINDING.json binds the old production SHA-256 and deterministic test patch. red-tests.patch.gz (lossless evidence) recreates the initial three test variants on the exact baseline. Each variant pauses one worker after an acknowledged read transaction while a separate one-connection store commits settlement, then resumes it. It does not fake any database result or change an assertion. Original command and full logs/cluster cleanup receipts are retained. The test expects exactly [idempotent, settled] in RED and GREEN; recovery_required is never accepted as equivalent.

The final PG regressions preserve that schedule for three identical identity variants and also test conflicting result, usage, spend, terminal status, running state, missing output and retrieval failure. Negative candidates return no normalized result or result fingerprint; authoritative peer settlement stays byte-identical with one event/result. Eight unit regressions cover strict status filtering and failed confirmation reads/bindings. A separate reviewer reproduced a positive RED using baseline production code and ran21 independent attacks GREEN; the review did not mutate the repository or database.

Final local results and evidence hashes are in VERIFICATION.json and EVIDENCE-INDEX.json. The initial local unit negative test used an ineffective request canary equal to the fixture fingerprint; it was corrected to a distinct value without altering production code or assertions, and the original failed log remains preserved. This test-construction issue is separate from the confirmed production race.

## Security disposition and CI verification plan

The existing PAC-DEPENDENCY-SECURITY-REVIEW-01 disposition, descriptor, helper and source inventory remain byte-identical. Fresh raw full/production audits and signature comparison are preserved. Signature match does not authorize the application delta. Existing expiry (2026-12-13 23:59:59 Europe/Moscow), Linux trusted-source restriction, PostCSS restrictions, and prohibitions on Windows/untrusted generated-code/live autonomous execution remain.

Publication is BLOCKED by the unchanged exact-source gates: the full prior manifest expects the old three source files, and dependency-disposition.mjs allows no application/test delta from its bound sourceBase. Even after updating an inventory, its exact-path gate intentionally rejects this change. Updating only a manifest, disabling integrity checks, broadening path globs, reusing production-only zero audit findings or silently extending the old waiver is not acceptable. No CI/helper/disposition change was made here.

A separately authorized exact-source revalidation must bind the independently reviewed corrective file hashes and a NEW immutable candidate inventory while preserving prior evidence, advisory signatures, expiry, OS, trust boundaries and all quality gates. It must not infer new runtime/financial authority. Then create the scoped reviewed correction/verification commits, verify the live remote HEAD and fast-forward ancestry, publish only under the applicable authorization and run both existing workflows against the exact published SHA. Require Node24.22.2/npm11.8.0, npm ci, full unit, full PostgreSQL16, security-boundary tests, lint, typecheck, standard build, Docker, source integrity before/after, raw full/production audits and always-uploaded artifacts. Preserve failed attempts; hosted failure blocks acceptance/further feature work. Do not retry until green as a substitute for diagnosing a failure. No hosted run of this uncommitted corrective candidate is claimed.

## Final gate outcomes

| Check | Result |
|---|---|
| Deterministic old-code RED | 0/3 pass; all three reproduce exact hosted mismatch |
| Focused reconciliation/outcome PostgreSQL | 109/109 PASS |
| Focused reconciliation unit | 137/137 PASS |
| Full unit | 3698/3698 PASS, zero skipped |
| Full disposable PostgreSQL16.15 / read committed | 986/986 PASS, zero skipped; no test databases remain; cluster stopped/removed |
| Existing security-boundary suite | 57/57 PASS |
| lint / typecheck / standard production build / diff check | PASS; one pre-existing unused-variable lint warning |
| Independent patch review | PASS;21/21 attacks, baseline RED, independent137/137 unit |
| Fresh full/production audit signatures | Match prior reviewed corpus; production0, full10 retained records |
| Existing exact-source gate applicability | BLOCKED for this new application/test delta; unchanged gate correctly rejects source |
| Commit / push / new hosted CI | Not performed |

See CHANGED-FILES.json for exact patch/source hashes and independent/FINAL-REVIEW.md for the independent verdict. All logs and reproduction harnesses are stored losslessly under evidence/ or independent/, with original/stored hashes and mappings in EVIDENCE-INDEX.json. The private disposable PostgreSQL server logs are excluded. Existing historical evidence and original external files are preserved.
