# Migration 0030 design specification v2 — no SQL

Status: PROPOSED, pending Owner approval and independent re-review.
Baseline: `cfae4b60c15128fbf654362220eb993f7d0be4fa`.
Implements only the proposed [ADR v2](../../architecture/pac-rm-00-epic-roadmap-adr-v2-candidate.md),
not an authorization to implement or execute a migration. Future filename is
`0030_roadmap_epics.sql`; no such SQL file is created by this review.

## Proposed relational layout

| Object | Key and contents | Integrity requirement |
|---|---|---|
| roadmap_epics | PK(workspace_id, project_key, epic_key); unique technical UUID for audit; bounded metadata, status, blocker_reason, revision, semantic fingerprint, created/updated/completed/cancelled timestamps | Composite project FK, immutable identity, initial draft revision 1, contiguous +1 changes, terminal freeze, exact status/timestamp/blocker checks; no deletion |
| roadmap_task_epic_memberships | PK(workspace_id, project_key, task_key); nullable epic_key; membership_revision; last command; timestamps | Composite task FK and nullable composite Epic FK with non-null workspace/project; one current row per task, retain null row after unassignment, no row deletion/reparenting; first insert revision 1 only as actual assignment |
| roadmap_epic_events | PK(workspace_id, project_key, epic_key, next_revision); command, actor, previous/next snapshots/fingerprints, kind, transaction_id | First event previous_revision 0 / previous snapshot absent; then contiguous exact chain; each effective Epic mutation exactly one matching immutable event; command can affect at most two Epics |
| roadmap_epic_membership_events | PK(workspace_id, project_key, task_key, next_membership_revision); command, old/new Epic keys, exact task versions/status, old/new membership state, affected Epic revision references, transaction_id | One per membership command; first previous revision 0; exact old/new chain; no same-key moves; FK to task, both non-null Epic identities and corresponding Epic events; enrolled task journal link mandatory, manual link forbidden |
| roadmap_epic_command_evidence | PK(workspace_id, command_id); project, operation, Owner actor, intent fingerprint, affected entity/version references, canonical semantic evidence payload/hash, compact result fingerprint, audit IDs, transaction_id | FK to existing roadmap_owner_commands; unique project-qualified key for event FKs; typed evidence envelope only, NOT independent idempotency or approval authority; immutable and inseparable from all declared events and audits |

New event/evidence objects use composite `(workspace_id, project_key, …)` references throughout;
no standalone epic_key/task_key/UUID foreign key substitutes tenant ownership. Command/audit
references include workspace; audit UUID FK needs a composite workspace+id unique key if not
already provided by existing migrations. Owner UUID is a global user reference; tenant Owner
membership is verified using the established locked authorization predicate, never inferred
from the FK. No cascaded deletion of these new durable objects.

Completion payload lives in the terminal Epic event: exact pre-completion revision/fingerprint,
sorted full member/task/member-revision snapshot, Owner statement, actor and database time;
its resulting snapshot/fingerprint has status completed at next revision. Store canonical data
with explicit structural bounds and SHA-256; no truncation, arbitrary URLs/filesystem lookup,
secret credentials or inferred gate verdict. The membership set fingerprint binds every tuple
(task_key, membership_revision, task_state_version, factual status/completed_at); it is distinct
from the Epic metadata/semantic fingerprint. No execution/PR evidence table is created.

Indexes: Epic discovery `(workspace_id, project_key, status, epic_key)`; member lookup
`(workspace_id, project_key, epic_key, task_key)`; event lookup by workspace/command; unique
(workspace, command, Epic) and (workspace, command, task membership event). Bound member count
(256) under parent/project serialization rather than a cross-row CHECK illusion. Read APIs use
limit+1 and explicit truncation/denial; completion never truncates. No arbitrary total Epic
count policy is implied; list projections are paginated/bounded.

## Required immediate and deferred guards

