# PAC-AUTO-02C-R1 — factual verification

Date: 2026-11-27. Branch feature/development-agent-module. No real provider/SDK/OAuth requests or production DB access. Provider POST/GET in fixtures are deterministic; recovery receives only GET. All Git/PG fixtures are disposable.

| Check | Actual result | Evidence |
|---|---|---|
| Entry final02C + storage baseline | All13 hashes exact; unchanged at closure | Independent review and baseline rehash |
| Existing Roadmap diff | Preserved byte-for-byte | Before/after SHA-256 comparison |
| New deterministic boundary tests | 5/5 PASS | unit.log |
| Final frozen R1 PostgreSQL suite | 25/25 PASS, zero skipped | postgresql-r1-final.log |
| Combined PostgreSQL recovery + accepted production/preparation/lifecycle regressions | 53/53 PASS, zero skipped | postgresql-combined.log |
| Final stricter consent/revocation integration re-gate | 25/25 PASS | postgresql-auth-regate.log; subsequently repeated on frozen fixture above |
| Accepted02C restart behavior | Behavioral RED: cleanup blocked vs required released, no second POST | red-accepted02c-restart.log |
| Independent deterministic regressions | 142/142 PASS | Independent review/evidence |
| Independent stronger final attacks | 7/7 PASS, including revocation after final GET | Independent review/evidence |
| Independent separate/concurrent Node recovery | 2/2 PASS; selected PG regression7/7 PASS | Independent review/evidence |
| npm run lint | Exit0; one existing unrelated unused _sequence warning | lint.log |
| npm run typecheck | PASS exit0; independently repeated | typecheck.log |
| Full npm test on final production bytes | 3570 tests:3569 PASS,1 FAIL enforcing Node pin, exit1 | npm-test-summary.log |
| npm run build in isolated no-env complete source copy | FAIL: existing Google Fonts asset retrieval blocked | build-isolated.log |
| Additional workspace npm run build | FAIL Turbopack EPERM; Next reported preexisting .env.local loading | build-workspace.log |
| git diff --check | PASS | Final command and independent review |

Local runtime is Node24.13.1/npm11.8.0; required Node24.22.2/npm11.8.0. No pinned executable was available at standard installed locations. No prior CI run is reported as evidence for R1. See PAC-AUTO-02C-R1-CI-HANDOFF.md and complete candidate manifest/archive for supported-version verification. No check was deleted, skipped or weakened to obtain green results. The no-env build used a source copy without .env files and a sanitized environment; production credentials were not supplied to recovery. The workspace build's automatic dotenv loading is not proof of a credential-free host, and contents were not inspected.

Intermediate failures were recorded, not hidden: child execution initially used URL.pathname with encoded spaces; corrected to fileURLToPath. Sanitized child environment intentionally omits host USER, so an unspecified test DB username caused SQLSTATE28000/opaque blocked; payload now uses factual disposable PostgreSQL current_user explicitly. A3s synthetic original consent could expire before the initial POST under concurrent full-suite load; the fixture now asserts both IDs were actually persisted and uses10s then waits its real expiry. Original60s authorization ceiling, provider GET deadline and all production policy remain unchanged. Isolated build's initial external node_modules symlink could not resolve Next; an actual copied dependency tree was used for the final isolated attempt, which reached the existing font fetch failure. A new unit variable name violated an existing lint rule; it was renamed and lint/typecheck/unit rerun passed.

The final25 suite covers: restarted process and concurrent Node processes; expired original consent with/without separate recovery approval; unknown IDs; lost start/settlement/recovery-admission acknowledgement; forged identity, cross-project/attempt and changed authorization; duplicate requests; revoked Owner/profile/recovery grant; provider GET failure/running outcome; final-GET revocation; escaped/nested credential denial; exact terminal/physical cleanup; transient cleanup failure/retry; physical drift; Controller already observing settled output; expired recovery-consent replacement. All scenarios assert no additional provider POST. Worker/lifetime identity and exposure count remain original.

Financial terminal settlement follows the existing contract: unknown outcomes retain10000 synthetic USDmicros, and definitive accepted settlement releases exactly once. A subsequent cleanup failure retains the worker claim, with already settled exposure remaining settled; it never fabricates a new reservation or release. No PID, expiring authorization or process-local object is treated as proof of worker termination.

The temporary PostgreSQL16 cluster was stopped and deleted after all author/reviewer tests, and helper-created databases were dropped. No commit/push/merge/deploy or Actions dispatch occurred. Current authority revocation remains DENY; no administrative override or real activation is granted.
