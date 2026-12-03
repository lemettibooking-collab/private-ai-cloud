# PAC-AUTO-02C-R1 — Recovery-only closure

Date: 2026-11-27. Branch: feature/development-agent-module. Overall verdict: **CONDITIONAL** pending supported-version CI/build. Real profile activation, spending, provider calls and publication remain **BLOCKED**. Generic runtimeDispatchAllowed=false.

## Implemented behavior

An independent Node process can reconstruct a previously started execution from the authenticated current Owner, original approved plan/Controller intent, immutable prepared receipt, original transmission consent and consumption with paired audits, current durable authority, original worker journal/worktree identity, financial exposure and persisted provider session AND turn. No ephemeral frame/capability is reconstructed. Unknown identity denies before credential access or GET; there is no correlation discovery fallback.

The separate explicit Owner recovery approval binds this immutable historical fingerprint, stable provider/request/model/account identity, original consumption/consent, exact run/attempt/route/repository/financial policy and current protected source. It has its own expiry, purpose get_observe_settle_cleanup, immutable idempotency record and paired audit. It neither extends original transmission consent nor grants start rights. Revocation requires the existing exact recovery consent; unknown/foreign IDs cannot be preemptively revoked. Revoked approval replay denies.

Each GET checks current authority after credential lookup. The existing financial/identity store runs through a borrowed-client guard before DB work and before COMMIT, including factual settlement, so authority revoked during the last successful GET cannot settle. Current Owner locks serialize DB role/session revocation; protected source and expiry are rechecked. The existing branded outcome validator and settlement are reused. No provider work, filesystem inspection or second connection occurs inside a transaction.

Only accepted durable terminal proof permits cleanup. A new private lifecycle facade calls only observeTerminal and cleanup; its fresh internal unused worker ID never becomes ownership. The original persisted workerId/lifetimeId remain unchanged. The existing Git adapter verifies exact physical resources. A protected deny-only callback in the lifecycle's existing locked transaction checks recovery authority before/after terminal/cleanup work. Failed cleanup keeps the project claim. If already definitively settled, the existing financial contract has released exposure exactly once; cleanup failure does not create/release another reservation. Unknown outcomes retain the entire original exposure and worker.

```mermaid
flowchart TD
  O[Fresh current Owner and protected source] --> H[Historical Controller / plan / consent / consumption / audit facts]
  H --> I[Known exact persisted session + turn / financial exposure / original worker]
  I --> A[Separate explicit expiring recovery approval]
  A --> G[Fresh authorization for each GET]
  G --> R[Existing GET-only factual reconciler]
  R --> F[Existing branded outcome and settlement; fresh DB guard]
  F --> T[Existing accepted terminal proof]
  T --> C[Existing physical cleanup; recovery deny fence]
  C --> L[Release original lifetime]
```

No POST dependency or reserve/bind/arm/claim/start entry exists in the recovery facade. The original 02C transport/Controller/financial pipeline remains unchanged.

## Minimal changes and baseline

At entry all 10 final02C reviewed file hashes and 3 storage hashes matched. Those 13 files remain unchanged. Roadmap changes are preserved. No migration, table, dependency, global registry, Controller replacement, Sandbox rewrite or provider SDK was added.

New production files: lib/composition/controller-executor-recovery.ts and controller-executor-recovery.server.ts. Two small necessary integration changes: export the existing physical-profile fact verifier, allowing historical cleanup after Controller advances beyond implementing without reapplying live-start admission; add the optional deny-only lifecycle transaction callback. The original behavior is unchanged for callers without the callback. Neither change grants authority.

New tests/fixtures: tests/controller-executor-recovery.test.mts, tests/pg/controller-executor-recovery.test.mts, tests/fixtures/controller-recovery.mts and controller-recovery-child.mts. The implementation patch and final hashes are in docs/qa/pac-auto-02c-r1/. Prior accepted uncommitted dependencies are included in the complete candidate handoff, not replaced with HEAD.

## Evidence and review

See docs/qa/pac-auto-02c-r1/VERIFICATION.md for actual counts, failures and final reruns. An external RED harness uses the unchanged accepted02C restarted factory: historical cleanup remains blocked. The new recovery path is GREEN. Independent review reproduces actual separate-process restart, original-consent expiry, ambiguous outcomes and stronger revocation after the final GET; see PAC-AUTO-02C-R1-INDEPENDENT-SECURITY-REVIEW.md.

## Deliberate denials and limits

The current Owner/session, source, original approved plan and matching durable authority must remain verifiable. Unknown session/turn, revoked or advanced durable authority, stale plan/project/profile, missing audit or financial ambiguity deny. In particular, a Controller recovery_required transition that revoked execution authority remains BLOCKED; fresh GET consent is not an administrative override. No separately approved administrative recovery mechanism exists here. This is the task's fail-closed boundary, not an automatic restart/retry.

Recovery closes restart/consent-expiry availability for the exact previously started execution with verifiable current authority, including settled results already observed by Controller. It does not accept generated code, supply quality/security results or authorize a real pilot. Pinned CI/build and a real isolated host/profile/account/Owner spend decision remain separate; no old CI run is evidence for this patch.

No actual provider/SDK/OAuth calls, production spending, real credentials supplied to this composition, production DB access, commit/push/merge/deploy or GitHub Actions dispatch occurred. Test credentials and test DB identities are synthetic. Build attempts and isolation caveats are recorded in verification/CI handoff.

Author status: **READY FOR RE-GATE for the recovery-only patch; NOT READY for supported-environment/full-runtime acceptance or real activation.** Independent scoped PASS is not Owner approval.