1. Immediate identity/transition/version validation for Epic and membership rows, old snapshots
   compared with the factual prior rows. Reject direct delete, key changes, revision skips,
   same-revision updates, wrong terminal timestamps, source/destination terminal membership and
   invalid metadata. Create guards and evidence for INSERT too, not only UPDATE.
2. Lock existing per-project guard and affected Epic parents for every new membership/Epic write
   path, including trigger paths; no lock assumption based solely on a FK. All supported commands
   follow ADR D4 ordering. Multi-row direct SQL can abort rather than bypass consistency.
3. Deferred exact event/state bijection: every row insertion/update has its own same-transaction
   event with exact before/after state and next revision, and each event has that mutation and
   typed command evidence. Check each event against its own transition, not just the final row;
   either prohibit multiple same-entity revisions per command/transaction or validate the complete
   chain explicitly. Proposed MVP prohibits >1 effective revision per entity per transaction.
4. Deferred membership/task bridge: enrolled member changes require one same-status task +1
   update and exact `epic_membership_changed` roadmap_task_events at that version, same command,
   actor, tenant/project and transaction. New task-event kind also requires a corresponding
   membership event; cannot mint task-only membership journals. Manual membership changes leave
   the task row/version untouched and require their own immutable member event.
5. New Owner command result discriminator `kind=pac.epic.command.v1` plus operation is mandatory;
   an additive deferred guard limited to those rows requires the typed envelope, so a command-only
   insert cannot hide among legacy commands. Reserve new Epic audit event prefixes similarly;
   enforce their envelope correlation even if no state row was touched. Historical rows and all
   other command/audit types retain their existing formats.
   Deferred command/event/audit bijection: one typed command envelope and existing immutable
   command result, one audit per typed Epic event and one per membership event (plus existing
   task-transition audit for enrolled tasks); check exact declared counts, entity IDs, operation,
   actor, revisions and fingerprints. Reject contradictory, duplicate, orphan, command-only and
   audit-only typed Epic evidence. Audit insertion must occur in the mutation transaction;
   transaction_id must be checked against actual current transaction, never trusted caller data.
6. Immutable evidence guards reject UPDATE/DELETE of new events, envelopes and their bound audit
   rows. Guard typed audit rows even if inserted without the expected envelope. Table privileges
   must prohibit TRUNCATE/trigger disable for application roles; row DELETE triggers do not protect
   TRUNCATE. Do not claim protection against DB owner/superuser tampering. RM-01 must inspect and
   evidence actual deployed-role assumptions without changing production grants in this task.
7. Terminal guards cover all ways the completed predicate can become false: membership writes,
   task deletion/identity/status/completed_at changes and task version changes. Completed-Epic
   members cannot receive a ProjectTask UPDATE; otherwise a stored exact-version completion
   snapshot could cease to match. Cancelled membership is frozen but member task progress remains
   independent; cancellation is not task cancellation. Parent task/project/workspace deletion
   must not silently erase Epic evidence. All new FK deletion behavior is restrictive.
8. Check pre-work exclusions on every member mutation at both authorized contract and DB integrity
   boundary, including first assignment. Fail closed on anomalous orphan binding facts. New local
   protections must coexist with existing controller completion/approval guards; do not replace them.
9. Completion validates locked full member set, factual completion and blocker absence against
   the exact expected Epic revision. Concurrent member insertion/removal must serialize on parent/
   guard even if task status itself does not change. Parent UPDATE/FK key locks alone are inadequate.

## Changes to existing objects

Append-only 0030 may add the single `epic_membership_changed` allowed value to the existing
roadmap_task_events kind CHECK; retain all old values/constraints. Do not change 0019's bytes,
its task version/journal trigger meanings, old event snapshots or command results. The new
same-status task event has the existing exact RoadmapTask shape; Epic details are in linked new
evidence and public Epic projections. Any necessary audit composite unique index/typed audit
integrity triggers are additive and limited to the new events. Do not rewrite 0020 controller
snapshots, FeaturePlans, task/Milestone keys or approval rows. No ProjectTask Epic column is
needed with the separate membership table.

