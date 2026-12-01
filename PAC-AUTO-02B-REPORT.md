# PAC-AUTO-02B — Controller Preparation & No-Dispatch E2E

Date: 2026-11-27. Branch `feature/development-agent-module`, HEAD `94306785c100dc00eb0d41a28f84fe5b6bad63c7`. **CONDITIONAL — READY FOR RE-GATE.** Independent review: PASS for the no-dispatch scope; real execution remains BLOCKED.

## Implemented

The existing Controller now supports `preparation_only`: it consumes the original factual Owner approval and persists run/route/context/invocation/intent through its original bounded transitions and CAS. Only preparation transitions are allowed. Start, observe, reconcile, QA/Security and result/gate reporting paths remain unreachable, including on inherited pending-operation state. No new Controller or production fake executor.

The authenticated internal composition obtains fresh `auth()` sessions. A protected pre-intent grant pins Owner/workspace/project, original approval and exact plan, repository/root/commit, independent paths and routing/model/budget policy. It has no approved status or caller-supplied run/intent/generation. Missing/revoked configuration denies; no default grant, route, Server Action, SDK, credential or transport is installed.

Each Controller/authority transaction rechecks current Owner, source, repository and original approved plan under the existing project guard on the same client; source is checked again before COMMIT. A revoke during intent insertion rolls back the original Controller CAS. No physical Git/provider work or second pooled connection occurs inside a SQL transaction.

Context is read through existing exact-Git-object/bounded context contracts. Before preparation, context and policy are reconstructed and matched to the immutable intent. An existing immutable command-journal admission binds request/source before authority/resource effects. Current authority is registered through the existing acknowledged store with actual Controller binding. The accepted runtime profile derives run/intent/approval/generation from these facts, with write scope narrowed to admitted task paths. The unchanged resolver, lifecycle, Sandbox, Git adapter and reviewed storage prepare one exact worktree.

Final receipt revalidates current intent, authority, policy and lifetime. Protected resource identity/inodes/detached HEAD/baseline are independently reverified under storage exclusion, held through the final short transaction. Drift on retry denies instead of trusting an idempotent journal snapshot.

## Explicit boundary

Success is `pre_transmission_locked` with exact run/plan/intent/lifetime/baseline and canonical request/budget-policy fingerprints. `budgetStatus=not_reserved`, capability null, transmission/publication unavailable, `runtimeDispatchAllowed=false`.

The existing canonical request builder, financial configuration validation and read-only executor inspection are exercised. Only known absent-reservation denial is accepted; unknown/recovery/conflict outcomes deny, and any installed budget policy must match. The root never calls reserve, bindRequest, armStart, provider-start issuance or transport. No financial row, executor operation or result is created. Lifecycle remains prepared; Controller remains before start_executor. Receipt and audit commit together, and exact replay validates digest/payload/paired audit.

The same factory retains its worker facade, while PostgreSQL remains ownership authority. A concurrent second factory or restart cannot resurrect that worker. Durable prepared state remains for explicit Owner recovery; no duplicate intent/resource or redispatch.

## Verification

The E2E uses an isolated synthetic Git/DB fixture: the original blocked Controller requests approval, the existing Owner decision contract approves it, and the real preparation-only Controller consumes it and persists execution facts. No fake executor ports or direct intent/authority inserts in this chain.

- New disposable PostgreSQL E2E/adversarial: **6/6 PASS**, independently reproduced.
- Existing Controller/executor/profile/lifecycle PostgreSQL regression: **138/138 PASS**.
- Independent new unit + accepted baseline selection: **51/51 PASS**.
- Full npm test: **3557/3558 PASS**, 1 FAIL, 0 skipped. Only failure: Node `24.13.1` vs required `24.22.2`. npm `11.8.0`; versions/assertions unchanged.
- Lint exit 0 (one existing warning in an unchanged PG test), typecheck exit 0, git diff --check PASS.
- Build FAIL: Turbopack CSS child-process port binding EPERM. Failure retained; no supported-environment build success claimed or checks weakened.

Adversarial cases cover Owner/source revocation and rollback, CAS races/replay, forged input, stale grant/model, unknown budget read, authority revocation after inspection, worktree drift, duplicate commands, second worker/restart and unreachable external/gate ports. Positive/replay checks prove one intent/resource/authority event/receipt audit, and zero budget/exposure/provider-identity/result rows. Commands/logs: `docs/qa/pac-auto-02b/verification.md`.

## Preservation and remaining work

All 23 reviewed profile/preparation/lifecycle production/test hashes and 3 storage hashes matched and remain byte-identical. Roadmap local changes, previous QA reports, frozen PAC-DEV-03A, migrations, dependencies, auth surface, main and PR #2 are preserved. No commit, push, merge, deploy or live invocation. Temporary roots/databases are disposed; test cluster is stopped/deleted after review.

The previous missing Controller preparation binding is now implemented. Only the remaining first-real-run steps appear in `PAC-AUTO-REAL-RUN-READINESS.md`; no broad security redesign is proposed.

**CONDITIONAL — READY FOR RE-GATE. Real execution remains BLOCKED.**
