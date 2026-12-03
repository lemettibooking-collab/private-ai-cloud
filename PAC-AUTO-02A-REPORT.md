# PAC-AUTO-02A — implementation checkpoint

Date: 2026-11-27. Corrective scope: **Trusted Runtime Profile, No Grants** (Owner steering during implementation). Independent narrow verdict: **PROFILE_RESOLVER_ACCEPTED=PASS** (facts only). **REAL_PROFILE_ACTIVATED=false**. Original full PAC-AUTO-02A runtime integration remains **BLOCKED / NOT READY**; this report does not present profile implementation as completed worker/executor integration.

## Baseline

`STORAGE_BASELINE_VERIFIED`. Branch `feature/development-agent-module`, HEAD `94306785c100dc00eb0d41a28f84fe5b6bad63c7`. Local upstream divergence was 0/0; no fetch performed. The Owner supplied the reviewed reference hashes in the corrective continuation. All three matched and remain unchanged:

```text
b07750b43bb724690fec2159f7f39813003e386515c7cee24772699491999e6c  lib/sandbox/single-worker-worktree-storage.ts
219b985efda1a294d8c11b630fc6a5caa782c0eba6c4521b16c8af43a31eb215  tests/single-worker-worktree-storage.test.mts
8f687a7febe4e69ae1faba7e621db9db20b982c89fcd6d371370cecf90abedec  tests/fixtures/single-worker-storage-child.mts
```

The existing local Roadmap v1.7 change is preserved. No edits to migrations, frozen PAC-DEV-03A, main or PR #2. No commit, push, merge, deploy, real provider calls or executor launch.

## Implemented

Added `createAuthenticatedTrustedDevelopmentPreparation`, a server-only internal pre-admission preflight. The wrapper obtains a fresh `auth()` session for each call; input cannot specify a principal or session. Its testable core reuses `createProjectOwnerAccess`, trusted tenant resolution, active identity/Owner locks, the existing Controller state integrity reader, consumed plan approval and latest immutable plan reader. It checks an independent protected configuration profile, exact repository URL/revision, task/controller versions, plan identity/revision/fingerprint and existing admission against the profile's path grant.

Only selector/pin fields are accepted. Browser-supplied repository, workspace, baseline or filesystem permissions are rejected. Authentication does not imply repository access. FeaturePlan paths are admitted against a separate grant; they do not create the grant. Unauthorized/missing/stale results share an opaque denial. No credentials or raw failures leave the preflight.

The result is an immutable read-only policy snapshot, **not** a SandboxAuthority, WorktreeContext, durable start receipt or worker claim. It deliberately denies already active tasks through existing admission. It cannot directly serve the Controller's active-run `contextSource`. No installed profile/default repository is assumed. Baseline is a syntactically pinned SHA, not yet verified against physical Git objects. No filesystem or slow Git work occurs in its transaction. No state/audit writes are added.

## Completed deny-by-default profile resolver

The corrective continuation is implemented in `lib/composition/trusted-runtime-profile.ts` and its server-only wrapper. `createAuthenticatedTrustedRuntimeProfileResolver` calls real `auth()` per request. No default profile or positive grant is installed; a missing protected deployment-side `profileSource.read()` or null/malformed/revoked answer returns DENY. Request input accepts only project/task/run selectors.

A frozen protected profile pins Owner, workspace/project, repository URL/revision and physical `WorktreeRepository` identities, exact existing Git commit, separate read/write file grants, consumed approval and exact plan revision/fingerprint, current persisted Controller intent/run and durable authority generation. Existing tenant, Owner access, Controller integrity and executor authority contracts are reused. The resolver explicitly checks current run/configuration/plan parity and intent revision. It performs two short DB validations around bounded physical inspection and protected-source reread; no Git/filesystem operation is awaited inside a DB transaction. Errors/unknown outcomes deny without raw messages. No business state, grants, budgets or provider-start receipts are written.

Physical validation reuses the existing Git driver and exact-object reader, verifies canonical directory device/inode identity and private root/common-dir modes, denies symlinks, hardlinked regular files, special files and secret-named entries using metadata only, and rejects missing/non-commit baseline objects. Initial grants are bounded exact files, not directory trees; read objects must exist, write-only targets may be absent. Repository code, hooks and generated code are never executed. Git child environment is the existing fixed sanitized environment. The result is a server-internal immutable **fact snapshot**, not an OS sandbox or access/start capability. Another writer may change facts after return, so consumers must revalidate at a future execution fence. Clean working-tree status and arbitrary secret-content detection are not claimed.

Synthetic positive/negative tests use a temporary Git repository and disposable PostgreSQL with real consumed approval, persisted Controller intent and registered current authority, but stop before any fake or real executor start. They cover absent/forged/revoked/conflicting profiles, fresh repeated resolution, concurrent read snapshots (no worker claim), exact commit and path mismatches, stale plan/intent/authority pins, source revocation between reads, identity revocation, symlink/secret-name denial and source failure. The independent reviewer reran the final suites and accepted this narrow facts-only resolver. This is **not** a real Owner approval or access to the actual application checkout.

