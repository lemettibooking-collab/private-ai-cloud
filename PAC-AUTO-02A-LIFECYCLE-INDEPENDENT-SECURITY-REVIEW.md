# Independent Security Review — PAC-AUTO-02A-LIFECYCLE

Date: 2026-11-27. Reviewer: separate read-only agent `/root/lifecycle_review`, explicitly delegated under this task's independent-review requirement. Reviewer made no production/test edits. Implementer copied the returned findings/evidence into this deliverable.

**PASS for the no-dispatch single-worker lifecycle implementation.** Real profile activation, live authorization and end-to-end execution remain BLOCKED; operational readiness remains CONDITIONAL.

## Reproduced evidence

- Previous storage-only counterexample independently reproduced: `activeWorkers=2` after storage callbacks end.
- Final frozen lifecycle PostgreSQL suite: **5/5 PASS**. New lifetime prevents second claim after storage exclusion ends; `activeWorkers` never exceeds 1.
- New Sandbox/journal units: **2/2 PASS**.
- Existing Sandbox/storage suites: **212/212 PASS**.
- Existing durable executor-start unit suite: **46/46 PASS**.
- All eight accepted profile/preparation files and all three reviewed storage files retain exact prior reviewed hashes.

The five PostgreSQL cases cover two separate Node processes, restart, pre-start absence proof, stale/revoked profile/identity, opaque-fence forgery, unknown outcome, lost start COMMIT acknowledgement, accepted settled result, physical cleanup, delayed cleanup retry and deletion of an active audit suffix.

Independent behavioral RED/GREEN:

1. Executor RED uses exact `git HEAD` store source with only runtime import paths rewritten for the outside-repository harness. Old code returns `start_committed` on the enrolled raw-store bypass; test requires `recovery_required` and fails with an actual assertion. Fixed implementation passes the final five tests.
2. Sandbox RED uses byte-identical old HEAD contract source. Empty-command preparation admission returns `deny`, failing the new positive test. Fixed implementation admits preparation and explicitly denies local start/commands; new tests pass.

Evidence copied to `docs/qa/pac-auto-02a-lifecycle/`: independent final PG/unit logs, old counterexample and independent RED logs. Original review logs remain in `/tmp/pac-lifecycle-review-*`.

## Reviewed security properties

Existing project guard serializes admission and actual provider-start decisions. Lifecycle ownership survives storage lock release/process restart. Immutable existing command records anchor enrollment and every audit revision, preventing history deletion from becoming a legacy fallback. Hash/sequence checks also replay legal phases, immutable identities and existing Sandbox snapshots before append/use.

Current Owner/profile evidence is checked at the actual durable start fence. Missing or serialized opaque evidence cannot authorize an enrolled project. Exact existing Controller/authority and financial/provider-start fencing remain authoritative. Direct subscription/API consume/start ports deny enrolled projects; historical settlement remains available. Provider start, financial state, lifecycle start and its checkpoint commit atomically.

Unknown outcomes retain ownership. Release requires accepted terminal proof and protected exact resource removal/absence under storage exclusion. Empty-command Sandbox preparation cannot execute local code. No PostgreSQL transaction spans Git/external work. The authenticated production wrapper exposes no transport, credentials, real profile or start issuer.

## Exact reviewed production SHA-256

```text
c965d37b92ccd113df1ca96734a0022f6618d633bbe1e9d5d48c35c98f11c778  lib/contracts/sandbox-execution.ts
e9039009dc1f6ecbd0d539079b88be34d780bf7d13e027c2c2441a6f2f94d8d7  lib/db/executor-start-store.ts
281cb0da20039825235194dd75b8a784863e03c877b8d8f23a46735179f0b72a  lib/db/ai044-subscription-approvals.ts
cdea2f48b75e0a0a8f56c75614ca189b7dce91c9a8093b3eb591634d18a963ef  lib/db/openai-api-approvals.ts
b5a2f81a6bd3b825d34491b575f4892375043d84d97df15067b51541a359b956  lib/db/worker-lifetime-journal.ts
f8041e5fb559945a440aa9698a8a6bf5d167f150fe7dc65d9777d5e7486a1d47  lib/db/worker-lifetime-start-fence.ts
1d4bd8a1099069b23d9610c47218881851a25452ac8b004f24e98a4f00a959fb  lib/sandbox/worker-lifetime-sandbox.ts
4a6a536e53d4d2078cd612b76d09dd5d1f34e7f501dde8637e8c3717b9527251  lib/composition/single-worker-lifecycle.ts
470878c90493cf69d31b8c99a924b8387aa800ac28dd7acbe1853fc90a278931  lib/composition/single-worker-lifecycle.server.ts
```

## Exact reviewed test SHA-256

```text
77fe76fed1534e0b08a0737447ace27d0394355354b557f278fdfe5e50bea646  tests/pg/worker-lifecycle.test.mts
3c19ecc4d7b31c9b59bf42847dcdb5ffe32d6b8b7090638856f846fa9292310b  tests/worker-lifetime-journal.test.mts
7ddab6d2726f4793df1838a8e94b9c4f6ae26fed22f3af2ca9bf0bbbaa186855  tests/worker-lifetime-sandbox.test.mts
ca4d55cf11393ba6ad9ef2bd18f86e29ec09233e638e112fbce47af084db0425  tests/fixtures/worker-lifecycle.mts
a0504ec2fc9adbf4ed3fa60a9535130d21da5d0e0affe5450957418a817c4611  tests/fixtures/worker-lifecycle-child.mts
34ed2b2ca9df7eec7d012e1ed244bdb22c433c5d3ec7029465c00a6f845be49f  tests/durable-executor-start-store.test.mts
```

The optional test-only baseline-module import preserves the default real implementation. The reviewer reran the exact final test after that change.

## Residual limits / distinct gates

Tested Node is 24.13.1 instead of required 24.22.2; unsuccessful supported-environment build remains open. Uncertain start intent blocks until definitive termination proof; no PID/TTL takeover. Bounded journal exhaustion fails closed. Physical checks/Sandbox policy are not OS/process containment. A protected synchronous profile source/trusted cooperating host remain assumptions. Real profile installation, production Controller preparation/live executor wiring, credentials, explicit Owner transmission approval and end-to-end verification are separate gates.

**No unresolved security defect identified within the frozen no-dispatch lifecycle scope. Independent verdict: PASS. Operational verdict: CONDITIONAL; real execution BLOCKED.**
