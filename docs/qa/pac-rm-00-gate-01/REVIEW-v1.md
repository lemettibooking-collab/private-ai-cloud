# PAC-RM-00-GATE-01 — independent design review v1

Date: 2026-12-06, Europe/Moscow. Mode: DESIGN REVIEW ONLY.
Exact baseline: `cfae4b60c15128fbf654362220eb993f7d0be4fa`.
Exact input: [preserved original proposal v1](PROPOSAL-v1.md), SHA-256
`cf7860b20b0c217d2aa57f1d650ec41f7507f5d5ed20160e13f8cd27b5d741fe`.

## Independent architecture/security verdict: FAIL

The proposed five-state lifecycle is coherent; its required integrity and concurrency policy is
not sufficiently specified for implementation acceptance. FAIL denotes unresolved design
blockers, not an implemented exploit. No conditional PASS is issued for security decisions that
remain undefined. An independent read-only Principal Architect/PostgreSQL Security sub-review
separately returned FAIL for the exact v1; its findings are recorded below with the lead review.
The reviewer authored no production code or SQL. No implementation exists for this task.

The [revised ADR v2 candidate](../../architecture/pac-rm-00-epic-roadmap-adr-v2-candidate.md) and
[0030 specification v2](MIGRATION-0030-SPEC-v2.md) are proposed corrections, not accepted architecture.
Owner approval is absent. Neither this review nor corrected prose permits PAC-RM-01 to start.

## Findings and exact corrections

