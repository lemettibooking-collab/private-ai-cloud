# PAC-UI-MVP-01 implementation and acceptance report

Date: 2026-12-05. Base `3808cbaebb2a71d7a984eff55de7628185b36ee9`. Branch `feature/pac-ui-mvp-01`; PR target `feature/development-agent-module`. Original dirty worktree and existing PRs1/2 are preserved. No production changes, provider invocation, protected provisioning, push to a historical branch, merge or deployment.

## Implementation

Manual ProjectTask admission now has a narrowly scoped authenticated Owner Server Action. It preserves the same task and immutable FeaturePlan history, derives exact-plan metadata, creates a task-specific milestone and calls the existing Roadmap enrollment, state-transition, approval-request, Owner-decision and Controller-consumption contracts. There are no ad hoc task/status/approval/Controller writes in the new facade, no synthetic Project Planning provenance and no new schema.

Every domain transaction, including uncertain-COMMIT reconciliation, first holds the original GitHub identity and Owner authority, active project/guard and exact task/latest plan. Task lock uses existing NOWAIT policy to avoid introducing task/project lock-order waits. Input includes exact immutable plan revision/fingerprint, task/controller versions and approval binding. The immutable UI intent record prevents changed payload reuse across the existing domain journals. Reconciliation transactions authorize and read existing durable evidence only; they never recreate an intent, guard or milestone after a rolled-back COMMIT. A legacy command collision is rejected before creating a milestone. Metadata derivation and transaction both check the selected plan; an upcoming predicted revision cannot carry older scope into enrollment.

The only new operations are enroll, ready, claim, wait, request, approve, reject and consume. Controller consumption stops at approved. No execution tick, run creation, executor/provider/financial authorization or model call is exposed. Protected Pilot, DB START fence, financial consent, transmission approval, receipt and generic `runtimeDispatchAllowed=false` contracts remain unchanged.

The Development page and actual FeaturePlan Approval detail show full draft/execution fingerprints, allowed paths and plan scope/criteria/verification. Stale and rejected requests cannot be consumed. The obsolete static ExecutorRouter-absent panel is replaced by persisted Controller state and the protected Pilot prerequisite link.

Platform Console adds authenticated PostgreSQL Usage/reservations/Executor exposure observations and scoped audit/security projections. Settings reuses existing protected connection/model-policy projections/actions. Control Plane Status shows scoped pending plans/recovery-required records and an Owner action; it has no unlock. Runtime risk approvals and FeaturePlan approvals are labelled separately. Prototype simulators are visibly DEMO, unavailable future settings/integrations PLANNED. Missing data, host receipt inspection and provider-confirmed billing remain explicitly unavailable/UNKNOWN.

## Verification

Authoritative results and raw-log SHA-256 are in `docs/qa/pac-ui-mvp-01/VERIFICATION.json`; independent review is `PAC-UI-MVP-01-INDEPENDENT-REVIEW.md`. Raw local logs are preserved separately from Git. New candidate manifest and complete changed-file inventory account for the final publication files; historical manifests are unchanged.

Supported tools: Node24.22.2, npm11.8.0, PostgreSQL16.15 UTF8, local Unix-socket-only disposable cluster. Fresh locked npm ci; no package/lockfile changes. Automated paths use deterministic fake transport only.

Focused PG includes same-task lifecycle, current/foreign/revoked Owner denial, workspace/project isolation, stale plan/fingerprint, exact replay and changed-intent conflict, concurrent enrollment and opposite decisions, rejection, no early request/generic tick, both enrollment/FeaturePlan orderings with observed SQLSTATE55P03, audit rollback, uncertain-COMMIT replay, metadata TOCTOU and legacy command collision. Platform checks include actual persisted invocation ledger, filters, empty/unknown accounting, SELECT-only reads and raw-audit redaction. Independent reviewer reverted each race guard in disposable source copies: all three behavioral mutants fail and fixed guards pass, including COMMIT failure before the statement reaches PostgreSQL.

Anonymous local production-build HTTP smoke: Usage/Security/Settings/Approvals/Task denial and DEMO surfaces return200 with truthful unavailable/demo state; legacy Security route redirects307. This is not an authenticated browser acceptance or a real-production-task lifecycle.

Preliminary runs were diagnostic, not final PASS evidence: early unit run hit sandbox loopback-listen restrictions and stale UI inventories; an early PG run was invalidated when dependencies were reinstalled while it ran. A complete Unix-socket run recorded924/973 passed and49 failed: legacy provider-composition and session contracts require a loopback TCP URL. The contract was preserved and the full release suite rerun against the same disposable PG16 on127.0.0.1. Those logs remain preserved and excluded from final acceptance. The final supported, stable-source full runs are reported separately. A lint-only PG-test identifier rename preserved assertions (independently verified) and its full focused21 cases were rerun. No assertion, concurrency condition, test command or integrity guard was weakened.

Final local results: unit3632/3632, PostgreSQL974/974, focused22/22, legacy TCP-contract recheck62/62; all exit0, no failed/skipped/cancelled tests. npm ci, lint (one existing warning), typecheck, production build and diff check passed. Zero disposable databases remain; local cluster/data/socket and HTTP listener were removed.

## Acceptance and remaining limits

`CORE_WORKFLOW_E2E_PASS`: **NOT CLAIMED**. The production task named by Owner was neither enrolled nor approved by Codex. Its real Owner lifecycle can run only after separate authorization to deploy this reviewed PR, then actual Owner review of current revision/fingerprint and supported actions.

`OWNER_UI_MVP_PASS`: **NOT CLAIMED** until authenticated Owner browser acceptance and factual real-task lifecycle are complete. Local domain integration, denied-page HTTP smoke and scoped independent review do not substitute for that evidence.

Final product acceptance verdict: **BLOCKED** pending that Owner-operated acceptance and hosted branch CI. The implementation is prepared as a separate reviewable PR; no deployment/merge is authorized here.

Bounded views display truncation; usage rows are not global invoice totals. Provider-confirmed billing, VPS logs and PAC CyberSec remain PLANNED. Security counts are state observations, not a security certification. Approval details outside the bounded newest100 projection remain unavailable; the actual task Development page remains the supported exact-task decision path. The manual admission metadata limits are enforced without truncating scope. Existing dependency/PostCSS and untrusted generated-code QA gate remain in force.
