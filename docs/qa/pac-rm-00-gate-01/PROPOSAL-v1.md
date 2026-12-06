# PAC-RM-00 — Epic Roadmap Detailed Design v1

**Status:** PROPOSED — pending independent architecture/security acceptance  
**Owner decision required:** approve detailed design  
**Repository:** private-ai-cloud  
**Branch:** feature/development-agent-module  
**Baseline:** cfae4b60c15128fbf654362220eb993f7d0be4fa

## 1. Architecture

Project → Epic → ProjectTask → FeaturePlan Revision → DevelopmentTask.

Project → Milestone → ProjectTask remains an independent delivery dimension.

Epic represents a durable, Owner-governed group of related project objectives. It is not an execution or approval authority.

Each ProjectTask may have zero or one Epic membership in MVP. One Epic may contain multiple ProjectTasks.

Task dependencies may cross Epic boundaries only within the same project and workspace.

## 2. Epic Identity

- Immutable composite identity: workspace_id + project_key + epic_key.
- epic_key follows existing stable task-key conventions.
- No renaming or reparenting of identifiers.
- No cross-workspace or cross-project membership.
- No automatic Epic creation from existing tasks.
- No synthetic historical membership.
- Existing ProjectTask identifiers remain unchanged.

## 3. Epic Lifecycle

Proposed statuses:

- draft — Owner is preparing the Epic.
- active — Epic is approved for planning and task organization.
- blocked — progression is suspended pending a documented blocker.
- completed — required work and acceptance are factually complete.
- cancelled — Epic was explicitly discontinued.

Allowed transitions:

| From | To |
|---|---|
| draft | active, cancelled |
| active | blocked, completed, cancelled |
| blocked | active, cancelled |
| completed | none |
| cancelled | none |

Every transition must be performed by an authorized Owner action and persist an immutable audit event.

Activation requires valid Epic metadata, including a nonempty objective and acceptance criteria. Activation itself never enrolls or executes tasks.

Completion requires:

1. At least one explicitly assigned ProjectTask.
2. Every assigned task has factual completed status.
3. No unresolved required Epic blockers.
4. An explicit Owner completion action and recorded acceptance evidence.

Cancelled, failed or recovery_required tasks never count as completed.

Cancellation of an Epic does not automatically cancel its ProjectTasks, modify approved plans or release financial holds. Any dependent work becomes ineligible for new Roadmap admission until explicitly resolved.

No implicit reopening of completed or cancelled Epics.

## 4. Epic Metadata

Mandatory fields:

- stable epic_key
- project ownership
- title
- objective
- acceptance criteria
- status
- revision
- creation/update timestamps

Optional bounded fields:

- description
- priority
- non-goals

Metadata changes are permitted only in draft, active or blocked states.

Changes to the objective or acceptance criteria after activation require explicit Owner action and a new durable revision. Existing approved FeaturePlans are never silently rewritten or reapproved.

Completed and cancelled Epics are immutable except for separately governed administrative annotations that do not alter historical meaning.

All mutable metadata must have bounded validation, canonical serialization and deterministic fingerprints. Untrusted text is data, never execution instructions.

## 5. Epic Membership

Membership is an explicit Owner-controlled operation.

Rules:

1. A manual legacy task may remain unassigned indefinitely.
2. Assignments require an active project and compatible workspace/project identity.
3. A task may belong to at most one Epic at a time.
4. Initial assignment is allowed only while task status is draft or ready.
5. Reassignment and unassignment are permitted only while the task is draft or ready and before its approved plan/execution bindings would be invalidated.
6. Reassignment involving different Epics locks both affected Epic rows in deterministic key order.
7. Membership changes are atomic, audited and idempotent.
8. Membership changes must not rewrite Milestone membership, task type, approved FeaturePlan, existing execution evidence or financial records.
9. Active or already approved/executing tasks cannot be moved implicitly.
10. No task becomes eligible for autonomous execution solely because it belongs to an active Epic.