| ID | Severity | v1 gap and evidence | Required correction / proposed location |
|---|---|---|---|
| A1 | HIGH, blocking | §5 says preserve task version/journal without choosing how. [0019 lines 70–105](../../../db/migrations/0019_roadmap_foundation.sql#L70) requires every enrolled task UPDATE to advance +1 with same-transaction matching journal; manual version changes are rejected. | Separate retained member revision. Manual task row untouched/version 0; enrolled same-status +1 with linked task/member/Epic events and atomic audits. Add new event kind through 0030, preserve historical snapshots. ADR D3; spec guards 3–4. |
| A2 | HIGH, blocking | “Before bindings would be invalidated” (§5.5) is not an executable predicate. [Approval binding](../../../lib/db/roadmap-approvals.ts#L88) requires exact task version/plan; [controller DB guard](../../../db/migrations/0020_development_controller.sql#L145) uses separate durable approval/execution facts. | Explicitly reject moves with binding/controller/run/executor history; draft plans alone remain safe. Apply to first assignment too, under locks and DB checks. Conservative lifetime-history exclusion is proposed for Owner choice, ADR D3. |
| A3 | HIGH, blocking | §4 freezes terminal Epics but §3 cancellation says dependent work waits until resolved; removal from a cancelled Epic is unspecified. | Freeze terminal membership, exclude annotations, define endpoints for every state and acknowledge rescue is outside MVP; Owner must approve stranded unfinished membership or choose a newly reviewed recovery design. ADR D2–3. |
| A4 | HIGH, blocking | §3 completion requires undefined required blockers/acceptance evidence; §6 assigns acceptance to 0032. Membership/task-version snapshot is absent. | Define blocker state, locked nonempty all-completed member set, exact Epic/member/task version attestation; distinguish Owner statement from verified execution evidence. 0030 owns local attestation; 0032 references it and existing task decisions. ADR D2/D5. |
| A5 | HIGH, blocking | §7 names deterministic locking but not its order or phantom prevention. [Project guard](../../../lib/db/roadmap-store.ts#L30) and [controller mutation](../../../lib/db/development-controller-store.ts#L162) already serialize supported work; [claim](../../../lib/db/roadmap-store.ts#L96) also locks task/milestone/dependencies. | Specify authority→project→guard→sorted Epics→sorted tasks; protect member insertion/removal and approval/task-transition races. Require trigger-side serialization for new direct-SQL paths, with safe abort for arbitrary conflicting SQL. ADR D4; spec guards 2/7/9. |
| A6 | HIGH, blocking | §6 defers exact tables/triggers while claiming direct SQL cannot omit evidence. “An event exists” cannot establish exact change/audit consistency. | Composite FKs; current membership uniqueness; exact snapshot/revision chain; bidirectional same-transaction command/event/audit checks; orphan/contradiction rejection; immutable bound audits; restrictive deletion and explicit TRUNCATE/DB-owner assumptions. Spec relational layout and guards 1–9. |
| A7 | MEDIUM, blocking | §4 bounds/canonicalization/revision/no-op/annotation semantics unspecified. | Choose numeric/text/array bounds, priority/null rules, initial revision 1, CAS, membership-induced source/destination Epic revisions, retained member revision, no-op rejection and versioned hash recipe; no annotations. ADR D1–3. |
| A8 | MEDIUM, blocking | §6 puts membership consistency in 0031 and Owner acceptance in both 0030/0032. | Local ownership/uniqueness/audit integrity mandatory in 0030; aggregate revisions/invalidation 0031; execution evidence references 0032; immutable context/revalidation 0033. Existing task Owner result acceptance already lives in 0020. ADR D5. |
| A9 | MEDIUM | §7 exact-intent replay/uncertainty is underspecified. [Owner command journal/reconciliation](../../../lib/roadmap/roadmap-owner-commands.ts#L21) is workspace scoped, shared across projects, with compact JSON bound in [0019](../../../db/migrations/0019_roadmap_foundation.sql#L54). | Reuse that ledger; typed linked evidence, compact validated result, actor/operation/expected-revision fingerprints. Cross-project key collisions roll back loser. Release uncertain session then reauthorize/evidence-only reconcile, never rerun work. ADR D4. |
| A10 | MEDIUM | §3 describes admission effects absent from existing claim/readiness predicates. [Owner projection](../../../lib/db/roadmap-owner-read.ts#L90) and claim have no Epic predicate. | State RM-01 gives no Epic-aware admission guarantee; later RM-02–05 add/revalidate fences and first live work stays globally blocked. No premature execution change. ADR D2/D5. |

## Compatibility conclusions

- Stable composite ownership, zero-or-one membership, no invented backfill, and independent
  Milestone delivery dimension align with [Roadmap §13.1](../../ROADMAP.md#131-mandatory-epic-roadmap-before-first-autonomous-run).
- Preserve old RoadmapTask keys and replay/fingerprint bytes. [roadmap-store.ts lines 48–62](../../../lib/db/roadmap-store.ts#L48)
  exact-validates old keys; adding epicId there would break historical replay. Introduce separate
  Epic/member projection. Existing ProjectTask public contracts need no destructive rewrite.
- Controller-owned fingerprint [lines 71–76](../../../lib/db/development-controller-store.ts#L71)
  excludes parent task status/version, but approval/result acceptance still bind task versions.
  Do not misdiagnose every member version increment as a controller fingerprint change; it is
  still unsafe to silently relabel old acceptance. Proposed pre-work exclusion avoids that.
- Keep [0020 task completion backstops](../../../db/migrations/0020_development_controller.sql#L160)
  intact. Completed legacy/manual facts do not prove QA, independent Security or verified PR evidence.
- Existing milestone_key, FeaturePlan revision bytes, task IDs, typed approval bindings, exposure
  holds and controller/executor history remain untouched. No source of new execution authority.
- Tenant IDs come from the branded resolver, not caller fields. [Owner lock](../../../lib/tasks/owner-task-mutations.ts#L188)
  precedes business/replay/reconciliation reads; negative authorization performs no business read.
  Application RBAC and DB relational integrity are distinct; a user FK does not authenticate SQL.
- [Transaction helper](../../../lib/db/executor-start-transaction.ts#L31) uses one session, no retry,
  destroys uncertain sessions and permits evidence-only recovery afterward. No nested pooled connection.

## Owner decisions requiring explicit approval

1. Exact bounds, P0–P4 priority, initial/CAS revision semantics, no-op policy and key ownership (D1).
2. Lifecycle table; active-scope edits; single blocker reason; strict terminal freeze; excluding
   annotations; frozen cancelled membership and separate future rescue policy (D2).
3. All-completed factual member semantics; exact Owner attestation/version binding; manual facts
   remain distinguishable from verified gates; no retroactive assignment of completed tasks (D2).
4. Initial/move/unassign eligibility, draft/active/blocked endpoint rules, lifetime-history binding
   exclusion, preserving saved draft plans, member/Epic/task revision coupling and new event (D3).
5. Server-internal Owner contracts, actor-bound idempotency, result shape, direct-SQL trust boundary,
   exact supported lock order and bounded evidence model (D4).
6. 0030–0033 split and no first-live admission guarantee until all increments are accepted (D5).

These are choices for approval, not automatic mandates from this reviewer. If Owner chooses
alternative cancellation/recovery or approval-history rules, revise and independently review
that exact candidate before implementation. This review stops at the corrected proposal.

## Verification and release disposition

Review used repository source at the exact baseline, original proposal hash, independent source
inspection and static compatibility/concurrency analysis. No SQL, DB cluster, test harness,
provider call or production code was run/changed. This is not experimental PostgreSQL proof.
Design-only checks: document-link/inventory/hash checks and git diff --check; see EVIDENCE-v1.json.
Previous turn's baseline runtime gates are not rerun or represented as validation of this design.
Executable lint/typecheck/unit/build/PG gates are implementation obligations for RM-01; no PASS
for those is inferred from this review.

New documentation paths are outside the current [conditional source allowlist](../../../scripts/verification/dependency-disposition.mjs#L17).
No helper/descriptor/manifest/security waiver was broadened. Required exact-source documentation
revalidation, canonical registration, commit and Owner approval are pending. New-file SHA-256
inventory records review artifacts only, not a replacement for protected source/security manifests.

Verdict applies only to original v1: FAIL. See the later [independent v2 follow-up](INDEPENDENT-FOLLOWUP-v2.md)
for its exact-byte design PASS. Revised v2 remains PROPOSED, pending Owner approval and the
other D6 acceptance requirements. PAC-RM-01 BLOCKED. No migration 0030 authored.
