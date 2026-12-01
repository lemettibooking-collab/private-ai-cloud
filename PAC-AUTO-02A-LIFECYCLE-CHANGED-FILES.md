# Lifecycle patch inventory

Modified production:

- `lib/contracts/sandbox-execution.ts`: preparation-only empty-command profile; local start explicitly denied.
- `lib/db/executor-start-store.ts`: optional opaque lifecycle evidence, current Owner/source validation, enrolled-project start predicate, atomic lifetime/start journal.
- `lib/db/ai044-subscription-approvals.ts`, `lib/db/openai-api-approvals.ts`: prevent alternate consume/start bypass on enrolled projects; historical settlement preserved.

Added production:

- `lib/db/worker-lifetime-journal.ts`: project-guard serialized bounded state, semantic/hash chain, immutable enrollment/revision anchors.
- `lib/db/worker-lifetime-start-fence.ts`: opaque same-worker evidence and existing Owner lock reuse at actual start.
- `lib/sandbox/worker-lifetime-sandbox.ts`: internal contract derivation after factual durable admission.
- `lib/composition/single-worker-lifecycle.ts`, `single-worker-lifecycle.server.ts`: admission/preparation/start-intent/terminal/cleanup composition and fresh Auth.js wrapper; no transport/route/action.

Tests:

- Added `tests/worker-lifetime-journal.test.mts`, `tests/worker-lifetime-sandbox.test.mts`, `tests/pg/worker-lifecycle.test.mts`.
- Added `tests/fixtures/worker-lifecycle.mts`, `tests/fixtures/worker-lifecycle-child.mts` for synthetic Git/DB/two-process scenarios.
- Extended only the mock SQL fixture in `tests/durable-executor-start-store.test.mts` with explicit empty legacy enrollment/journal/checkpoint responses. Existing assertions preserved.

Deliverables: lifecycle report, integration diagram, executor handoff, independent Security Review, this inventory and `docs/qa/pac-auto-02a-lifecycle/` evidence.

Pre-existing changes are preserved, not authored here: `docs/ROADMAP.md`, all previous PAC-AUTO-02A reports/evidence/profile/preparation files, and the three reviewed untracked storage patch files. No migrations, dependency/auth-surface changes, commits or external publication.
