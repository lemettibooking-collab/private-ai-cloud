# PAC-AUTO-02C-R1 Independent Security Review

Date: 2026-11-27. Independent delegated reviewer: `/root/r1_review`. This reviewer changed no production code, tests or migrations. Attack harnesses ran outside the repository against disposable PostgreSQL 16 and synthetic Git/provider fixtures. This report is an independent gate, not Owner approval.

## Verdict

**PASS — the reviewed recovery-only integration security gate.** The two targeted mechanisms are implemented: reconstruction after a Node process restart, and GET-only recovery after the original transmission consent expires, under a separately approved current recovery authority. Neither mechanism renews transmission/start permission. Full supported-environment verification and real profile/account/spend activation remain separate; no real invocation or autonomous feature acceptance is approved here.

## Baseline and limited integration delta

Independently recomputed the 10 final PAC-AUTO-02C patch hashes and all 3 fixed storage hashes before review; all matched. All 13 entries remain exact after R1. The existing Controller, POST transport, financial store, provider identity/result/reconciliation implementations and Roadmap change are preserved.

The two intentional accepted-file deltas were independently reconstructed in reverse and verified against their original reviewed hashes: the profile's existing physical checker is named/exported for reuse without granting live admission; the existing lifecycle accepts an optional deny-only borrowed-client callback before and after its locked work. Reversing only those small changes reproduces the exact accepted profile/lifecycle files. No worker or sandbox state machine was rewritten.

## Authorization and authority analysis

The recovery factory exposes only `inspectRecovery`, `authorizeRecovery`, `revokeRecovery`, `recover` and `runtimeDispatchAllowed=false`. Its external IO contract contains GET and a protected credential resolver, with no POST dependency. Static inspection found no calls to reserve, bindRequest, armStart, claim, commitProviderStart, createExecutorFence or any start-capability issuer. The existing store is constructed with authorizeStart=false and only historical observation/settlement methods are used.

The historical context binds the authenticated current Owner and tenant/project, original approved FeaturePlan/Controller intent, exact receipt plus its immutable journal/audit, original consent and consumption proof, existing financial exposure and exact persisted session/turn/correlation/request/target identities, original authority generation and original worker/lifetime/worktree spec. Missing or contradictory proof denies. A correlation-only unknown identity cannot cause discovery or POST replay through this root. The original consent's past expiry is historical evidence, never renewed start permission.

Fresh recovery approval is a separate immutable purpose-bound command plus paired audit. It pins the complete historical binding/current grant, Owner, bounded expiry and idempotency. Unknown or foreign revocation IDs cannot create preemptive revocation records; revoked consent cannot replay as authorized. Changed request/route/model/account/cap/repository/attempt does not become a new grant. Each GET is freshly authorized after credential lookup. A borrowed-client DB guard rechecks the complete authority on BEGIN and before COMMIT, including settlement. This reviewer specifically revoked source, Owner and recovery consent AFTER the final factual GET; all three cases denied settlement and retained the unresolved financial hold and original lifetime.

Cleanup uses a newly constructed facade only for existing historical observeTerminal/cleanup operations, without claiming or replacing the old worker. The deny-only callback rechecks recovery authority in the lifecycle's existing Owner/project locked transactions, before and after work. The existing historical terminal proof and physical worktree verification remain authoritative. A settled result is sufficient terminal financial evidence; failed cleanup retains the lifetime/claim, while the existing financial contract may already have legitimately settled its exposure. No unresolved exposure is released on an unknown provider result.

## Findings and corrective verification

Review identified an availability hazard in the first recovery draft: the live profile resolver required the current run still be implementing and exactly at its old revision. That would deny cleanup after the original Controller had already observed a settled result before a crash. The implementation now reuses the existing physical checker after authenticated historical admission, without issuing live admission authority. A real Controller-observed settled-result regression passed independently.

Early separate-process test failures were test setup defects: an encoded pathname was passed as a filesystem path, and the sanitized child environment removed the implicit PostgreSQL username from a URL that omitted it. The fixture now uses fileURLToPath and the factual disposable database current_user in its private URL. No production checks were loosened. Separate Node recovery and concurrent process tests then passed.