`OWNER-RUNTIME-PROFILE-CANDIDATE.md` records independently checked local metadata and exact UNRESOLVED production fields. Real authorized PAC DB/session facts are unavailable. The current checkout was not activated. Missing real values are an activation prerequisite only, not an implementation blocker for this completed resolver.

## Exact remaining boundaries

1. No positive deployment profile is installed (activation only): project/repository identity, canonical isolated checkout/common-dir identities, approved exact SHA and independent read/write grants need an Owner-installed source. A question requesting these facts was issued; the current application checkout is not implicitly a grant.
2. `createLocalSingleWorkerWorktreeStorage({ readContext })` still lacks a production producer of durable `SandboxExecutionSnapshot` and current execution/cleanup authorities. The new read-only snapshot must not be cast into this port.
3. No project-scoped ownership fence spans worktree preparation, executor lifetime, ambiguous acknowledgement, observation and cleanup. The independently reviewed storage operation lock is insufficient. Independent reproducer: acquire/release one `withExclusive` callback, keep its simulated external worker active, acquire a second callback: both worker lifetimes overlap. See independent review and evidence harness.
4. `createDevelopmentController` supports only `blocked` and test-only `internal_fake`. In `select_route`, blocked mode returns before context preparation and intent persistence; in `start_executor` it returns before dispatch. A separate preparation-only binding must persist exact Controller intent and use existing executor authority/reserve/bindRequest APIs. Reusing `internal_fake` in production is prohibited. The existing gate is correct and does not prove additive integration impossible.

Consequently Phase 1 now includes an independently accepted factual profile resolver and pre-admission policy component; original lifecycle/Controller integration in Phases 2/3 is **not implemented**. Worktree creation has not been enabled with self-attested authority. Protected repository isolation and lifecycle recovery are not established by this patch. These implementation gaps must close in PAC-AUTO-02A continuation before a live-connection task can claim readiness.

## Verification and limits

Evidence directory: `docs/qa/pac-auto-02a/`; raw execution logs retained at `/tmp/pac-auto-02a.cYTYxK/` (not production credentials). Node `24.13.1`, npm `11.8.0`; required Node `24.22.2` was unavailable at inspected standard installation locations. Assertions/package versions unchanged.

- Final focused storage + preparation/profile unit tests: 11/11 PASS; independent reviewer separately reproduced storage 8/8 and new unit 3/3.
- New PostgreSQL test: 1/1 PASS. Real Owner approval consumption, exact pins, replay, identity/membership/project revocation, real foreign active Workspace/Owner, scope and repository-revision mismatch. Independent reviewer reran against the disposable cluster.
- Lint and typecheck: PASS on final production code (lint reports one existing unused-variable warning in an unchanged PG test).
- Initial full `npm test`: 3,539/3,552 pass, 13 fail: 12 sandbox loopback `EPERM` failures and required-Node mismatch. First escalated retry: 3,551/3,554 pass; two existing dependency-boundary assertions identified direct helper imports from the task mutation module. Imports were corrected to existing executor transaction helpers without changing tests. Final full-suite retry is recorded in verification.md; required Node mismatch remains unchanged.
- Initial `npm run build`: FAIL downloading Geist/Geist Mono from Google Fonts. Original failed evidence retained. Escalated network retry reached compilation then failed Turbopack child process port binding (`EPERM`). No supported-environment successful build has been obtained; no font/security behavior changed.
- New final resolver/pre-admission PG suites: 2/2 PASS, independently reproduced. Existing Controller/executor/integrity PG suites: 66/66 PASS. Final full-suite totals are in `docs/qa/pac-auto-02a/verification.md`.
- `git diff --check`: PASS.

No RED/GREEN bug-fix claim: this adds a new feature, not a correction to reviewed storage. Not demonstrated by this new preflight: worker exclusivity, restart, lost acknowledgement, revoked plan approval/plan replacement, physical symlink isolation or failed lifecycle cleanup. Existing store tests remain regression evidence only; simulated provider transmissions in them do not represent live authorization.

## Independent gates

See `PAC-AUTO-02A-INDEPENDENT-SECURITY-REVIEW.md`. Storage baseline and narrow pre-admission snapshot have separate narrow reviews. Narrow profile resolver PASS; complete worktree/lifecycle runtime binding and end-to-end acceptance remain FAIL; actual live dispatch remains BLOCKED. `runtimeDispatchAllowed=false` throughout. Author does not declare its own gate passed.

**PROFILE_RESOLVER_ACCEPTED (independent narrow review); REAL_PROFILE_ACTIVATED=false. Original full integration: BLOCKED / NOT READY.**
