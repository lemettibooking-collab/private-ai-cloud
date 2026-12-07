# Owner workflow and release instructions

Task PAC-UI-MVP-01; baseline `3808cbaebb2a71d7a984eff55de7628185b36ee9`.

## Supported manual-task workflow

1. Sign in through existing GitHub/Auth.js Owner boundary; select the actual project and open the original task's Development page. Review full latest immutable FeaturePlan revision/fingerprint, every allowed path, acceptance criterion and verification command.
2. Enroll **the same task** in Roadmap. The domain creates one task-specific active milestone and derives metadata from the exact reviewed immutable plan; it creates no replacement ProjectTask or synthetic Project Plan. Tasks with Project Planning provenance must use their existing backlog enrollment path.
3. Confirm readiness of that revision, hand the task to Controller and move the planning state to Owner review. Each button commits one bounded transition through existing domain contracts and re-renders from persisted data.
4. Request approval at the current waiting_owner task version. Inspect the exact bound revision/full fingerprint/paths in the task page or Approvals. Approve or reject as the current authenticated Owner.
5. On approval, explicitly hand the decision to Controller consumption. This verifies the actual decision, binding, latest plan, task version and Controller revision, and persists the approved snapshot/audit through the existing Controller store. It stops at `approved`; no generic tick, run creation or provider request is exposed here. Rejected approval cannot be consumed.
6. Open the protected one-shot Pilot page for its factual prerequisite status. Missing grant/checkout/model/policy/credential/receipt authority stays unavailable. Do not copy fixture IDs or derive a grant from draft fingerprint: the grant must bind the actual approved **execution** fingerprint and approval task version.

Same form replay is idempotent. Changed payload under its command ID conflicts; fresh/stale submissions do not silently broaden scope. NOWAIT conflict during FeaturePlan save produces safe unavailable; wait for the other transaction, refresh and explicitly review/retry. Unknown COMMIT returns reconciliation/recovery status unless immutable evidence proves the committed result. No automatic provider retry is added.

## Existing production task acceptance (not executed here)

Owner-supplied baseline: project `private-ai-cloud`, task `task-2568c9c9db8949188d22`, FeaturePlan `plan-6d35230f38afc9b68a27`, revision3, draft fingerprint `765a82a78e4214917f4840ca0774dfa1e6fca62d6b8e47e0197482b51c9b498e`, allowed write path `components/domain/development-agent-status-panel.tsx`. These are supplied facts, not a local fixture or fresh production attestation. Do not pin these IDs into application code.

After separately authorized deployment, Owner must verify the actual latest state and complete steps1–6 using these real records. Do not claim `CORE_WORKFLOW_E2E_PASS` from disposable fixtures. Production remains at the accepted release during this task; no production task/approval/schema was changed.

## Integration / deployment boundaries

- New PR targets `feature/development-agent-module`; existing PRs1/2 remain unchanged. No merge or deployment authorized.
- No new migration, dependency or lockfile change. Use existing PostgreSQL29 schema and persistent pac_config volume.
- New branch CI copies accepted Linux/Docker verification: full history, exact toolchain, restricted outbound unprivileged verification, full default test commands, protected source inventory before/after, disposable PostgreSQL16 UTF8 and Docker receipt persistence/cleanup. It uses no OpenAI credentials.
- Historical accepted manifests and workflows remain unchanged. New owner-ui manifest accounts for the complete new committed inventory; its own bytes bind to the Git blob to avoid recursive hashing.
- Any later deployment needs separate Owner authorization and the existing backup/cutover/rollback gates. Existing generic runtime stays locked. No protected grant/key provisioning or one-shot receipt modification occurs here.
- Existing dependency/PostCSS disposition and untrusted generated-code QA gate remain in force. Passing these Owner-trusted tests does not authorize running untrusted generated scripts or bypass their dependency/security gate.
- No separate financial architecture or provider retry mechanism was introduced.
