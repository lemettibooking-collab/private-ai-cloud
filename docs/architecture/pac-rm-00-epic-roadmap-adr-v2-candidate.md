# PAC-RM-00 — Epic Roadmap ADR v2 candidate

Date: 2026-12-06 (Europe/Moscow). Baseline: `cfae4b60c15128fbf654362220eb993f7d0be4fa`.
Status: REVISED PROPOSAL, NOT OWNER APPROVED, NOT ACCEPTED.
Supersedes no accepted architecture. Derived from the preserved [v1 proposal](../qa/pac-rm-00-gate-01/PROPOSAL-v1.md).
Review: [PAC-RM-00-GATE-01](../qa/pac-rm-00-gate-01/REVIEW-v1.md).
This document specifies design only. No migration, runtime, financial or publication authority.

## Authority and decision

[Canonical Roadmap](../ROADMAP.md#131-mandatory-epic-roadmap-before-first-autonomous-run) and
[approved allocation](roadmap-mvp-prerequisites-v1.md) require:
Project → Epic → ProjectTask → FeaturePlan revision → DevelopmentTask.
Project → Milestone → ProjectTask remains an independent delivery dimension.
Each task has zero or one current Epic. Cross-Epic prerequisite edges remain within the
same project/workspace. No new Feature entity, approval queue, controller, graph store,
provider, runtime, HTTP endpoint or UI action is authorized by this ADR.
RM-01 adds server-internal domain/Owner API contracts only; UI wiring requires its own approved scope.

## D1 — Identity, shape and bounds (proposed)

Epic identity is immutable `(workspace_id, project_key, epic_key)`. Stable keys follow
`^[a-z0-9][a-z0-9._-]{0,63}$`. No rename, reparent, delete or key reuse. A technical UUID
may serve existing audit entity references; it never replaces composite ownership.
Creation is explicit, in draft at revision 1. No placeholder/backfill Epic or membership.

All metadata required at creation: title, objective, acceptance criteria. Proposed bounds:
title 1–200 characters; objective 1–1000; description null or 1–4000; criteria 1–32
unique strings of 1–1000; non-goals 0–32 unique strings of 1–1000; priority null or P0–P4.
Trim text; reject empty/control/secret-like text under existing Roadmap text rules.
Use exact ordinary own-data objects, reject proxies/accessors/unknown fields without invocation.
DB also enforces types, lengths, array cardinality/item validity and uniqueness, not just JSON shape.
Canonical UTF-8 bytes are bounded to 128 KiB per Epic snapshot; command result stays below the
existing Owner command ledger's 8192-byte bound (identity/revisions/fingerprint only).
Use domain-separated SHA-256 over deterministic captured canonical JSON. Array sets are sorted
with existing code-unit comparator, duplicates rejected; keys and enum values are locale-neutral.
Fingerprint recipe is versioned, excludes generated timestamps and binds all semantic metadata,
identity, status, blocker state and revision. Event snapshots also retain factual timestamps.
Persist timestamps server-side, immutable created_at; updated_at monotonic; terminal timestamp
present exactly for its corresponding completed/cancelled status. Never trust caller timestamps.

## D2 — Lifecycle and blockers (proposed)

| From | Allowed next states |
|---|---|
| draft | active, cancelled |
| active | blocked, completed, cancelled |
| blocked | active, cancelled |
| completed | none |
| cancelled | none |

Every effective change is an authenticated Owner command with CAS, revision and atomic audit.
Activation means organization is active, grants no plan approval or execution permission.
Create/metadata edits never activate automatically. Status transitions use separate typed commands.
A new-key metadata command with no effective metadata change is invalid_input without events or
revision increments; changing only its reason is not a metadata change. Same-state transitions
are invalid_input; unblock requires blocked→active plus a nonempty resolution reason. Exact
replay of a previously applied command remains replayed, never re-evaluated as a no-op.
All metadata can change in draft/active/blocked, with explicit change reason (1–1000 characters).
After activation, objective/criteria edits produce a new exact revision; prior acceptance is not
inherited for that revision. Existing task/plan approvals remain historical bytes, not approval of
new Epic scope. No new work may rely on obsolete revision bindings once RM-02–05 fences exist.

Use a single required blocker reason (1–1000) in blocked; it must be null in draft/active/terminal.
There is no independent unresolved-blocker list in RM-01. Unblocking explicitly resolves that
blocker with recorded reason; completing from blocked is forbidden. Multiple/graph-derived
blockers belong to later readiness projections, where unknown remains blocking.
Terminal Epics, metadata, membership set and evidence are immutable. Administrative annotations
are excluded from MVP entirely. A terminal Epic cannot gain/lose a member, even via task deletion.

Completion is allowed only from active, under locks, with ≥1 member and ALL current members
factually completed with completed_at present. No cancelled/failed/recovery_required/unknown member
qualifies. Lock and capture exact sorted member/task versions and membership versions without
truncation; maximum 256 members per Epic, consistent with the existing bounded project graph.
A bounded Owner acceptance statement (1–1000) must bind the pre-completion Epic revision,
metadata fingerprint and exact member-set/task-version fingerprint. Store actor/time/command and
the locked factual member snapshot atomically. Owner text is an attestation, never verified QA/PR evidence.
Legacy/manual completed status is only the existing stored fact; do not infer missing gates or
approval. Since initial assignment is pre-work only, already completed legacy tasks cannot be
retroactively assigned to manufacture completion. Existing task completion rules remain untouched.

Cancellation requires reason, freezes membership and does not cancel tasks, revoke/issue approvals,
settle exposure or terminate workers. Existing in-flight work uses its existing recovery/settlement
contracts. Future admission rejects non-active Epics and propagates explicit dependency blockers;
that requires RM-02–05, not an assertion that the baseline already enforces it. No first live run
is allowed between these increments. Cancellation with unfinished frozen members is intentional;
rescue/reparenting of those members is outside MVP and requires a separately approved policy.

## D3 — Membership and pre-work boundary (proposed)

Store a separate current membership record per task; retain it with nullable epic_key after
unassignment. Absence means never assigned at membership revision 0. First assignment creates
revision 1; each effective move/unassignment increments it by exactly one. Do not delete the row.
No backfill of revision-0 records. Membership FK carries workspace/project on both sides.

All assignment/reassignment/unassignment commands require: active project; task draft/ready;
source and destination (when present) draft/active/blocked; expected current membership revision
and source key; exact task state_version; expected revision for each affected Epic. Missing,
terminal, foreign or mismatched identities fail closed. Same source/destination is invalid input
(use original command replay for idempotency); unassigning a never-assigned task is invalid input.

Conservative MVP pre-work rule: deny ALL membership changes if any controller current state,
controller development run, task-linked workflow run, Roadmap approval binding or controller
Owner-gate binding exists for this task, including pending/rejected historical bindings.
Also deny any task-linked executor authority/attempt exposure discoverable through those
relationships. A raw orphan/corrupt relationship fails closed. An unsaved candidate or saved
immutable draft FeaturePlan alone does not block; never modify its bytes or revision.
This deliberately prevents moving an approved task merely because its status was reset.
Historical bindings remain unchanged; relaxing this restriction requires a separately approved
revalidation policy. Supported approval/controller writers serialize through the same project guard.
The task-linked run attachment path locks the task; its serialization must be covered by RM-01 tests.

For an unenrolled task (milestone_key null), never update its ProjectTask row for membership;
state_version remains 0. For an enrolled task, membership change MUST increment state_version
exactly once without changing status/title/type/goal/milestone/metadata/plan. Write a matching
roadmap_task_events entry and existing task-transition audit in the same transaction. Introduce
an additive `epic_membership_changed` task event kind in 0030 and its internal TypeScript union;
retain all existing event kinds and the historical result_task shape/fingerprint recipe.
The new membership event binds old/new Epic, membership versions, affected Epic revision events,
and the exact old/new task versions and task journal command. Guard against mismatched or
missing event links in either direction at COMMIT. A membership journal alone is insufficient.
No task completion/state transition gains an Epic side effect.

Each membership change increments each distinct affected Epic revision exactly once (even
unassignment/reassignment); source and destination member-set changes have immutable Epic events.
Task progress does not automatically bump Epic revisions; completion captures current task versions.
Keep membership revisions separate from ProjectTask state_version and Epic revision. None is a
roadmap-wide revision. A stale command cannot succeed after assign→unassign→assign (ABA).

## D4 — Authorization, locks, commands and ambiguity (proposed)

Trusted configuration receives only the frozen/branded tenant from the existing resolver, never
caller workspace IDs. Resolve authenticated server identity once; lock Owner authority before
ANY protected Epic/task/replay read. Existing RBAC Owner predicate applies unchanged.
Read facades also authorize before business reads, use explicit bounded public projections,
never expose raw rows, driver errors, tenant DB identifiers or command internals. Missing and
denied objects share opaque unavailable responses. Reads never upsert project guards.

Supported mutation order: Owner authority SHARE locks → active project/workspace SHARE →
existing roadmap_project_guards UPDATE (insert if needed only on mutation) → authorized command
replay lookup → distinct affected Epic rows UPDATE in stable key order → affected task rows in
stable task key order → member records → read/validate binding facts → write journals/audit/result.
An already-held task lock is not upgraded via a second connection. Completion takes SHARE locks
on all member task rows in sorted order before evaluating its predicate. No slow/non-DB await,
session-local settings/advisory locks or network work inside a transaction. No generic retry.
Revocation/project pause must commit before authorization/check or wait until this transaction ends.

At READ COMMITTED the project guard serializes supported Epic, membership, claim, approval and
controller commands. It prevents membership phantoms for supported writers. Row locks serialize
independent task updates/run attachment. Integrity triggers for new records must also acquire the
project guard and affected Epic parents before validating membership/completion; checks on
completed members must forbid status/completed_at/deletion/identity changes that invalidate a
terminal Epic. FK checks alone are insufficient for membership UPDATE/unassignment races.
Arbitrary direct SQL may lock rows before triggers; deadlock/serialization abort is a safe failure,
not a supported liveness guarantee. Direct SQL cannot commit an integrity violation; hostile DB
superusers/disabled triggers are outside PAC's tenant/RBAC boundary. No claim that a caller with
unrestricted DB writes is authenticated by a supplied actor UUID.

Use the existing workspace-scoped roadmap_owner_commands for immutable exact-intent results,
not another approval ledger. Domain-separated intent binds operation, actor, project/task/Epic
keys, every expected revision/source key, normalized metadata/reason/attestation. Key is unique
across Owner commands in a workspace, not per Epic/project. Same key changed actor/intent conflicts;
replay returns original compact result, even after newer mutations, without a new revision/audit.
Unique-key races across projects rollback the losing transaction; resolve against committed
command evidence only after releasing its session and reauthorizing. No unrelated work is retried.
Missing/contradictory/oversized journal or result evidence is recovery_required, never success.

New Epic command results carry reserved kind `pac.epic.command.v1` and operation discriminants.
An additive deferred guard on those Owner command rows requires their typed envelope; typed
Epic audit events use reserved `roadmap.epic.*` and `roadmap.epic_membership.*` prefixes and
require corresponding evidence. Leave all legacy command/audit formats unchanged.
Exactly one immutable command evidence envelope links typed Epic/membership events and audit IDs.
Avoid circular hashes: hash a versioned semantic evidence payload (canonical intent, actor,
entity keys, before/after revisions and semantic outcomes), excluding audit IDs, timestamps,
the final compact result and its fingerprint. Compact result binds that payload hash; the
envelope stores the payload/hash, final result fingerprint and separately verified audit links.
Cross-table deferred checks enforce semantic equality, actor/tenant/command/revisions, exact event
counts and same transaction, including command-only or audit-only attempts. All new evidence
rejects UPDATE/DELETE; bound audit rows reject mutation/deletion. No global weakening/change of
old audit behavior. Event ordering is per entity revision, not timestamp/sequence assumptions.

Reuse executor-start-transaction.ts disposal rules. Failed BEGIN, attempted uncertain COMMIT,
failed ROLLBACK and session-breaking errors destroy the session. After uncertain COMMIT,
release first, reauthorize in a fresh bounded read transaction and inspect exact committed result
and linked evidence. If absent/unreadable/conflicting, return recovery_required; never assume
rollback, reissue mutation or report applied. Historical replay is not current execution approval.

## D5 — Migration responsibilities (proposed)

| Migration | Exclusive new responsibility | Explicit boundary |
|---|---|---|
| 0030 Roadmap Epics | Local identity/metadata/lifecycle, Epic/member revisions/events, typed Owner attestation, task-journal bridge and command/audit consistency | No aggregate Roadmap revision, prerequisite graph redesign, prepared-work invalidation engine, execution/gate/PR evidence model or context snapshot |
| 0031 Roadmap Revision Integrity | Aggregate structural revision; dependency/cycle/readiness and prepared-work revalidation on exact Epic/member/task/Milestone/plan changes | Consumes immutable 0030 facts; does not redefine their identities or rewrite history |
| 0032 Roadmap Execution Evidence | Typed references/projections for exact existing runs, attempts, QA/Security/PR and existing task-result Owner decisions | Reuses existing authorities; does not recreate Epic attestation or task approval decisions |
| 0033 Roadmap Context Snapshots | Immutable context bindings and current-authority revalidation/invalidation using 0030–32 revisions/evidence | Context grants no authority, no mutable parallel memory truth |

0030 includes all local membership uniqueness, ownership, terminal restrictions, and audit checks
immediately; they cannot be deferred to 0031. Task-level Owner result decisions already exist in
0020; 0032 references them. Later evidence may link the immutable 0030 Epic attestation, never
replace it with a second decision. All first-live prerequisites remain blocked until RM-01–05
and their independent acceptance complete. No historical migration 0001–0029 is edited.

## D6 — Owner decisions and acceptance

Owner must explicitly approve D1 bounds/key scope; D2 transitions, blocker model, mutable active
scope, manual-fact completion and frozen cancelled membership; D3 pre-work/history restriction,
Epic endpoint states, version rules and new task event; D4 actor-bound idempotency and command
API/read authorization; D5 allocation and attestation/evidence split. No implicit approval by
posting the original proposal or requesting this review. Relaxations need a new reviewed revision.

Required evidence before implementation: approved exact ADR hash; independent PASS on that
revision; canonical documentation registration/commit and applicable exact-source documentation
security/integrity revalidation. This candidate and review are uncommitted; old source-bound
conditional disposition cannot be expanded to cover them. Owner approval is still pending.
RM-01 implementation has its own SQL/production-code, negative, concurrency, migration and
independent security gate; design acceptance cannot be reused as implementation PASS.
