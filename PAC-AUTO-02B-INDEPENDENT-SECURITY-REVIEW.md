# Independent Security Review — PAC-AUTO-02B

Date: 2026-11-27. Reviewer: separate read-only agent `/root/prep_review`, explicitly delegated under this task. Reviewer made no production/test edits. Implementer copied the returned findings/evidence into this report.

**PASS for the no-dispatch scope.** Operational readiness remains CONDITIONAL; real execution remains BLOCKED.

## Independently reproduced

- Final PostgreSQL E2E/adversarial suite: **6/6 PASS**.
- New unit plus relevant accepted baseline selection: **51/51 PASS**.
- All 23 accepted profile/preparation/lifecycle production/test hashes plus 3 storage hashes unchanged.
- git diff --check: PASS.

Original evidence: `/tmp/pac-auto-02b-independent-e2e-final6.log`, `/tmp/pac-auto-02b-independent-unit-frozen.log`, `/tmp/pac-auto-02b-independent-review-snapshot.json`. Copies are retained under docs/qa/pac-auto-02b.

The E2E uses the original blocked Controller to request approval, the existing Owner decision contract for the synthetic approval, and the real preparation_only Controller to consume it and persist run/route/intent through original CAS. Context comes from exact temporary Git objects. Current authority is registered through the existing store; the accepted resolver/lifecycle/Sandbox/Git adapter/storage prepare one factual worktree. No fake executor port or direct intent/authority writer is introduced in production.

The boundary is non-executable: budgetStatus not_reserved, no financial rows, provider capability, executor operation/result or transmission/publication methods. Preparation mode blocks execution, observation/reconciliation and quality/security ports, including inherited pending state. Synthetic fixture approval does not become real PAC activation.

Review findings corrected before acceptance:

1. Unknown budget inspection now denies instead of accepting a null snapshot from recovery_required.
2. Current executor authority is rechecked in final receipt transaction.
3. Command/source identity is bound before authority/resource effects.
4. Physical record/inode/detached baseline is reverified under exclusion through receipt commit.
5. Existing replay-helper status normalization preserves payload/digest/paired-audit checks.
6. Derived Sandbox write scope is narrowed to factual admitted task paths, rather than the broader server grant.

Tests reproduce Owner/source revocation before Controller COMMIT and rollback, CAS races/replay, forged input, stale source/model, authority revocation after inspection, unknown DB outcome, physical drift, duplicates and restart/second-worker rejection.

## Exact reviewed SHA-256

```text
5382c9fce08da135a2c5939824b0b1df4c50ec93523d9f7c98b437c807884d0b  lib/composition/controller-preparation.ts
dc314fe7fb909f41e91067b92e7e1e97ae20173dfccb6342047128ba5db515ca  lib/composition/controller-preparation-grant.ts
16d07e5c5d328356e81cccd91a3cdb0e7a1245161c4fdf2202778619e34bc591  lib/composition/controller-preparation.server.ts
03ea8fd3fd7dca76778826703088b384ad51a0712959fcf290d9f1711234480e  lib/roadmap/development-controller.ts
1c3d40c3ef07ccb142f548adb7943bd28f604d120c784bd81e9f1943a04e3b79  tests/controller-preparation.test.mts
cd5ba1796971841580d77700302feb671bffa25edf5a71f3dbd2c4643202de73  tests/fixtures/controller-preparation.mts
02418ffbd74832e0342f45fbb53a68ffc2d691c80d5191878d9744897ed60e7c  tests/pg/controller-preparation-e2e.test.mts
```

No unresolved security finding identified in this exact frozen scope. Remaining gates: supported Node/build verification, actual protected profile, separate Owner transmission/spend authorization, financial reservation and real transport/identity/outcome wiring. OS containment, real provider access and end-to-end feature completion are not claimed by this review.

**Independent verdict: PASS (no dispatch). Operational verdict: CONDITIONAL; real execution BLOCKED.**
