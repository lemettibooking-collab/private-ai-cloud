# PAC — PostgreSQL CI correction

2026-12-03. Local corrective candidate based on dd67e067e87f6fd0da06fbd05a861fc21778b568.

Intentional NOWAIT conflict was observed as SQLSTATE **55P03** in a deterministic real PostgreSQL reproduction. The old unconditional expected-ok assertion fails RED. The historical Linux log itself did not expose SQLSTATE. Production locking and all production bytes are unchanged.

The corrected test proves both real lock orderings, strict55P03-only rejection, zero partial enrollment/journal/approval, successful explicit retry after save commit, exact committed graph/counts, and duplicate-free idempotent replays. Independent negative controls reject40P01 andXX000. See ROOT-CAUSE.md and INDEPENDENT-REVIEW.md.

Final verification: focused2/2; related38/38; full PostgreSQL931/931; unit3598/3598. All0failed/0skipped/0cancelled. Node24.22.2/npm11.8.0/PostgreSQL16.15 UTF8. Lint, typecheck, production build exit0. Lint has1existing warning. Raw results and metadata are retained. The final fullPG command explicitly includes all69files with file concurrency1 after an ENOSPC attempt; domain concurrency remains exercised. Superseded failures are retained under attempts/.

Source/CI/manifests/nonraw evidence have no diff --check diagnostics. Verbatim raw logs retain terminal whitespace/blank-EOF formatting; exact diagnostics are recorded in DIFF-CHECK.json. No integrity guard or test exemption was added.

Only the test changes within the776input paths. All369production/script files, migrations, package/lock, G2/G3 and durable Owner consent controls retain accepted bytes. New corrected manifest and active publication manifest cover the exact tree; original supported manifest and original publication bytes are retained as historical evidence. See MANIFEST-RELATIONSHIP.md and CHANGED-FILES.txt. Hashes of changed files are in the active manifests, including this evidence.

Dependency audit reproduces the same10dev findings; production-only0. No dependency change/waiver. Untrusted generated-code PostCSS QA exposure remains a separately scoped pilot gate (DEPENDENCY-DISPOSITION.md).

Status: READY FOR RE-GATE / READY for one separately authorized corrective push after exact committed integrity guards. The final commit SHA and actual postcommit guard receipt are recorded outside the committed tree to avoid a self-reference. Hosted Linux CI still requires a separately authorized push; local PASS does not replace it. No push, CI rerun, deployment, merge, production DB access, OpenAI/provider request or runtime activation. runtimeDispatchAllowed=false.