Membership changes affecting enrolled Roadmap tasks must preserve existing ProjectTask state_version and journal invariants. A separate membership event alone must not bypass those guards.

No direct SQL path may produce a membership state that lacks the required integrity evidence at commit.

## 6. Versioning and Migration Boundary

### Migration 0030 — Epic Foundation

Owns:

- Epic identity and lifecycle persistence.
- Bounded metadata and current Epic revision.
- Explicit task membership.
- Transactional Owner commands.
- Immutable Epic lifecycle and membership audit evidence.
- Local consistency constraints and idempotency.

The exact table/trigger layout must be independently reviewed before implementation.

### Migration 0031 — Roadmap Revision Integrity

Owns:

- Roadmap-wide revision and graph integrity.
- Cross-Epic dependency and membership-consistency validation.
- Versioned structural changes spanning Epics, tasks and Milestones.
- Invalidation rules for already prepared Roadmap plans.
- Consistent revision binding for later context construction.

0030 must not invent a competing roadmap-wide revision ledger.

### Migration 0032 — Roadmap Execution Evidence

Owns:

- Factual execution/gate/attempt references for Roadmap projections.
- Verified QA and independent Security evidence relationships.
- Explicit Owner acceptance evidence.

No new executor or approval authority.

### Migration 0033 — Roadmap Context Snapshots

Owns:

- Immutable context snapshots for Orchestrator.
- Exact revision and approved-evidence bindings.
- Current-authority revalidation.
- Invalidation on relevant Roadmap changes.

Stored context never becomes an independent authority.

## 7. Transaction and Authorization Requirements

Reuse established PAC security boundaries:

- Authenticated server-side Owner identity.
- Branded tenant resolver.
- Owner authority locked before protected business and replay reads.
- Active project lock.
- Existing roadmap_project_guards.
- One database session and one transaction per mutation.
- Deterministic locking order.
- Optimistic version checks.
- Exact-intent idempotency.
- Immutable audit evidence.
- Opaque cross-tenant denial.
- Fail-closed handling of uncertain database outcomes.

Never introduce a second approval ledger.

## 8. Required Acceptance Tests

- Epic creation and identical replay.
- Different-intent idempotency-key conflict.
- Every permitted and forbidden lifecycle transition.
- Completion with incomplete, failed, cancelled or unresolved tasks.
- Exact Owner authorization and cross-tenant isolation.
- Assign/reassign/unassign task membership.
- Concurrent assignment of one task to different Epics.
- Concurrent Epic metadata change and completion.
- Concurrent membership mutation and task state transition.
- Mutation of an enrolled task without required task journal.
- Legacy manual task compatibility.
- Preservation of existing Milestone membership.
- Approved FeaturePlan binding integrity.
- Immutability of terminal Epic evidence.
- Transaction rollback and commit-uncertainty behavior.
- Migration forward-only execution and 0001–0029 compatibility.

All tests must fail closed on ambiguous state.

## 9. Non-goals

PAC-RM-00 and PAC-RM-01 do not introduce:

- Autonomous coding execution.
- New financial permission.
- Provider dispatch.
- Automatic merge or deployment.
- Silent migration of legacy tasks.
- New generic agent runtime.
- Automatic Epic completion without Owner evidence.
- Changes to existing approved FeaturePlans.
- Live VPS database migrations.

## 10. Acceptance Gate

This design becomes ACCEPTED only after:

1. Explicit Owner approval of the detailed lifecycle/membership decisions.
2. Independent architecture/security review against the exact repository baseline.
3. Resolution of any blocking findings.
4. Versioned design ADR and independent verdict committed to the canonical documentation.
5. Required source-integrity/security review of those documentation changes.
6. Successful applicable quality gates.

Until then:

PAC-RM-00 = IN REVIEW  
PAC-RM-01 = BLOCKED  
Migration 0030 = NOT IMPLEMENTED