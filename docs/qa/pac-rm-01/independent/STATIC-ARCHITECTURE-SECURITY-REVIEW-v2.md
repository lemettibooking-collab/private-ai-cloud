# PAC-RM-01 independent static architecture/security review v2

Date: 2026-12-06 (Europe/Moscow). Baseline: 97014df160bd9d387408c8e11f68bcce9328e08e.
Mode: ordinary independent read-only repository review; no final-follow-up mutation experiments.

## Verdict: PASS for exact reviewed code scope

No remaining blocking architecture/security code finding was identified after corrections. This PASS is limited to the exact twelve source/test hashes below. Overall task/local/publication status remains BLOCKED until all required exact-source gate evidence closes; no author gate, source waiver, hosted acceptance or implementation publication authority is supplied by this report.

| File | SHA-256 |
|---|---|
| db/migrations/0030_roadmap_epics.sql | 7985dc3e9baa79d93708db7e3aab0515ee5cf48da2dd24d1f71fae591796c818 |
| lib/db/roadmap-store.ts | adbaf77935fa0e542bcff4a4e4992380c1dab6cc4caeb511d094801cc2ee5b7c |
| lib/roadmap/epic-contract.ts | 7d1cde185c7eb7c7cac4282fb7250b14f6f84a3ce43549835b4291967e54ec2e |
| lib/roadmap/epic-owner-commands.ts | f46cf648e451d2e054261907c5bb7adab6022a2540c1f21c47ae26e8c8202d56 |
| tests/deployment-foundation.test.mts | 16425f5089ddd12ab7dccf0f3756cbbaabc64ba855fa57ccb5599bcea47ac686 |
| tests/deployment-migrations.test.mts | ff8a4e8e327a8c5c2db28d9ef72b5a5206c5e0ab8971b4ee12fc95d93b924334 |
| tests/epic-contract.test.mts | 8a6fce8516bb7f80291ff4e8bcc2b8ca857bfb0b00126c2233a3052507936241 |
| tests/owner-task-create.test.mts | a2963df7402ea7767b5cd5f877a0567be5269687a062ecb9c4303a48864913c6 |
| tests/pg/deployment-migrations.test.mts | 0ce0efb04e182767a527da8eb1b3ac4047fce801a08b66d69994aa2544be9d5a |
| tests/pg/epic-foundation.test.mts | 19d00c50caa4057dd559cc31f9325cc8dd134c4ec683dcb32f7914824ffef0c6 |
| tests/pg/executor-provider-constraint.test.mts | f83d3645d4bcbaa97cbb5d3ecaa0288d39fde8fa1c95602fdfed5853e1b50c6d |
| tests/pg/executor-provider-identity.test.mts | 59659f9ade70f291cee0925323d5fa7c2187e82c7eb154f42b0c65706dcdbe0b |

## Reviewed behavior

Migration0030 adds first-class composite-owned Epics, versioned membership with retained unassigned history, immutable factual events and typed Owner commands. Existing task/Milestone/FeaturePlan identities and all29 historical migration bytes are unchanged; no backfill or new execution authority is introduced. Application changes to the old Roadmap module are limited to one additive event-kind union. Existing regression changes preserve old assertions while adding migration0030 and the single new primitive-only importer to finite inventories.

Current Owner authority and active project locks precede protected mutation/replay reads; read projections are explicit, bounded and fail closed. Workspace ownership comes from the existing branded tenant boundary. The mutation transaction serializes through the existing project guard, locks sorted affected Epics and task rows, rejects historical approval/execution/WorkflowRun relationships, and preserves exact historical command results. Ambiguous COMMIT handling inspects evidence only after releasing the prior session and reauthorizing; no mutation retry is introduced.

Immediate row triggers create real OLD/NEW events and typed audits. Direct event/audit insertion at trigger depth1 is denied, and deferred checks bind exact operation intent, actor, ownership, revisions, command result, event counts, audit metadata and enrolled-task journals. Evidence is immutable. Manual tasks retain the whole task row/version; enrolled tasks gain exactly one same-status task revision and existing-shape journal. Membership events explicitly reference both affected Epic revision events. One effective entity revision per transaction is enforced.

Completion requires an exact bounded nonempty factual completed member set, explicit Owner attestation and exact revision/fingerprint binding. Completed Epic/member facts cannot be revised; cancellation freezes membership without changing task progress, plans or financial holds. Reads and completion use257-item limit+1 and deny overflow rather than returning truncated success. Technical task UUIDs are frozen once retained membership exists, preserving immutable audit references.

## Finding resolution and evidence

RM01-01 numeric SQL/TypeScript canonicalization: original independent probe recorded a SQL1.0 intent commit followed by API1 conflict; corrected serializer normalizes integral scale and independent corrected probe confirms exact replay.

RM01-02 non-string reason and RM01-03 hidden blocker edits: initial static review identified insufficient JSON type/operation-delta checks. Corrected SQL requires a canonical string reason, freezes same-state blockers, and compares complete permitted semantic deltas. Independent corrected PostgreSQL probes reject both mutations. No unsupported claim of independently executing missing former-byte RED is made for those two findings.

RM01-04 omitted planning WorkflowRun binding: corrected pre-work predicate includes project_task_planning_requests, including unknown/missing Run state. Author planning-red-confirmed.log records applied versus required conflict under the former predicate, while corrections-green.log and final suite show denial. Exact saved FeaturePlan plan identities additionally discover executor authorities/exposures without equating DevelopmentTask IDs to ProjectTask IDs.

RM01-05 mutable technical task UUID: author self-review supplied task-identity-red.log proving the former UUID update succeeded; the corrected retained-membership guard and final suite reject it.

Final Epic PG evidence inspected: pg-final-epic-green.log,31 passed,0 failed,0 skipped. The previous capacity fixture polluted the shared project's256-task admission limit; the final capacity test uses a separate workspace and retains all256/257 assertions. Earlier failed runs remain failed history. This final31-test execution was performed by the author and inspected by the independent reviewer, not misattributed as an independent rerun. Earlier independent intent probes ran only in uniquely named disposable reviewer databases on the explicitly authorized task-owned loopback PostgreSQL cluster; those databases were dropped.

## Remaining boundaries

The existing operations record explicitly documents administrative bootstrap role pac and absence of a least-privilege rollout. New durable tables reject TRUNCATE, but this review does not certify deployed grants or protect against an administrative owner disabling triggers/performing DDL. No production DB/privilege change was made; such rollout remains separate.

Full-unit/full-PG and required standard-build status must come from completed exact-source receipts. A previous full-suite importer inventory failure cannot be counted green merely because its narrow test correction was reviewed. Build EPERM remains a local gate limitation, not PASS. Existing source-bound conditional dependency/CI controls remain byte-for-byte unchanged and do not authorize this new application/migration/test source delta. A separate exact-source publication revalidation is still required; no commit/push/deployment/merge approval is inferred.

No RM-02–05 behavior, UI/HTTP route, runtime dispatch, provider/executor operation, financial permission or automatic repository mutation was added. This static PASS must not be used to claim baseline execution now requires Epic admission. That remains later approved work and first-live gates remain mandatory.

Detailed per-file bindings, preserved29migration hashes, finding status and review limits: STATIC-ARCHITECTURE-SECURITY-REVIEW-v2.json. Any subsequent reviewed-byte change needs follow-up review. Reviewer made no repository edits or repository Git mutations, production/provider/VPS calls or publication actions.
