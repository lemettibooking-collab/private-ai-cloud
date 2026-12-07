# Independent Security Review — PAC-AUTO-02A corrective profile continuation

Date: 2026-11-27. Reviewer: separate read-only agent `/root/security_review`, delegated under the task's explicit independent-review requirement. Implementer copied this review/evidence into the deliverables; reviewer made no production/test edits.

**PROFILE_RESOLVER_ACCEPTED — PASS**, limited to deny-default resolution of verified facts. **REAL_PROFILE_ACTIVATED=false.**

## Exact reviewed SHA-256

```text
a260174adab1c422ddb32eb1b71ac70b35653717e426277d05d324f782a3f53d  lib/composition/trusted-runtime-profile.ts
9fb8eb7883f4b3c7e57fde2f725a0a0bbccce82a31206f2539c1f83e80e219e2  lib/composition/trusted-runtime-profile.server.ts
a1aa7c570a8d6f57937f88eda63a9e30f47e86225910a9468407ec133ee31214  lib/composition/trusted-development-preparation.ts
dea76a50e7979b4282987d446cfe05f708a9d3efdea21c82518f5aa87ddc4e90  lib/composition/trusted-development-preparation.server.ts
4ded6862e62f74bc950ab5a9c1d2c22da04b17aeb97901198f35a51734efaec9  tests/trusted-runtime-profile.test.mts
deab0c2759606bd4d21fbfb3112b25552c83ce5c7d106c57f79689ab0c6cc0b3  tests/pg/trusted-runtime-profile.test.mts
9b68bd454aeb51b04b8cfdd30373e3502ef0e547b17d219177e12f26140fb1c1  tests/trusted-development-preparation.test.mts
e4c02782bac67d73eca75d7c1adcb51f8f9071554797d0d5e228655aa0f59288  tests/pg/trusted-development-preparation.test.mts
```

## Findings and verification

The resolver checks current authenticated Owner, tenant, Project registration, approved plan, exact persisted Controller intent/run, configuration parity, current authority generation, protected source, repository identities, immutable Git baseline and bounded path grants. Protected source and DB facts are reread after physical inspection. Failures return sanitized denial. The server wrapper obtains `auth()` per call.

Independent final verification:

- New preparation/profile unit suites: **3/3 PASS**.
- Corresponding PostgreSQL suites: **2/2 PASS**, including synthetic positive resolution against a temporary Git repository and actual persisted approval/run/authority.
- Reviewed adversarial coverage includes stale pins, missing/malformed/revoked source, source revocation on second read, foreign scope, symlink, secret filename, identity revocation and authority revocation.
- Concurrent successful resolutions produce read-only facts and no worker claims.
- Storage suite independently reproduced: **8/8 PASS**; all three preserved baseline hashes independently matched Owner-provided reviewed references.

Independent raw evidence is retained at `/tmp/pac-auto-02a-independent-resolver-unit.log`, `/tmp/pac-auto-02a-independent-resolver-pg.log`, `/tmp/pac-auto-02a-independent-storage.log`. Copies of final resolver logs are in `docs/qa/pac-auto-02a/`.

Reviewer independently confirmed current repository root/HEAD and sanitized origin, root/`.git` mode `0755`, and existence of filenames `.env.local` and `.env.example`. Contents were not read. This candidate fails the initial private-root/secret-name requirements. No positive real profile is installed/activated; actual PAC workspace/Project registration remains unresolved.

No unresolved security defect was identified within the new **facts-only resolver** scope. Its output is a snapshot, not an execution capability or OS isolation proof; consumers must revalidate at their eventual fence. Inventory checks known names/metadata, not arbitrary secret content; the resolver does not implement a clean-working-tree guard.

## Separate lifecycle counterexample

Reviewer reproduced, using actual unchanged `createLocalSingleWorkerWorktreeStorage`: one `withExclusive` callback ends while its simulated external executor lifetime remains active; a second callback successfully acquires the same platform root. Observed `activeWorkers=2`. This is a missing lifetime fence outside the storage contract, not a defect in its operation mutex.

Harness: `/tmp/pac-auto-02a-independent-lifecycle.mjs`; run `node /tmp/pac-auto-02a-independent-lifecycle.mjs`. Exit 0 confirms the counterexample; temporary directories removed. Log copied to `docs/qa/pac-auto-02a/lifecycle-counterexample.log`.

Reproduction sequence:

1. Create separate private temporary storage/platform directories.
2. Instantiate real storage with no authority grant; context callback is unused and throws if called.
3. In callback A, start a pending simulated worker lifetime and return from the callback.
4. In callback B, increment the lifetime counter; assert it equals 2.
5. Resolve lifetime A and remove temporary fixture directories.

## Distinct gates

| Gate | Verdict |
|---|---|
| Exact three-file reviewed storage patch | PASS, preservation and tests only |
| Authenticated pre-admission policy snapshot | PASS, read-only pre-admission only |
| Corrective deny-default trusted profile resolver | **PROFILE_RESOLVER_ACCEPTED — PASS**, facts only |
| Real positive profile activation | **false / NOT ACTIVATED** |
| Full sandbox/worktree/worker/Controller integration | **FAIL / NOT READY** |
| Actual live executor authorization | BLOCKED |
| End-to-end workflow acceptance | BLOCKED / not demonstrated |

Full worker lifecycle, durable sandbox authority wiring and production Controller preparation remain unaccepted. No live provider or OAuth calls were made during review. Synthetic fixture approvals/authority are test-only.

**Separate overall PAC-AUTO-02A integration verdict: FAIL / NOT READY.**
