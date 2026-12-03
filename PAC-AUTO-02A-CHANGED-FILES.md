# PAC-AUTO-02A — changed files

New production files:

- `lib/composition/trusted-runtime-profile.ts`: protected profile resolution against current DB authority and physical Git facts; default DENY, no grants.
- `lib/composition/trusted-runtime-profile.server.ts`: per-call Auth.js wrapper.

- `lib/composition/trusted-development-preparation.ts`: protected-profile pre-admission policy snapshot; no execution capability.
- `lib/composition/trusted-development-preparation.server.ts`: fresh authenticated server wrapper; no route/action.

New tests:

- `tests/trusted-runtime-profile.test.mts`: missing/malformed/revoked source and forged input deny before access.
- `tests/pg/trusted-runtime-profile.test.mts`: synthetic positive Git+approval+intent+current authority and adversarial profile/path/revocation checks.

- `tests/trusted-development-preparation.test.mts`: request authority forgery, accessors, invalid independent grants.
- `tests/pg/trusted-development-preparation.test.mts`: actual approval binding, exact pins, revocations and foreign scopes.

New deliverables:

- `OWNER-RUNTIME-PROFILE-CANDIDATE.md`: factual discovery and exact unresolved activation fields; no grants.

- `PAC-AUTO-02A-REPORT.md`
- `PAC-AUTO-02A-CHANGED-FILES.md`
- `PAC-AUTO-02A-INDEPENDENT-SECURITY-REVIEW.md`
- `PAC-AUTO-02B-HANDOFF.md`
- `docs/qa/pac-auto-02a/`: verification evidence and independent lifecycle counterexample.

Pre-existing changes preserved, **not authored in this task**:

- `docs/ROADMAP.md` (local v1.7 modification).
- `lib/sandbox/single-worker-worktree-storage.ts` (untracked reviewed baseline).
- `tests/single-worker-worktree-storage.test.mts` (untracked reviewed baseline).
- `tests/fixtures/single-worker-storage-child.mts` (untracked reviewed baseline).

No existing production code, tests, dependencies or migrations changed. All new files remain uncommitted per instruction.
