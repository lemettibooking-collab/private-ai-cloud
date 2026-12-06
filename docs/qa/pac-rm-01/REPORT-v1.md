# PAC-RM-01 — Epic Foundation implementation report v1

Date: 2026-12-06 (Europe/Moscow). Branch: feature/development-agent-module.
Baseline remains 97014df160bd9d387408c8e11f68bcce9328e08e. Changes are uncommitted.
Local verdict: **BLOCKED — NOT READY**. No author-issued implementation gate PASS.

## Implemented scope

- db/migrations/0030_roadmap_epics.sql: five approved durable objects, composite ownership and
  references, bounded canonical metadata, lifecycle and terminal guards, per-Epic/member revisions,
  exact auto-generated OLD/NEW events and typed audits, immutable command evidence, deferred
  command/result/event/audit checks, task-journal bridge, indexes and statement TRUNCATE guards.
- lib/roadmap/epic-contract.ts: exact hostile-input-safe validation, canonical typed commands,
  tenant-bound semantic fingerprints, lifecycle/CAS rules and validated explicit public projections.
- lib/roadmap/epic-owner-commands.ts: createEpic, editEpicMetadata, transitionEpic,
  changeTaskEpicMembership and two authorized read projections. Existing branded tenant,
  Owner/project locks, project guard and one-session transaction helper are reused. Replay is
  actor/intent bound; uncertain COMMIT reconciliation reauthorizes on a new session and reads
  evidence only. No UI/HTTP/model/provider/executor port or execution authority is added.
- lib/db/roadmap-store.ts: additive Epic task-event kind in the existing journal helper type.
  Historical RoadmapTask snapshot/replay keys, fingerprints and all old event kinds stay intact.

Manual task rows/versions remain unchanged by membership; enrolled membership creates exactly
one same-status task+1 update, old-shape journal and audit in the mutation transaction. Source/
destination Epics each advance once. Existing Milestone and immutable FeaturePlan/approval facts
are preserved. Terminal membership and completed-task evidence are frozen. Pre-work rejects
prior planning Run requests (including missing/unknown Run), linked runtime/controller/approval
history and executor evidence discoverable through exact FeaturePlan identity. No DevelopmentTask
ID is guessed to be a ProjectTask ID. Draft plans without persisted Run/authority bindings remain
assignable. Completion records current factual status, not fabricated QA/PR acceptance.

No RM-02–05 behavior, global Roadmap revision, execution evidence model, context snapshots or
Epic-aware autonomous-admission fence is implemented. No first-live authority is implied.

## Tests and compatibility

Final unit: 3799/3799, no failures/skips. Full PostgreSQL regression: 1017/1017, no failures/skips.
That full run's Epic file contained31 cases. Later narrow D1/D2 changes are covered by final
exact-source Epic suite33/33; final full unit3799 and focused unit41 also pass. All raw results,
including unsuccessful earlier attempts, are retained in evidence/. CHECKS-v1.json specifies
which source/case sequence each result covers; no sum of overlapping suites is claimed.

Fresh 0001–0030 and a separately populated 0029→0030 database both pass. The latter preserves
whole old task/plan/Milestone/approval/journal/audit rows and produces zero backfilled Epics or
memberships. Existing inventory assertions expand from29 to30 while retaining the historical29
slot and prior checksum assertions. The exact Owner-primitive importer allowlist adds only this
new internal module and explicitly forbids it calling createTask/attachRun; no old assertion is
removed. No existing test is skipped, deleted or weakened.

Coverage includes both attachment-first/membership-first barriers, competing assignments and
lifecycle CAS, readiness claim races, completion versus assignment/metadata, cross-project key
collision, concurrent exact replay, retained ABA membership revision, Owner lock/revocation,
negative RBAC/tenant reads, commit ACK loss with committed/absent/revoked evidence, SQL orphan/
contradictory intent/audit rejection, same-transaction bridge, canonical Unicode/int/byte bounds,
terminal/history immutability and the256/257 member limit. Every test uses local deterministic
fixtures; no provider/OAuth or production database call occurs.

