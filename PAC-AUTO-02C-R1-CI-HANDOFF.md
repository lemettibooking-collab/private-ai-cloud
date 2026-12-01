# PAC-AUTO-02C-R1 — exact pinned CI verification handoff

No CI was dispatched and no Git push/commit/publication is authorized. Existing GitHub workflow runs against HEAD are not evidence for these uncommitted accepted02A/02B/02C/R1 files. Transfer the complete reviewed candidate only through a separately authorized channel, verify its file manifest/SHA-256, and run against that candidate rather than HEAD alone. docs/qa/pac-auto-02c-r1 contains IMPLEMENTATION.patch, CANDIDATE.tar.gz, CANDIDATE-MANIFEST.sha256 and CANDIDATE.sha256. Verify the archive checksum, extract in a fresh directory, then run sha256sum -c docs/qa/pac-auto-02c-r1/CANDIDATE-MANIFEST.sha256 there. The archive excludes .git, node_modules, .next and credential/env files. It includes the accepted uncommitted baseline dependencies, not only R1 files.

Use an ephemeral supported Linux runner with Node exactly24.22.2, npm11.8.0, PostgreSQL16 and ordinary process/loopback support. Follow the existing .github/workflows/quality.yml toolchain pinning as reference, without modifying checks. Do not install production env files, DATABASE_URL, OAuth material or provider credentials. Automated tests use fake external IO. Allow dependency/Google font build-asset retrieval as required by the existing app, but deny real provider/executor/OAuth egress. No Docker/dependency/application font change is part of R1.

```sh
test "$(node --version)" = "v24.22.2"
test "$(npm --version)" = "11.8.0"
npm ci
npm run lint
npm run typecheck
npm test
NEXT_TELEMETRY_DISABLED=1 npm run build
git diff --check
```

If using the source archive without .git, run diff-check in a throwaway verification checkout after overlaying the exact reviewed candidate; never commit/push it. Verify the candidate manifest before and after checks. Set a fully explicit disposable TEST_DATABASE_URL (including test username, not inherited host defaults), never production. Existing helpers create/drop their own databases. Focused sequence:

```sh
LIVE_PG_TESTS=1 TEST_DATABASE_URL=postgresql://TEST_USER@127.0.0.1:55496/postgres \
  node --test --test-reporter=tap --test-concurrency=1 \
  tests/pg/controller-executor-recovery.test.mts \
  tests/pg/controller-executor-e2e.test.mts \
  tests/pg/controller-preparation-e2e.test.mts \
  tests/pg/worker-lifecycle.test.mts
```

Replace TEST_USER only with the actual disposable server identity. Then run the existing complete npm run test:pg with the same explicit opt-in environment. Run full unit and PG stages sequentially to avoid artificial contention with the accepted1s GET deadline. Keep real20ms POST timeout and actual consent-expiry tests unchanged. Save sanitized version/log/manifest artifacts, and destroy the test cluster on completion/failure.

Local Node24.13.1 is unsupported; no24.22.2 executable was found in standard installed locations. The full suite retains its exact version assertion. Isolated no-env build attempts hit restricted Google Fonts retrieval; an additional workspace build reports preexisting .env.local loading and Turbopack EPERM. Neither is a green supported build or proof of production isolation. No application check/font policy was weakened. Supported CI evidence remains required.
