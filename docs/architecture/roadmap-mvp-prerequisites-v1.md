# Mandatory Roadmap MVP prerequisites and migration allocation

Owner decision: 2026-12-06, PAC-BASELINE-INTEGRATION-02. Current supporting record;
canonical sequencing is docs/ROADMAP.md. This records approved requirements and
allocation only. It does not declare the detailed PAC-RM-00 design independently
accepted or authorize implementation, migration, live execution or deployment.

Before the first autonomous run, implement and independently accept PAC-RM-01–05:

1. First-class immutable Epic identity, project ownership, lifecycle, acceptance
   criteria, priority and auditable revisions.
2. Existing Milestones/ProjectTasks and approved FeaturePlans preserved; explicit
   Epic membership without fabricated backfill, task IDs or approval changes.
3. Factual task prerequisites, cross-Epic visibility within the project, cycle
   detection, readiness and explicit blocking/unknown reasons.
4. All FeaturePlan DevelopmentTasks, attempts, Quality/independent Security gates,
   exact verified PR evidence and separate Owner result decisions.
5. Durable PostgreSQL Roadmap context bound to exact project/task/Epic/plan
   revisions and approved evidence, with invalidation/revalidation before new work.
6. RU/EN Owner projections and deterministic/fake-provider E2E, concurrency,
   restart and worker-failure evidence, followed by independent acceptance.

The management hierarchy is Project → Epic → ProjectTask → FeaturePlan revision
→ DevelopmentTask. Existing task-to-Milestone relationships coexist as the delivery
dimension; no new membership overwrites a stored milestone or approved scope.
Legacy/manual tasks are preserved; unassigned work cannot start autonomously.
Release is optional. No generic agent loop, second Controller/approval ledger,
mutable agent memory authority, financial authority or auto-merge is introduced.
Task text and Knowledge sources are untrusted data.

| Number | Allocation | Future filename |
|---|---|---|
| 0030 | Roadmap Epics | 0030_roadmap_epics.sql |
| 0031 | Roadmap Revision Integrity | 0031_roadmap_revision_integrity.sql |
| 0032 | Roadmap Execution Evidence | 0032_roadmap_execution_evidence.sql |
| 0033 | Roadmap Context Snapshots | 0033_roadmap_context_snapshots.sql |

Security Policy Generation is deferred until after Roadmap and uses the next
available contiguous number: 0034 only if no intervening approved migration exists.
Its former unimplemented 0030 reservation is superseded; its independent approval
and security gates remain. Migrations 0001–0029 remain unchanged. No SQL file is
created or executed in this consolidation.

Owner-approved application source baseline is c778790777db18bf97d397ee97fca8cdd5e7cb28,
image ID sha256:1634b31c419239d7429810d96dd1c03fbd07c00e803cd38e44afb91bf77e028b.
Owner reports healthy VPS containers and all 29 image migration checksums matched;
VPS Git checkout 8e89e034 is not the application source. These are Owner-provided
verified deployment facts; consolidation makes no new VPS contacts or changes.
Development continues only on feature/development-agent-module. Old branches,
worktrees, stashes and protected reconciliation backups remain preserved.