## Independent findings and corrections

The independent reports/probes in independent/ are immutable copies; earlier findings and PASS
versions remain point-in-time evidence. Final v4 is **static architecture/security PASS** for
exact four production hashes, with author PG evidence inspected. It is not a full executable
independent implementation gate or publication acceptance.

Corrections preserved with RED/GREEN evidence:

1. PostgreSQL numeric1.0 versus JS1 canonicalization: normalize typed integer serialization;
   exact SQL-produced intent now replays through the ordinary API.
2. Non-string SQL reasons and hidden same-status blocker edits: enforce JSON string reasons and
   complete per-operation semantic deltas, with immediate blocker transition guard.
3. Missing planning Workflow Run binding in pre-work: conservative exclusion; RED observed
   applied instead of conflict, corrected GREEN denies unknown/missing Run history.
4. Mutable technical task UUID after membership could break immutable audit identity: freeze
   it for retained membership history; RED accepted mutation, corrected GREEN rejects.
5. D1 semantic identity binding omitted workspace in the digest itself: include trusted workspace
   UUID in hash input and parser context, without adding it to public snapshots. Identical Epics
   in different tenants now differ and wrong-tenant parsing fails.
6. Terminal no-op status ordering: validate CAS, then reject no-op with invalid_input without
   DML; replay remains first. All terminal facts stay immutable.

Initial test-harness failures are also retained honestly: an invalid revocation status fixture,
foreign-object helper that read before exercising the API, cleanup timing under name filtering,
and shared-project capacity pollution. Those fixtures were corrected without removing expected
security assertions. Initial full unit failed its exact importer inventory; initial full PG failed
one polluted fixture. Later green runs are separately identified.

## Gates, boundaries and remaining risk

Lint and typecheck pass; lint retains one pre-existing unused-variable warning. Standard build
fails with Turbopack/PostCSS worker port-binding EPERM even on pinned Node24.22.2/npm11.8.0;
this is recorded as environment limitation, never PASS. No alternative bundler or waiver is used.

The published CI source checker intentionally rejects this new backend/migration/test delta.
Existing conditional source/dependency helpers, descriptors, manifests, advisory corpus, expiry
(2026-12-13 23:59:59 Europe/Moscow), Linux/trusted-source and PostCSS restrictions are unchanged.
No fresh dependency waiver or hosted/source acceptance is claimed. Any future publication needs
its own independently reviewed applicable exact-source allocation and mandatory gates. No CI
workflow or source allowlist was edited in this task.

Local source proof checks all unchanged baseline bytes/modes, all29 historical migrations,
approved ADR/spec/Owner evidence and final implementation hashes. Exact changed-file hashes
are listed in CHANGED-IMPLEMENTATION-v1.json; the final complete delta, including this evidence,
is externally bound in /tmp/pac-rm-01/FINAL-CHANGED-FILES.json to avoid recursive self hashes.
Final external receipt: /tmp/pac-rm-01/FINAL-LOCAL-RECEIPT.json.

DB-role limitation: docs/operations/vps-container-foundation.md documents the bootstrap pac
administrative principal and deferred least-privilege rollout. New statement-level guards reject
TRUNCATE, but a DB owner/superuser can disable triggers/perform DDL. This task does not establish
least-privilege deployed grants, contact the VPS, change roles or expand that trust boundary.
A runtime/migrator privilege split remains separate hardening/deployment work. No RLS claim.

The task-owned disposable PostgreSQL16 cluster is stopped and removed; zero fixture databases
remained before teardown. Production DB/VPS, dependencies, auth/session surface, approved ADR,
executors and financial authority are unchanged. No branch, commit, push or main merge.

Final author disposition: **BLOCKED — NOT READY** pending supported build and independent full
implementation/source gates. PAC-RM-02 and publication remain outside this task.