A heavily concurrent intermediate attack rerun had 5/7 passes: its two short-consent cases had failed to perform the intended original POST before a 3s synthetic consent expired (one explicitly observed posts=0). The fixture now asserts both factual identities exist before testing recovery and gives initial synthetic startup 10s, still waiting for real consent expiry. The final serial attack rerun passed all 7 cases. Production deadlines and authorization expiry checks were not relaxed.

## Independent evidence

- Final strong security harness: **7/7 PASS**, `/tmp/pac-r1-independent-review.mts`, log `docs/qa/pac-auto-02c-r1/independent-attacks-final.log`. Covers expired original consent with/without a fresh grant, post-final-GET source/Owner/recovery-consent revocation, revoked durable authority, unknown revocation/no writes and revoked approval replay.
- Independent production-boundary/existing regression: **142/142 PASS**, `independent-unit-final.log` (5 new recovery boundary tests plus existing transport/reconciliation/journal regression).
- Independent selected PostgreSQL regression: **7/7 PASS**, `independent-pg-selected.log`. Covers unknown identity and lost start ACK, a separate Node recovery, concurrent Node recoveries, cleanup failure/retry, lost settlement ACK and cleanup after original Controller observation.
- Final revocation-hardening re-gate: **2/2 PASS**, `independent-revocation-final.log`.
- Independent typecheck: **PASS, exit 0**, `independent-typecheck.log`. `git diff --check`: **PASS**.
- Author's combined regression was inspected: **53/53 PASS** (25 R1 + 28 accepted PostgreSQL cases). Its initial execution preceded the final stricter revocation checks/fixture startup precondition; the author separately re-runs the final R1 artifact and records that exact result. Do not substitute an older CI run for the final candidate.

Final separate-process repetition against the exact file hashes below: **2/2 PASS**, `independent-process-final.log`. It has no prior JS frame or one-use capability and its provider dependency accepts GET only.

## Remaining scope and activation limits

Unverifiable provider IDs, revoked/missing Owner/session or source, and stale/revoked/different-generation original durable authority remain DENY. A Controller recovery_required path that revokes original durable authority does not gain an implicit administrative override from a fresh GET consent. Such exceptional administrative recovery is outside this narrow task. This conservative denial is not permission for a new POST, reservation or replacement worker.

No real profile or credential/account binding, production access, spend/egress decision, publication, quality/security/feature acceptance, migration 0030 or global security framework was authorized or created. Node was 24.13.1 rather than pinned 24.22.2; complete supported-environment tests/build remain a separate verification condition. The review made no real provider/SDK/OAuth calls, used no production secrets, and performed no commit/push/merge/deploy.

## Exact reviewed file hashes

```
ab90d564c2f2146966b0a81b38f54d9e3e7064a4bd83a2fd1da77fa015bf547f  lib/composition/controller-executor-recovery.ts
36f19a8f44fde1ce97d3db94e1bfae66e2619fe962df1631201f4462a070d403  lib/composition/controller-executor-recovery.server.ts
b97d05403a209ab666d161a618b7217f38a3f5454160546bad955f39ae3a5bde  lib/composition/single-worker-lifecycle.ts
a5981877f65ff97e4f71322896e333971a7496e7aea41fcc74387001685630e8  lib/composition/trusted-runtime-profile.ts
04fbb78c12964cf8f6853055c20e7a2afdfbd8e84984ab05ce485461aa8b1034  tests/controller-executor-recovery.test.mts
ee20793a3fa3353cd61020c768575270ab9770515ed9d26977c3d1476ef4f8ed  tests/fixtures/controller-recovery.mts
c5329ca2b5f185559636bacf54b0f58306a4b0868d12a4ec122b24db5eb6f063  tests/fixtures/controller-recovery-child.mts
09656690b8876e8d46149830bd60d3d335fbc608b0141693a9ab9ee8dea570bd  tests/pg/controller-executor-recovery.test.mts
```

Final independent security verdict: **PASS for R1 recovery-only integration. Real activation remains BLOCKED; supported-version verification is not claimed.**
