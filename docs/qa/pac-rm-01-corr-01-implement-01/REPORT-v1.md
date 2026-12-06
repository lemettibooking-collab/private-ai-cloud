# PAC-RM-01-CORR-01-IMPLEMENT-01 — frozen corrective implementation handoff v1

Date: 2026-12-07 Europe/Moscow. Branch `feature/development-agent-module`.
Unchanged baseline/HEAD: `d15e4873d39f4bcc8855c795ebc2b58e7425f99e`.
**Publication readiness: BLOCKED / NOT READY. No commits or push. RM02 remains BLOCKED/FROZEN.**

## Approval and implemented WIP

Exact approved v2 ADR/spec/compatibility/C1–C4 hashes matched independent design PASS before production changes. Owner approval was registered with exact instruction hash and bindings, canonical Roadmap/index references, and independent registration/source-integrity PASS. Original reviewed documents, FAIL/PASS history and source receipts were not relabelled or overwritten.

The 13-path corrective code candidate contains migration `0030a_run_attachment_history_integrity.sql`, a finite migration-name validator/shared PG inventory extension, the existing attachRun writer lock-order/capability changes, two new PG suites and applicable existing fixture/inventory assertions. Migrations0001–0030, reserved0031–0033, dependencies, historic helpers/manifests/dispositions and frozen RM02 source remain unchanged.

0030a retains link facts and attachment audit immutably, protects history-bearing task identities and TRUNCATE/CASCADE paths, enforces server-stamped same-transaction future link/audit correspondence, checks historical scoped Run ownership, preserves legacy link-only/audit-only history without reconstruction, and extends epic_prework while retaining its eight original exclusions. Specified mutations deny outside READ COMMITTED; historical status/closure paths retain existing contracts. The writer now locks authority→project→guard→task→Run and fails closed if correction capability is missing. No new Controller, approval, runtime, financial or provider authority.

The reader recognizes only the exact supplemental0030a filename, preserves contiguous numeric allocation and exact receipt/checksum prefix, rejects unknown suffixes/gaps and upgrades only the recognized ledger name CHECK under the existing exclusive lock. Old receipt values remain unmodified. Existing negative SQLSTATE assertions were retained; read fixtures now create genuine audited pairs before project archival. Tests were not weakened, skipped or removed.

## Exact-source verification boundary

All tests reported here ran on an isolated export of accepted baseline plus exact corrective overlays. Frozen0031, its new RM02 backend/test sources and other uncommitted RM02 additions were excluded, not edited or applied. `CANDIDATE-CODE-MANIFEST-v2.json` SHA-256 is `b03759162732de99e5e1a3118d54f7c6692aa456f71d60f30f635d382e94b355`.

The code-only projection contains1384 files; prospective Git tree computed from exact blobs/modes is `672345e3a43a77595ced76373f46be5553e484ce`. This is a validation projection, not a committed or publication-accepted tree. Root code bytes match every overlay;1369 other tracked baseline root paths match original blobs/modes. Prior70 paths remain exact except the two explicitly authorized additive canonical registration files. Registration's four exact file hashes still match. See SOURCE-INTEGRITY-v1.json.

## Executed author verification

| Check | Result and limit |
| --- | --- |
| Baseline0001–0030 RED reexecution | All3 DELETE/UPDATE/TRUNCATE history bypasses confirmed; restricted non-superuser DML role; original prior independent reproduction preserved. This rerun is author execution. |
| Final v2 scoped PG16 | **75/75 PASS**, including new history/audit/identity/transaction/RC/upgrade tests and original attachment, Epic concurrency, reader and migration suites. Fresh0001–0030→0030a and populated0030→0030a cases passed. Not full regression or independent execution. |
| Full PG16, intermediate v1 | **ENVIRONMENT FAILURE / NOT COMPLETED**. Disk ENOSPC affected Git fixtures and PostgreSQL; server became unavailable. No full PASS and no final-v2 full regression claimed. Raw failed log preserved externally with exact hash. |
| Full standard npm test, final code-only candidate | **3840 PASS /1 FAIL of3841**. Historical Epic allocation correctly rejects altered source bytes; new exact-source allocation is not prepared. Full suite is FAIL. |
| Security boundaries | **57/57 PASS** using existing deterministic fixtures. |
| Typecheck | **PASS**, final candidate. |
| Lint | **PASS**, one existing unused-variable warning in feature-plan-revisions fixture. |
| Standard npm run build | **ENVIRONMENT_LIMITATION**, isolated dependency symlink lies outside Next workspace root. No bundler substitution or build PASS. Linux hosted standard build remains authoritative and unexecuted. |
| Fresh npm audit signature comparison | **MATCH**, unchanged10 dev package records/0 production findings. This pure comparison is not Linux/source dependency-gate acceptance. |
| Documentation/source bytes | Hashes and whitespace checked; no security/source-allocation PASS inferred. |

Initial failed fixture/typecheck runs and sandbox loopback limitations are preserved. A direct-node full-unit invocation also lacked required npm user-agent metadata; it was not counted as standard npm test and was superseded by the explicit npm invocation above. Source integrity must not be inferred from prior accepted source results.

The first draft exposed a callable mutating scope helper contrary to the approved restriction. Independent static inspection identified that mismatch; the author inlined mutation into trigger functions in v2. Final scoped tests passed after the change, but independent final revalidation remains absent.

## Independent gates and publication boundary

Independent executable reviewer startup/inspection began, but the reviewer agent turn errored with the tool's possible-cybersecurity-risk classification before a final independent executable report. Verdict: **NOT COMPLETED**. Author75-test GREEN is not independently executed proof. No alternate reviewer run or manufactured PASS is substituted.

Source reviewer identified a separate publication boundary: actual root canonical files include frozen RM02 registration. They cannot be published as correction-only source. Root WIP and original registration receipts are preserved. Correction-only canonical projections were reconstructed from d15 plus only corrective approval; their exact bytes and immutable PUBLICATION-PROJECTION-v1 receipt received independent projected-registration PASS. Durable projected texts are in publication/. This PASS covers those projected documents only; actual root canonical bytes still differ and are not publishable correction-only bytes.

A complete new exact-source CI allocation/security gate has **NOT BEEN PREPARED OR ACCEPTED**. Existing immutable helpers/descriptors remain active and appropriately reject new source. Independent source advice records the required finite baseline historical fixtures, new current-byte guards, Linux trusted bootstrap and signature/expiry protections. No allowlist or waiver was expanded to bypass the failure.

The unchanged dependency disposition expires2026-12-13 23:59:59 Europe/Moscow; it was still valid at the recorded2026-12-07 audit comparison. Actual future allocation/publication must re-check time/signatures and cannot silently renew it. Historical six whitespace observations and PostCSS/generated-code restrictions remain untouched.

## Cleanup and next required work

Both task-owned clusters were stopped/deleted after environment failure; the later fresh final test cluster had zero fixture databases before verified stop/removal. Cleanup receipts distinguish the earlier unqueried counts from the later confirmed zero. No production/VPS access or live provider/AI execution occurred; tests used deterministic fake runtime/provider data.

Resume requires an independently executable final-candidate PostgreSQL/security gate, complete final full regression with adequate disk space, the exact correction-only publication projection and new independently tested source/CI allocation, passing full unit/source gates, then separately authorized Linux hosted verification. Current unaccepted root WIP must not be committed or pushed. Approval of design is not implementation acceptance; RM02 stays blocked.
