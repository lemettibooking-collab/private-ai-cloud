# PAC-RM-01 independent static architecture/security review v3

Date: 2026-12-06 (Europe/Moscow). Baseline: 97014df160bd9d387408c8e11f68bcce9328e08e.
Mode: read-only static follow-up; no new mutation experiments.

## Verdict: PASS for exact reviewed code

No remaining blocking architecture/security code finding was identified after the D1 correction. This is a fresh exact-byte review; prior v2 PASS is preserved as historical evidence and does not bind the changed bytes. Overall task status remains BLOCKED until required final local checks and exact-source publication revalidation close. No production deployment/publication/runtime authority is issued.

| File | SHA-256 |
|---|---|
| db/migrations/0030_roadmap_epics.sql | 7ef1f304b50ffbf4a7205c54da21a2c773b1bf1ddffc8edf77d14ea2e611f6a9 |
| lib/db/roadmap-store.ts | adbaf77935fa0e542bcff4a4e4992380c1dab6cc4caeb511d094801cc2ee5b7c |
| lib/roadmap/epic-contract.ts | b5bcb7d6a22c8e3bbe642c6082a8fd8d937eeef3aa2b4c6f182495d210726b71 |
| lib/roadmap/epic-owner-commands.ts | b75e8e8d2a9f567773ddc487e444810ebf5c6f161496c7b8ef6c7b051205f2ae |
| tests/deployment-foundation.test.mts | 16425f5089ddd12ab7dccf0f3756cbbaabc64ba855fa57ccb5599bcea47ac686 |
| tests/deployment-migrations.test.mts | ff8a4e8e327a8c5c2db28d9ef72b5a5206c5e0ab8971b4ee12fc95d93b924334 |
| tests/epic-contract.test.mts | 79686e2e03f2f31cc8783caac6ec0006cfd74295fee5340dc6bf99d94adab377 |
| tests/owner-task-create.test.mts | a2963df7402ea7767b5cd5f877a0567be5269687a062ecb9c4303a48864913c6 |
| tests/pg/deployment-migrations.test.mts | 0ce0efb04e182767a527da8eb1b3ac4047fce801a08b66d69994aa2544be9d5a |
| tests/pg/epic-foundation.test.mts | 71fab54bbf909b2b8681d35f70c7b6967f762673d436372ea531b54e5e85fdfd |
| tests/pg/executor-provider-constraint.test.mts | f83d3645d4bcbaa97cbb5d3ecaa0288d39fde8fa1c95602fdfed5853e1b50c6d |
| tests/pg/executor-provider-identity.test.mts | 59659f9ade70f291cee0925323d5fa7c2187e82c7eb154f42b0c65706dcdbe0b |

## D1 finding RM01-06 resolved

ADR D1 defines immutable identity as workspace/project/Epic and requires its fingerprint to bind identity. The former semantic digest omitted workspace. Existing ownership/FKs/queries/command fingerprints still isolated tenants; this was a literal approved-design identity-binding gap rather than a demonstrated access bypass.

SQL now hashes ['pac.epic.semantic.v1', trusted workspace UUID text, semantic snapshot]. Pure parseEpicSnapshot requires workspace context and hashes the identical tuple. Both Owner API callsites pass the branded tenant's workspaceDatabaseId; none takes that value from the request. Returned/public snapshots retain their previous explicit schema and do not expose the database UUID. Historical result/evidence hashes inherit the corrected Epic digest without adding a separate authority or schema version ledger. Migration0030 is still an unpublished increment; no applied0001–0029 history or approved ADR bytes were changed.

The new PostgreSQL regression preserves the same project/Epic/content in two workspaces and asserts different semantic hashes, then rejects the foreign snapshot parsed with the wrong trusted workspace. workspace-digest-red.log records identical old hashes failing notStrictEqual. pg-freeze-epic.log records32/32 passed, no skips; unit-freeze-focused.log records41/41 passed, no skips. These author-run logs were inspected by the independent reviewer, not claimed as independent reruns. This report does not count pre-correction broad-suite results as final exact-byte evidence.

## Retained review conclusions and limits

The five prior corrected findings remain resolved: SQL/TS canonical numeric scale; strict reason type; complete permitted semantic deltas and blocker changes; planning/unknown Run pre-work exclusion; retained task audit UUID identity. Sorted ownership/task locks, lifecycle/completion/terminal constraints, immutable command/event/audit/task bridges, bounded projections, tenant/Owner authorization and historical task/Milestone/FeaturePlan preservation remain consistent with the earlier full static review. All29 historical migration hashes remain unchanged; git diff --check passes.

Existing test corrections remain finite inventory updates and meaningful regressions, with no deleted or weakened old assertion. Capacity256/257 assertions use an isolated workspace. No RM-02–05 behavior, UI/HTTP endpoint, provider/executor/financial/repository operation or automatic admission authority is added.

Prior v2 review details, probe distinctions and documented administrative DB-role boundary remain applicable. New TRUNCATE guards do not establish protection against a DB owner disabling triggers/DDL, and deployed grants were not inspected or changed. Full unit/PG, lint/typecheck and standard-build receipts must bind these final bytes; build EPERM is not PASS. Existing source-bound conditional security/CI restrictions remain unchanged and do not cover the new application delta without separate revalidation. No commit/push/deployment/merge approval is inferred.

Reviewer changed no repository files or Git state and performed no new mutation experiments, provider/production DB/VPS/network/publication actions in this follow-up. Any subsequent reviewed-byte change requires further exact-byte review. Machine-readable evidence: STATIC-ARCHITECTURE-SECURITY-REVIEW-v3.json.
