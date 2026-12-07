# PAC-BASELINE-INTEGRATION-03 — Publication gate

The candidate preserves the deployed functional baseline and the two reviewed UX overlays. Governance is a separate commit, `550723d4352f5f52f9e350e67d970fdfe439adb5`: Epic Roadmap is mandatory before the first autonomous run; migrations 0030–0033 belong to Roadmap; Security Policy Generation follows Roadmap using the next available contiguous number. No migration, application, package or lockfile change is included in this CI task.

## Independent security decision

The independently reviewed CI/helper changes have PASS for the exact hashes in `independent/FINAL-REVIEW.json`: 71 independent cases and 32 independently executed author tests. This is separate from the dependency CONDITIONAL PASS, which expires 2026-12-13 23:59:59 Europe/Moscow. Windows, untrusted generated-code execution and live autonomous development remain unauthorized. PostCSS restrictions remain unresolved and mandatory. Full audit has 10 affected package records (8 moderate, 1 high, 1 critical); production-only audit has zero. Production zero is not the publication decision.

All original security review artifacts are preserved byte-for-byte, with two historical JavaScript harnesses stored as inert evidence text and mapped in STORAGE-MAP.json. Raw refreshed full/production stdout, stderr and status are retained. The only fresh audit drift consists of the two previously reviewed TypeScript-ESLint effects fields; the comparator accepts exactly two correlated tuples, rejects mixed/unknown tuples, and keeps advisory identity/range/severity/node/count and other effects exact. No dependency or advisory waiver expansion occurred.

## CI controls

Linux-only, push-only development-branch execution uses Node 24.22.2 and npm 11.8.0. Frozen root-owned evidence, helpers and manifest bind the gate to reviewed source. Both raw audits are persisted and exposed before comparison, including collection/comparison failures. Fixed allowlisted evidence exports reject unsafe filesystem objects and upload on failure as well as success. Existing approval, financial, provider, runtime, recovery, tenant, sandbox, process-spawn and generated-code boundaries are preserved. No application or runtime authority is granted by this disposition.

All previous quality, full unit, PostgreSQL, security-boundary and standard production build checks remain required. Docker checks remain hosted requirements. No local Mac result substitutes for required Linux results on the exact published head.

## Preservation and scope

PREFLIGHT.json records independent verification of 1045 previous source hashes, 12 durable backup files and historical security evidence. Original worktrees, archives, branches and stashes remain. Historical PAC-BASELINE-INTEGRATION-02 reports are retained unchanged; their earlier blocked verdict is historical and is not rewritten. SOURCE-SCOPE-VERIFICATION.json binds unchanged application/dependency/database source to 52814a18d9d4376d23e2888295deb34ada6a69af and records the reviewed helper hashes.

The complete source inventory is CANDIDATE-MANIFEST.sha256. It covers every committed regular file except itself; its own bytes are bound to its committed Git blob. CHANGED-FILES.json records exact changed paths and modes against the deployed source and the pre-CI candidate, with file content hashes. Final commit/tree identities and hosted outcomes are recorded in an external publication receipt so that reporting does not mutate the reviewed source after publication.

## Local verification and limitations

See LOCAL-VERIFICATION.json and local/EVIDENCE-INDEX.json. The initial PostgreSQL attempt passed 975/976, failing one time-sensitive recovery retrieval assertion under concurrent unit/lint/typecheck load. Its complete test log and cleanup receipt are preserved. No application/test/timeout/assertion was altered. A bounded rerun uses the unchanged focused recovery file followed by the unchanged full PostgreSQL command on a fresh isolated cluster, without the previous parallel workload. The cause of the initial transient failure cannot be conclusively proven from the first log; it remains a disclosed timing-sensitive test risk even if reruns pass.

Before push, require clean committed inventory, unchanged reviewed hashes and dependencies, unexpired applicable disposition, all local-supported gates and verified fast-forward ancestry of the live remote branch. Stop on advisory/source/scope drift, divergence or a failed required gate. After push, failing hosted CI blocks final acceptance and further feature work. No final acceptance is claimed by this prepublication report.
