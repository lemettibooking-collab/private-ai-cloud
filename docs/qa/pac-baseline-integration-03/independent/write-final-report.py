import pathlib,hashlib,json,datetime
root=pathlib.Path.cwd();out=pathlib.Path('/private/tmp/PAC-CI-SECURITY-REGATE-03')
paths=['scripts/verification/dependency-disposition.mjs','scripts/verification/baseline-integration-integrity.mjs','.github/workflows/pac-owner-ui.yml','tests/dependency-disposition.test.mts','docs/qa/pac-baseline-integration-03/dependency-descriptor.json','docs/qa/pac-dependency-security-review-01/STORAGE-MAP.json','docs/qa/pac-dependency-security-review-01/EVIDENCE-INDEX.json','docs/qa/pac-dependency-security-review-01/REPORT.txt','docs/qa/pac-dependency-security-review-01/audit-full.json','docs/qa/pac-dependency-security-review-01/audit-production.json','package.json','package-lock.json']
hashes={p:hashlib.sha256((root/p).read_bytes()).hexdigest() for p in paths}
results={n:json.loads((out/n).read_text()) for n in ['RESULTS.json','SOURCE-FENCE-RESULTS.json','EXPORT-RESULTS.json','EXTRA-EVIDENCE-RESULTS.json','FINITE-EFFECTS-AND-EVIDENCE.json']}
report='''# PAC-BASELINE-INTEGRATION-03 Independent CI Security Re-gate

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

'''+''.join('- '+p+': `'+h+'`\n' for p,h in hashes.items())
(out/'FINAL-REVIEW.md').write_text(report)
(out/'FINAL-REVIEW.json').write_text(json.dumps({'verdict':'PASS','review':'PAC-BASELINE-INTEGRATION-03 independent CI security re-gate','expiresAt':'2026-12-13T23:59:59+03:00','independentCasesPassed':71,'authorGateTestsIndependentlyRun':32,'hashes':hashes,'limitations':['Hosted Linux actual UID/process/network/artifact behavior remains to be verified','Exact final committed manifest and published Actions head are later acceptance gates'],'evidence':list(results)},indent=2)+'\n')
print(json.dumps(hashes,indent=2))