## Command/API contract specification

Server-internal Owner commands: createEpic, editEpicMetadata, transitionEpic,
changeTaskEpicMembership. Inputs are exact typed data. All take projectId and commandId; existing
Epics take expectedEpicRevision, membership takes sourceEpicId/null, destinationEpicId/null,
expectedMembershipRevision, expectedTaskVersion and expected revisions of both endpoints.
Create uses expected absence rather than upsert. Creation may accept an Owner-selected stable
key under the same authorization as createMilestone; identity conflicts are opaque conflict.

Success result is compact {kind: pac.epic.command.v1, operation, status: applied|replayed, projectId, affected Epic keys/revisions,
task key/member/task revision when applicable, semantic evidence payload fingerprint}. Hash the versioned payload over canonical intent, actor,
entity keys, before/after revisions and semantic outcomes, excluding result/result fingerprint,
audit IDs and timestamps. The compact result binds this payload hash; its own fingerprint and
audit links are stored separately and checked in the envelope. This dependency is acyclic.
A new-key no-op metadata/same-status command is invalid_input with no revision/audit; exact
original replay still succeeds. It is the original
command outcome, not a current-state view. Strict validate it and linked evidence before replay.
Errors: invalid_input, unauthenticated, unavailable, conflict, recovery_required. No row, SQL,
constraint name, workspace UUID, raw provider/driver text or hidden reason escapes. Public reads
return only dedicated validated Epic/member projections after current Owner authorization.
No HTTP route, Server Action or model/provider/executor call is included.

## Required implementation acceptance scenarios

| Schedule/attack | Required outcome |
|---|---|
| Same creation command / changed payload / changed actor | One Epic/event/audit; exact replay; changed intent conflict |
| Two distinct commands create same identity | One succeeds; loser rolls back with no orphan evidence |
| Two projects use same workspace command key concurrently | Single journal winner; loser fully rolled back, evidence-only reconciliation |
| Two Owners assign same task to different Epics | One effective member revision; stale task/member/Epic CAS loses |
| Reassign A→B concurrent with B→A task moves | Project serialization and sorted endpoints; no partial source/destination revisions |
| Assign→unassign→assign with stale initial request | ABA prevented by retained member revision |
| Membership vs claim/approval/controller creation/run attachment | Existing serialization determines winner; losing pre-work predicate denies; no silent invalidation |
| Membership vs task reset with approval/controller history | History exclusion denies even if task is draft/ready |
| Completion vs assignment/removal/task state update | Predicate rechecked under guard/task locks; no completed Epic with missing/incomplete member |
| Metadata edit vs completion/block/unblock | One expected-revision winner; terminal metadata/evidence frozen |
| Owner revoked/project paused while command waits | Authority/status seen before mutation or revocation/pause waits until commit |
| Manual and enrolled member changes | Manual row/version untouched; enrolled +1 exact matching task journal and audits |
| Direct SQL missing/forged/wrong-tenant event, wrong snapshot, wrong txn, duplicate event | COMMIT rejected, no durable partial state |
| Direct SQL corrupt/delete/revise completed member; delete history or bound audit | Rejected; terminal snapshot remains true |
| Missing task/controller gate evidence vs manual factual completion | Never invent QA/Security/PR acceptance; preserve existing completion guards |
| Connection loss at BEGIN/work/ROLLBACK/COMMIT and reconciliation revocation | Correct session destruction; no second mutation; unknown stays recovery_required |
| Exact old snapshots/replays and migration upgrade | 0001–0029 checksums unchanged, old tests/replays pass after fresh 0001–0030 and populated 0029→0030 |

Tests use deterministic/fake dependencies and disposable local PostgreSQL only. No test or migration
is implemented in this design review. SQL privileges, SQLSTATE behavior, direct-SQL races and trigger
order remain implementation proof obligations. Migration design is not executable SQL acceptance.
