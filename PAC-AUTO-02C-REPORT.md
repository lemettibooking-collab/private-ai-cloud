# PAC-AUTO-02C implementation report

Date: 2026-11-27. Branch: feature/development-agent-module. Verdict: **CONDITIONAL**. Real activation, expenditure, transmission and feature acceptance remain **BLOCKED**. Generic runtimeDispatchAllowed=false. No live AI/provider/OAuth calls, production DB queries or real credentials supplied to the new executor, migration 0030, dependency addition, commit, push, merge or deployment.

## Implemented slice

The original Development Controller drives one exact prepared approved run through its persisted executor-operation CAS. A protected server composition retains the original preparation facade's worker identity and exact immutable request/context. A separate fresh Owner operation explicitly approves transmission, egress and the maximum exposure for that exact receipt/request, with a ≤60s expiry. The existing immutable Owner command journal and paired audit store consent/consumption/revocation; there is no new ledger, Controller, global registry, migration or automatic approval. Current Owner/project/plan/source/authority and financial pins are rechecked, including at the provider IO edge after credential lookup.

The existing financial reserve/bind/start contracts, lifetime arm/fence, acknowledged one-use start capability and identity-before-transmission provide the production path. The old generic transport stays locked. The new production transport reuses the bounded SSE parser; it never calls a test transport. Factual supported completed output is validated and captured through the existing branded outcome receipt/settlement contract. Final provider cost is null unless factual evidence exists; initial session spend telemetry is not fabricated as final zero cost. Invalid/ambiguous outcomes retain the lifetime and exposure. Credential lookup failures, revocation, lost COMMIT ACK and replay never mint another POST capability.

Read-only reconciliation shares the existing bounded saved-evidence algorithm via a production-named client. Each fixed-origin GET checks current Owner/profile/consent after credential lookup. No create/start fallback exists. Plain, Unicode-escaped and nested JSON credential echoes are rejected before durable output capture. Deterministic tests replace only external POST/GET; all actual Controller, approval, Git, profile, lifecycle, financial, identity and result boundaries run unchanged.

## Exact integration diagram

```mermaid
flowchart TD
  O[Fresh authenticated Owner] --> P[Original Controller: approved plan and exact intent]
  P --> T[Trusted profile: current DB and physical facts]
  T --> W[Same worker facade: durable claim and GitWorktree preparation]
  W --> R[Immutable pre_transmission_locked receipt]
  O --> A[Separate exact request / egress / exposure approval]
  R --> A
  A --> C[Controller operation CAS]
  C --> U[Consume consent with paired audit]
  U --> B[Existing reserve and bindRequest]
  B --> L[Lifecycle armStart and same-worker fence]
  L --> S[commitProviderStart: definite COMMIT ACK only]
  S --> I[One-use correlation capability and identity boundary]
  I --> V[Revalidate Owner / profile / consent after credential lookup]
  V --> X[One OpenAI Agents POST]
  X --> E[Bounded factual SSE identity and output]
  E --> F[Validated branded receipt and durable settlement]
  X --> Q[Unknown: retain exposure and worker; no redispatch]
  Q --> G[Authorized GET-only saved-evidence reconciliation]
  G --> F
  F --> D[Controller observes durable settled result]
  D --> K[Verified terminal: cleanup then release]
```

No PostgreSQL transaction spans external IO, credential lookup or Git work. PostgreSQL remains the lifetime/financial authority; storage exclusion is not worker termination evidence.

## Baseline and changes

Before editing, independently verified all 8 profile-review, 15 lifecycle-review and 7 preparation-review hashes. STORAGE_BASELINE_VERIFIED: all three fixed storage hashes remain exact. Profile/lifecycle/storage implementations and the existing Roadmap edit are preserved. Two accepted 02B files need a minimal explicit integration delta: preparation gains an internal trusted callback retaining the same worker facade; Controller recognizes a narrowly composed durable executor port. This port label grants no authority: the closed production root still enforces all gates. Old preparation public methods still expose no dispatch.

New files: lib/composition/controller-executor.ts, controller-executor.server.ts, lib/executors/executor-credential-isolation.ts, tests/controller-executor.test.mts and tests/pg/controller-executor-e2e.test.mts. Existing executor transport/retrieval/reconciliation share parsers with the production path. No frozen PAC-DEV-03A file was edited. The accompanying implementation patch is relative to the reviewed 02B baseline, excluding preexisting Roadmap/storage/lifecycle changes.

## Verification

Final counts and evidence are recorded in docs/qa/pac-auto-02c/VERIFICATION.md. An independent reviewer reproduced and re-gated a concrete escaped-credential leak finding; see PAC-AUTO-02C-INDEPENDENT-SECURITY-REVIEW.md. A relocated RED harness restores the previous Controller start guard: the positive pipeline assertion fails with zero POST; the corrected path succeeds. No source/test in the working tree was weakened for the RED harness.

## Remaining concrete boundaries

A new factory after restart has no retained prepared frame or same-worker capability: it stays BLOCKED. It cannot observe/reconcile/cleanup through this root until a separately reviewed recovery-only reconstruction connection exists. It never reissues a start. Also, after the ≤60s consent expiry, replacement consent cannot satisfy the old run's immutable consumption binding; late GET reconciliation remains BLOCKED. Resources/exposure are retained. Missing/revoked authority likewise does not grant historical retrieval. These are availability/recovery limitations, not permission to retry or infer worker termination.

The new root intentionally supplies no quality/security result: a settled model proposal is not code/feature acceptance. No real profile, selected pilot, account credential binding or isolated production host has been approved. Required exact values and the separate real-call approval request are in PAC-AUTO-02C-ACTIVATION-HANDOFF.md. No real call should be scheduled before supported CI and recovery limitations are resolved/re-gated.

The local Next build reported loading the existing .env.local automatically; contents were not inspected and build-host credential isolation is UNVERIFIED. Supported Node/build verification is unresolved locally; PAC-AUTO-02C-CI-HANDOFF.md supplies exact reproducible checks. Author status: **NOT READY for complete 02C acceptance or real activation**. The scoped transport implementation is reviewable; independent scoped PASS is not an Owner approval.
