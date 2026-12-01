# PAC-AUTO-02A-LIFECYCLE — Single-Worker Execution Lifecycle

Date: 2026-11-27. Branch: `feature/development-agent-module`. HEAD: `94306785c100dc00eb0d41a28f84fe5b6bad63c7`. Local upstream divergence: 0/0; no fetch/push. **Verdict: CONDITIONAL — implementation READY FOR RE-GATE; live execution BLOCKED.** Independent review separately reports PASS for this no-dispatch lifecycle scope.

## Baseline and scope

All eight profile/preparation production/test hashes in `PAC-AUTO-02A-INDEPENDENT-SECURITY-REVIEW.md` and the three Owner-confirmed reviewed storage hashes matched before work and remain unchanged. The earlier standalone storage review is not present locally; its exact reference hashes were supplied/confirmed in the prior corrective continuation and retained in the previous report. No patch was reconstructed. Existing Roadmap v1.7 local changes, previous task reports, frozen PAC-DEV-03A, main, PR #2, dependencies and migrations are preserved. No commit, push, merge, deploy, real profile activation or AI/OAuth/provider call.

## Why existing durable state alone is insufficient

The Controller deliberately supports disjoint concurrent wave nodes: existing PostgreSQL tests explicitly require multiple factual starts before either outcome. `executor_attempt_exposures` and current authority fence Run/attempt and financial state; they do not represent project-wide resource cleanup. The storage mutex ends with its callback and cannot prove the external worker stopped. Independent reproduction again observed `activeWorkers=2` with storage alone.

No new table/migration was required. Admission uses the existing `roadmap_project_guards` row lock. Full bounded lifecycle revisions and Sandbox snapshots are written to existing `audit_events`; an enrollment record and every revision digest are atomically anchored in the existing immutable `roadmap_owner_commands`. Anchor count/digest matching detects missing entire history, prefix/suffix truncation, altered records and contradictions. Each chain is validated through the existing Sandbox contract and immutable identity/legal phase checks before append or use. The journal is project-scoped execution state, not a policy registry or new Controller.

## Implemented boundary

`createAuthenticatedSingleWorkerLifecycle` obtains `auth()` per operation and exposes only internal claim, prepare, armStart, observeTerminal and cleanup methods. There is no route/action, transport, `invoke`, default profile, credential source or production start issuer. `runtimeDispatchAllowed=false` remains unchanged.

Claim resolves the accepted protected profile, then revalidates current Owner, project, exact consumed plan, Controller intent/run and executor authority **inside the admission transaction under the project guard**. The deployment profile source must be synchronous/local at this commit fence; asynchronous or changed values fail closed. A facts-only resolver response is never directly accepted as SandboxAuthority. Only a durable admitted lifetime creates the contract snapshot/worker identity. Worker identity is generated per facade and persisted; a restarted facade can inspect/prove terminal/clean resources but cannot resume an old worker's preparation or mint its start evidence.

Preparation uses the unchanged GitWorktreeAdapter and reviewed SingleWorkerWorktreeStorage through a context bridge. Every creation context rechecks current profile and DB authority while the storage operation is excluded. Sandbox snapshots are CAS-serialized under the project guard. No transaction spans Git, physical inspection or external work.

The existing Sandbox contract now permits **preparation-only empty command profiles** and explicitly denies their `start` transition. This supports exact-file grants without inventing a command working directory or broadening read scope. It adds no local command runner, verification success, OS sandbox or execution capability. Existing nonempty execution profiles retain their verification requirements. RED on the original contract and GREEN on this change are retained.

The actual existing `commitProviderStart` now requires exact lifecycle evidence for enrolled projects. Opaque in-process evidence binds the original worker/profile and current Owner; source/identity/membership are rechecked inside the start transaction before the existing lock sequence. Missing/serialized evidence or a foreign attempt cannot use the legacy path. Provider-start, accepted financial state, lifecycle start and immutable checkpoint commit together; only the existing definitely acknowledged winner can receive its existing one-use provider capability. Production `authorizeStart` is not enabled here. Subscription/API smoke consume/start paths deny enrolled projects; historical evidence/settlement remain available. Projects never enrolled retain their existing generic semantics.

## Termination, recovery and release

Ownership has no expiry or PID takeover. A second project claim remains blocked through preparation, start intent, active/unknown execution, observation and cleanup, even after storage lock release or Node exit.

Before start intent, explicit Owner-operated observation must prove no unresolved project execution and no started current attempt; reserved/prepared exposure must first be cancelled through its existing contract. After start intent, cancellation/timeout/lease expiry cannot prove stop: only the existing historical outcome reader's exact accepted settled result suffices. Lost start COMMIT acknowledgement leaves both start and lifetime durable and cannot recreate a capability. No automatic redispatch or reconciliation loop is added.

Cleanup retains the claim. It uses distinct contract cleanup ownership, protected worktree identity and physical removal. Terminal proof is reread on cleanup and release. A crashed-before-prepare lifetime can release only after acquiring storage exclusion and proving no record, deterministic slot or registered worktree exists. For a prepared resource, release follows exact removal plus an independently reacquired exclusive absence/Git-inventory proof. Failed/busy/unknown cleanup remains blocked; the deterministic busy-lock test demonstrates safe delayed retry. An uncertain storage/Git child retains the reviewed persistent operation lock and requires separately proven recovery; there is no lock-file deletion/takeover API.

## Verification

See `docs/qa/pac-auto-02a-lifecycle/verification.md` for commands, logs and exact outcomes.

- New adversarial PostgreSQL suite: **5/5 PASS**; independent reviewer reproduced all five.
- Existing relevant PostgreSQL regression suites: **133/133 PASS**.
- New journal/Sandbox units: **2/2 PASS**; existing Sandbox/storage **212/212 PASS**, durable-start **46/46 PASS** independently.
- Full `npm test`: **3,556/3,557 PASS**; only failure is the unchanged Node pin assertion (`24.13.1` installed vs `24.22.2` required). npm is `11.8.0`; versions/assertions were not changed.
- Lint: exit 0 (one pre-existing unused-variable warning in unchanged PG test). Typecheck: exit 0. `git diff --check`: PASS.
- `npm run build`: FAIL, Turbopack child-process port binding `EPERM`; original evidence retained. No successful supported-environment build claimed and no font/security behavior changed.
- Behavioral RED/GREEN on the original executor start store demonstrates the previous raw-store bypass; final test module defaults to the real fixed implementation.

Temporary Git roots/test databases are disposed by test harnesses. The disposable PostgreSQL cluster is stopped/deleted after final verification; evidence remains outside/in the requested report directory. Synthetic approvals, start records and terminal receipts are test-only; zero model/transport calls.

## Remaining limits

Real profile installation remains absent. Production Controller preparation still needs a separately reviewed binding that creates the exact persisted intent/current authority without `internal_fake`; this task reuses their existing state rather than rewriting transitions. Real OpenAI transport, credentials, per-request live/egress approval and acknowledged start/identity/outcome wiring remain a separate connection task. See `PAC-AUTO-02A-LIFECYCLE-EXECUTOR-HANDOFF.md`.

The bounded project journal fails closed at 256 events; no automatic deletion/compaction is introduced. Physical protections assume a trusted host, protected storage/source and cooperating writers. Worktree and Sandbox policy are not OS/process containment. No real lifecycle or full end-to-end workflow has been accepted by these synthetic tests.

**CONDITIONAL — READY FOR RE-GATE for lifecycle code; real execution remains BLOCKED.**
