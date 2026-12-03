# Supported-environment verification handoff

Local Node is 24.13.1 / npm 11.8.0. Required Node is exactly 24.22.2 / npm 11.8.0. The runtime-contract assertion is retained. Local sandbox Turbopack build fails creating a process/binding a port (EPERM). Next also reported loading the preexisting `.env.local`; its contents were not inspected and build-host credential isolation is UNVERIFIED. This is not a green build or a supported-version verification result. Do not weaken checks or use an alternate bundler to claim the required build passed.

Use a clean ephemeral CI worker on the existing feature branch with the complete reviewed working-tree artifact, including previously accepted untracked 02A/02B dependencies. HEAD alone does not contain these files. Use the project's existing quality workflow as reference; this document neither pushes changes nor triggers CI.

No production .env files, credentials, DATABASE_URL, OAuth state or executor/provider secrets should be installed. Disable outbound provider traffic; automated tests use deterministic injected IO. Install pinned Node/npm and dependencies from the committed lockfile. Check versions before running:

```sh
node --version  # v24.22.2
npm --version  # 11.8.0
npm ci
npm run lint
npm run typecheck
npm test
npm run build
git diff --check
```

For PostgreSQL, use an isolated PostgreSQL 16 maintenance database reachable on loopback only, owned by the ephemeral test user; set TEST_DATABASE_URL to that disposable target, never production. Existing test helpers create, migrate, seed and drop uniquely named test databases. No Docker addition, migration 0030 or production migration is needed. Focused integration command:

```sh
LIVE_PG_TESTS=1 TEST_DATABASE_URL=postgresql://127.0.0.1:55495/postgres \
  node --test --test-reporter=tap --test-concurrency=1 \
  tests/pg/controller-executor-e2e.test.mts \
  tests/pg/controller-preparation-e2e.test.mts \
  tests/pg/worker-lifecycle.test.mts
```

Then run the existing complete `npm run test:pg` with the same opt-in environment. Save sanitized version/check logs and SHA-256 of the reviewed artifact. Stop/delete the disposable cluster and test databases even on failure. No real executor, OAuth, provider or publication smoke belongs in these suites. Gate acceptance requires actual successful supported-environment evidence; this handoff does not replace it.
