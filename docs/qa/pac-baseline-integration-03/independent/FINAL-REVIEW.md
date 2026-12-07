# PAC-BASELINE-INTEGRATION-03 Independent CI Security Re-gate

Verdict: **PASS** for the exact reviewed CI/helper/test/descriptor hashes below. This is an independent implementation gate, not final hosted-CI acceptance or authorization for autonomous development. Reviewer made no repository, dependency, Git, database or VPS mutations. Original helper author was not sole reviewer.

## Scope and retained conditions

The existing PAC-DEPENDENCY-SECURITY-REVIEW-01 CONDITIONAL PASS remains bounded by Linux, the exact reviewed source/package/lock/advisory set, trusted Owner-reviewed code, and expiry 2026-12-13T23:59:59+03:00. No Windows CI, untrusted generated-code execution, autonomous development or provider operation is authorized. Production-only zero findings does not override full-audit findings. Existing PostCSS restrictions remain mandatory. No advisory, severity, dependency or financial/runtime/approval boundary was waived.

## Findings and disposition

CI-EVIDENCE-01 is closed in these reviewed bytes: both jobs always export fixed allowlisted public evidence into runner-owned staging and always upload it with missing-artifact errors. The unprivileged reader rejects symlinks, parent symlinks, nonregular files, multiple links, wrong ownership and oversized content, with O_NOFOLLOW/O_NONBLOCK, a post-read bound and per-file timeout/error handling. No private PostgreSQL server log or arbitrary source-owned path is exported. Six raw/status audit files are required once audits start; receipts retain missing/invalid evidence and export errors block the job.

Both full and production audits are collected, exposed and persisted even when the first audit is invalid or collection/persistence/exposure fails. Error and signal paths fail closed. Linux is checked from actual process.platform; descriptor scope and expiry cannot broaden the fixed constants. Root-owned frozen helper/checker/descriptor/snapshots/manifest are established before source code executes. Source ancestry, approved delta and immutable inventory are checked before and after the gate. Existing security-boundary, full unit, PostgreSQL, lint, typecheck, standard build and Docker gates remain required.

The npm effects drift is NONMATERIAL_DERIVED_AUDIT_METADATA: exactly two previously documented correlated tuples are accepted. Tuple A: utils=[eslint-plugin,typescript-eslint], type-utils=[]; tuple B: utils=[typescript-eslint], type-utils=[eslint-plugin], with canonical package names. Mixed tuples, extra/duplicate effects, other effects, advisory data, ranges, severities, nodes and counts are rejected. The original expected corpus must remain tuple A. This is finite derived-metadata validation, not advisory normalization or a waiver expansion.

All 27 indexed historical artifacts plus the original index (28 originals) match external originals byte-for-byte. Exactly two .mjs artifacts use .mjs.evidence.txt storage names, documented in STORAGE-MAP; original hashes/index bytes remain intact. Historical code is inert evidence data, with no lint or security gate exemption.

## Independent verification

71 independent attack/verification cases passed: 30 context/advisory/audit cases, 13 source-integrity/fence cases, 11 exact workflow exporter cases, 4 audit evidence/actual macOS CLI-denial cases, and 13 finite-effects/preservation cases. The author's 32 gate unit tests also passed when independently executed. Harnesses/results are adjacent to this report, outside the repository. No production service or provider was contacted.

Limitations: exporter attacks run the exact workflow reader/control flow with native temporary fixtures but replace sudo/pacverify transport with the current local user. Source-fence attacks use the actual checker and native fixture filesystem with isolated Git/subprocess stubs. The local Mac cannot prove native Linux UID/firewall/Actions behavior. Actual Linux full CLI, audit network availability, artifact upload, Node24.22.2/npm11.8.0 and complete quality/PG/Docker execution must pass on the exact final published SHA. A generated final committed inventory must verify every final file and source tree before publication; this review does not preapprove future inventory contents.

## Required publication conditions

Recheck these exact hashes after final manifest/report assembly; re-gate substantive reviewed-code changes. Preserve raw refreshed full/production audit/status/stderr and the disposition/index in QA. Verify final clean source manifest, local-supported gates and remote fast-forward ancestry. Stop on expiry, advisory/source/package/lock/scope changes, gate failures or divergence. After ordinary push, required hosted jobs on the exact published head must pass before final acceptance or further feature work. This PASS does not lift the unresolved PostCSS/generated-code restrictions.

## Exact SHA-256 bindings

- scripts/verification/dependency-disposition.mjs: `6c65520e1ef5e11f64527b7be80a4dd1dc6dc51ed29f59cc7912bf590422281c`
- scripts/verification/baseline-integration-integrity.mjs: `443baa10312ccdc4e8598561ec2b6e46145f0fdb4e786a3d176cd488f778ead2`
- .github/workflows/pac-owner-ui.yml: `3a4052e92f42c32d2037887c5f71af68c3b0b03ba1be21b10bcde7a8cedb9a7c`
- tests/dependency-disposition.test.mts: `b1b1d42b3d295ae3d7c846021d345d95557e8a617f4872bbe4a598681fc0de30`
- docs/qa/pac-baseline-integration-03/dependency-descriptor.json: `9ecef693acef0a3d8c45eed6896e736c1a0eb15cf54dc0087f567cc62dbcfde5`
- docs/qa/pac-dependency-security-review-01/STORAGE-MAP.json: `1833bfac5df6452c4d84b395aa4575271407db13ceb86fe3464c915131b0abb4`
- docs/qa/pac-dependency-security-review-01/EVIDENCE-INDEX.json: `b5b6844f53d4e56b3990b637328d1715a207cb3c6306238ae8350c47f3d6f6df`
- docs/qa/pac-dependency-security-review-01/REPORT.txt: `823b0b5e959f77fcae8b313d5e744f84e950e33f0205befca9fae4c8d1b70d76`
- docs/qa/pac-dependency-security-review-01/audit-full.json: `c586d5b2ea6b61dd2707c7681d6830763d0ed03686efce71d641fe52ad3f1d18`
- docs/qa/pac-dependency-security-review-01/audit-production.json: `efcb1f18640f59dde7b03b4a0bc277a30551d8bd9a8f01716b05531c28b44105`
- package.json: `e05a832cc0e250759988f4bb863be166c2b896023e7dfb129d29da91e40d4991`
- package-lock.json: `666bfa5bd49db20ce06714a07ee3d7ebf4cb9cadd3e38bff817785360d107988`
