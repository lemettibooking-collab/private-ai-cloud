# Durable Run attachment correction — final gate input report v2

Date: 2026-12-07 Europe/Moscow. Branch feature/development-agent-module; accepted source base d15e4873d39f4bcc8855c795ebc2b58e7425f99e.
This version supersedes the earlier incomplete author snapshot REPORT-v1 without overwriting it. Final source/CI security attestation and publication-readiness/commit receipt are external to this frozen source tree to avoid a self-referential receipt hash. No hosted/production acceptance is inferred.

## Implementation and authority

Owner exact-v2/C1–C4 approval and independent registration PASS were verified before code. Fourteen backend/migration/test paths are bound by CANDIDATE-CODE-MANIFEST-v6 SHA25669445cc2f78ffa6a1d9e44c2f56342824ed8b0b0acc185b79188ee112efc648d. Migration0030a, finite shared inventory/ledger extension and existing attachRun writer preserve all0001–0030, reserved0031–0033, task/Milestone/FeaturePlan identities, journals and existing execution authorities.

Run links, attachment audits and history-bearing task identities become durable; global retained link UUIDs cannot be reused, including foreign audit-only history. Future link/audit correspondence is same-transaction and bidirectional; legacy link-only/audit-only facts are retained without invented actors/events/Run links. Specified mutations require READ COMMITTED. Historical closure/settlement/recovery remains under existing contracts. Every original pre-work exclusion remains, with retained audit history added. Supported attachment locks authority→project→guard→task→Run and requires correction capability before mutation.

The shared Owner transaction helper now explicitly destroys a connection-class SQLSTATE08 session even after successful ROLLBACK, matching existing AGENTS rules. Four focused unit cases provide three RED failures on the old helper and allfour GREEN on correction, including an ordinary23514 reuse control. No business authority changes.

## Independent implementation acceptance

The first reviewer tool turn was NOT COMPLETED; that historical receipt remains. A distinct safer standard verification independently executed v4:1035PG/4transaction GREEN, but issued FAIL for retained foreign UUID consistency and missing mandatory ledger/isolation/race proof. That FAIL remains preserved.

IMP-01 is fixed with a migration-aligned future identity guard; author foreign-UUID RED/GREEN is preserved. IMP-02 is covered by tracked populated30-row receipt upgrade/preservation, metadata-only unexpected0031 rejection, both non-RC membership/identity UPDATE cases, and actual observed direct-SQL guard/task lock waiters before attachment COMMIT. No0031 SQL was applied. All tests remain present.

Exactv5 passed independent1042PG/4transaction/13migration-unit. V6 changes only a type-erased test Promise definite-assignment declaration found by typecheck; production/SQL bytes are identical. An additional independent full exact-v6 run passed1042/1042 with no skip/cancel/failure and4/4 transaction cases. Review JSON SHA256e68d54f9fa99c393873515624b1faa30d41de7867f405494c0185c163419e16a. IMP-01/02 are closed by independent review, not by author assertion.

## Local verification and limitations

Correction-only publication projection full npm test passed3926/3926. Source-focused suites passed171/171; security boundaries57/57. Typecheck passed; lint passed with one existing unused-variable warning. Standard npm run build was attempted with byte-identical internal dependency clones, unchanged configuration and stripped privileged environment; network font fetching was unavailable. Earlier isolation/sandbox/ENOSPC failures are retained and never marked PASS. Linux GitHub Actions remains authoritative for standard build/npmci/Docker/hosted workflows; none was run under this no-push task.

Fresh npm audit signatures match the exact retained10dev/0production records. Expiry remains2026-12-13T23:59:59+03:00 and must be checked at actual later publication time. No dependency, signature, OS/scope or generated-code/PostCSS waiver was renewed or broadened.

## Source/CI allocation and WIP preservation

Source verification uses accepted baseline plus exact correction and approved CORR authority/evidence only. All frozen RM02 code/tests/docs remain excluded from publication and preserved in the actual worktree. Root canonical documents contain that frozen registration, so independently reviewed correction-only canonical projections are used instead; original root registration/bytes/receipts are preserved, not silently substituted. Publication projection review independently passed.

A new source checker retains the accepted checker defenses with only its manifest target changed. Schema5 dependency allocation pins the immutable Epic parent, inherited Linux/expiry/signatures, finite exact modifications/additions and all current code/helper/workflow hashes. Allthree existing jobs freeze new plus transitive helpers/descriptors outside test-owned checkout; stages, network/unprivileged boundaries, before/after checks and Docker behavior are retained. Historical tests use only ten literal baseline inputs; every actual current byte is separately guarded. New direct byte/delta mutations and full source checker failures are tested; unrelated whitespace errors remain denied alongside six exact historical observations.

The complete source manifest is self-bound through the reviewed Git blob/external trusted copy, not a recursive digest. Author source checks are not independent source/CI acceptance. The external final exact-tree source-security PASS is mandatory before scoped product commits. Product HEAD was unchanged at this report input freeze; temporary detached metadata commits are source-verification fixtures only, with no development branch refs.

Both earlier reviewer/author disposable cluster failures and their cleanup are preserved. Independent exact-v6 cluster was stopped and removed. No VPS, production migration, live provider operation, UI/runtime authority, branch, main merge or push. RM02 remains BLOCKED until corrective independent acceptance and separately authorized hosted publication; this task grants no autonomous execution.
