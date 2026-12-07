# Dependency disposition — reuse of PAC-AUTO-PILOT-01

2026-12-03. Assessment only. No install/fix/override/version update and no risk waiver.

The existing PAC-AUTO-PILOT-01 DEPENDENCY-SECURITY-TRIAGE.md and its original audit/provenance are preserved in dependency/. Their package.json/lockfile hashes match this candidate. Lockfile SHA-256 remains `666bfa5bd49db20ce06714a07ee3d7ebf4cb9cadd3e38bff817785360d107988`.

Fresh npm11.8.0 audit used separate package/lock copies, clean HOME/config/cache, `--package-lock-only --ignore-scripts`, and public registry metadata only. Full audit exit1: **10 affected dev package records,8 moderate/1 high/1 critical**. Production-only `--omit=dev` audit exit0: **0 findings**. Package names, severity, affected ranges, installed nodes and advisory URLs exactly match the prior10-record signature; they are not ten newly discovered independent production flaws. Original project dependencies were unchanged.

| Locked exposure | Production HTTP/runtime | Linux CI / generated-code QA |
|---|---|---|
| cross-spawn7.0.6, critical, ESLint dev path | No reported production record | Maintainer requires Windows cmd/batch argument forwarding; Linux CI does not meet that OS prerequisite. Windows executors remain excluded; not a severity downgrade or dependency fix. |
| root postcss8.5.15, high + moderate, @tailwindcss/postcss4.3.1 dev chain | No arbitrary-CSS Owner Console ingress demonstrated; Next embeds separately patched postcss8.5.23 | Root parser is used by the build toolchain. Untrusted generated CSS/source-map processing plus readable external maps/output exposure remains a concrete conditional QA gate. Dev-only does not mean harmless. |
| nested minimatch10.2.5 and inherited TypeScript-ESLint8.62.0 records, moderate | No direct runtime/path-grant imports found | Keep lint/config/pattern input bounded; no config/package edits in pilot grants. Pattern amplification requires its upstream conditions; no production authorization bypass demonstrated. |

Primary sources rechecked read-only: [cross-spawn advisory](https://github.com/moxystudio/node-cross-spawn/security/advisories/GHSA-ghv9-86vm-4v8m), [PostCSS high](https://github.com/postcss/postcss/security/advisories/GHSA-r28c-9q8g-f849), [PostCSS residual](https://github.com/postcss/postcss/security/advisories/GHSA-fxqj-rqcc-2cmp), [minimatch amplification](https://github.com/isaacs/minimatch/security/advisories/GHSA-g3hv-75wg-m249), [minimatch escape](https://github.com/isaacs/minimatch/security/advisories/GHSA-c859-jr93-m5j4).

## Separate narrow remediation / pilot disposition

The same triage remains applicable: this known-source Linux concurrency/CI correction can be verified without a dependency redesign, but it does not authorize untrusted generated-code QA or waive vulnerabilities. For the planned generated-code build/QA, either remediate the exact root PostCSS chain to a verified patched8.5.23+ (the prior narrow proposal reviews @tailwindcss/postcss4.3.2 and coherent Tailwind family instead of an unrelated framework/SDK upgrade), or obtain a separate explicit Owner/Security decision for a concrete tested containment-only exception. Such a QA identity must be credential-free/unprivileged, have no production filesystem/maps, credential/provider mounts or provider/DB network and must not automatically publish maps/artifacts. TSX/test-only write grants reduce input but are not an execution sandbox.

Cross-spawn7.1.0 resolution within its allowed7.x line is a separate Windows/hygiene correction; coherent TypeScript-ESLint/minimatch remediation is a separate tooling correction. No fixes are implemented here. Production-only zero is scoped npm-audit evidence, not proof every vendored/runtime endpoint is safe. These constraints remain explicit pilot gates; they do not justify weakening the PostgreSQL tests or changing financial architecture.
