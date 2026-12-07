# PAC-AUTO-PILOT-01 — Dependency Security Triage

Date: 2026-12-02. Baseline: `7a623a53c07bda2b4b15b96bce100fa3382a5d51`. **Assessment only; no upgrade, override, install, activation, vulnerability waiver or Owner approval.** All remediation choices below are UNAPPROVED.

## Fresh evidence and scope

A new audit used only exact baseline package.json/package-lock.json copies in an isolated temporary directory, an empty HOME/cache and `env -i`, Node24.22.2/npm11.8.0, public npm registry. It read dependency/advisory metadata; it never ran application or lifecycle scripts. The first sandbox request failed ENOTFOUND; the network-authorized request returned a valid report, exit1: **10 affected package records — 1 critical,1 high,8 moderate**. `npm audit --package-lock-only --omit=dev --ignore-scripts --json` returned exit0, **zero production-only findings**. Both source files still match their published Git blobs byte for byte.

These are package-record counts, not ten distinct exploitable application flaws. Metadata and exact commands/exits are retained in `docs/qa/pac-auto-pilot-01/dependency/`. The scoped audit confirms CI03's counts rather than assuming they stayed unchanged. A passing build/test suite is not a vulnerability assessment; production-only zero also does not establish that vendored code or every deployed endpoint is safe.

## Locked packages and dependency paths

| Finding | Actual locked instance | Exact parent path | Pilot exposure |
| --- | --- | --- | --- |
| Critical: cross-spawn | 7.0.6, dev | root eslint9.39.4 → cross-spawn7.0.6 | Windows batch invocation precondition; not a Linux HTTP/runtime path |
| High + moderate: postcss | root8.5.15, dev | root @tailwindcss/postcss4.3.1 → **exact** postcss8.5.15 | Build-time CSS/source-map processing; potentially sensitive filesystem read |
| Moderate: minimatch | nested10.2.5, dev | root eslint-config-next16.2.9 → typescript-eslint8.62.0 → @typescript-eslint/typescript-estree8.62.0 → minimatch10.2.5 | Lint/project-pattern processing; no demonstrated runtime grant use |
| Moderate inherited package records | @tailwindcss/postcss4.3.1; typescript-eslint8.62.0; @typescript-eslint/eslint-plugin, parser, type-utils, typescript-estree and utils, all8.62.0 | Existing dev-tool chains above | Inherited from vulnerable downstream records; not separate HTTP attacks |

The minimatch row plus seven inherited rows account for all eight moderate records. Next16.4.6 separately pins nested `next/node_modules/postcss` **8.5.23**, outside both reported PostCSS ranges. Root minimatch3.1.5 instances used by other ESLint packages are also outside these specific7+ advisory ranges; do not conflate distinct installed versions.

Direct production locks include Next16.4.6, React/react-dom19.2.4, next-auth5.0.0-beta.32, jose6.2.12, openai7.5.0 and pg8.23.0. None is named in this audit's vulnerable production records. This is a scoped inventory result, not a claim that those libraries have no possible vulnerabilities.

## Critical finding: cross-spawn, GHSA-ghv9-86vm-4v8m

The vulnerable branch invokes Windows batch commands through cmd.exe; attacker-controlled arguments may become commands after batch argument forwarding. The maintainer explicitly excludes other operating systems and fixes the7.x line in **7.1.0**. npm marks this Critical; the maintainer page labels it High. Preserve the audit's conservative Critical classification rather than silently downgrading it. [Maintainer advisory](https://github.com/moxystudio/node-cross-spawn/security/advisories/GHSA-ghv9-86vm-4v8m), [7.1.0 release](https://github.com/moxystudio/node-cross-spawn/releases/tag/v7.1.0).

Static code inspection finds cross-spawn in ESLint's configuration initialization, MCP/config-inspector and environment-info helpers. PAC has no direct cross-spawn import in lib/app/components/scripts. The fixed `npm run lint` script is `eslint`, without those optional modes. A Linux-only pilot removes this advisory's Windows prerequisite; it does not fix the dependency or authorize Windows development/QA. No Windows exploit was executed. Windows executors/build agents must remain excluded until remediation or an explicit reviewed decision.

## High finding: PostCSS, GHSA-r28c-9q8g-f849

PostCSS8.5.15 satisfies the affected `<=8.5.17` range. Crafted CSS sourceMappingURL can traverse to readable `.map` files and place their sourcesContent in generated output maps unless map loading is disabled. The stated first fix is8.5.18. [Maintainer high-severity advisory](https://github.com/postcss/postcss/security/advisories/GHSA-r28c-9q8g-f849).

The separate GHSA-fxqj-rqcc-2cmp affects `<=8.5.22`: when `from` is absent, sourceMappingURL may still reference arbitrary map files. **8.5.23** addresses that residual case. Updating only to8.5.18 is therefore insufficient for both reported advisories. [Maintainer residual advisory](https://github.com/postcss/postcss/security/advisories/GHSA-fxqj-rqcc-2cmp), [8.5.23 release](https://github.com/postcss/postcss/releases/tag/8.5.23).

PAC's postcss.config.mjs enables @tailwindcss/postcss, so this is not an unused development tool. The plugin statically imports PostCSS and includes a parse path during CSS optimization. Next's separately patched PostCSS instance does not remove the vulnerable root instance. No runtime Owner Console API was found accepting arbitrary CSS into PostCSS, so this assessment does not establish a remote HTTP exploit in the read-only status panel. It also does not claim that Next/Tailwind necessarily invokes the vulnerable root parser with exploitable options for every build. The relevant route is **potential AI-controlled build input plus readable external maps plus exposed generated maps**; application-specific exploitability was not dynamically tested.

For the proposed panel, exact TSX/test-only write grants and denying CSS, source maps, package/lock/config/build-script edits reduce the input surface. They do not make an AI-generated Next build trusted. Any later build/test processing of generated output needs a separate credential-free, unprivileged QA identity with no production filesystem, credential mount or provider/DB network, and no automatic publication of maps/artifacts. The credential-bearing executor/dispatcher must not be co-mounted into that QA environment. No generated code was executed in this triage.

## Moderate findings and runtime authority

Minimatch10.2.5 is reported for pattern amplification (fixed11.0.1) and escape-output over/undermatching (fixed11.0.8). Relevant upstream conditions are attacker-influenced patterns and, for amplification, optimizationLevel>=2. [Maintainer amplification advisory](https://github.com/isaacs/minimatch/security/advisories/GHSA-g3hv-75wg-m249), [maintainer escape advisory](https://github.com/isaacs/minimatch/security/advisories/GHSA-c859-jr93-m5j4).

The inspected TypeScript-ESLint project-service path calls minimatch with `{dot:true}`; it does not establish the amplification option or a minimatch.escape security boundary. PAC runtime/path-grant code has no direct minimatch import in lib/app/components/scripts. Thus no grant bypass or remote status-panel exploit is demonstrated. Lint/config input must still stay bounded; package/config edits are outside the pilot's proposed writes. Do not globally replace all minimatch versions across major lines or treat audit omission as an approved risk waiver.

## Separate remediation proposal — not implemented

| Priority | Narrow proposal | Necessary verification |
| --- | --- | --- |
| Critical hygiene / Windows gate | Resolve transitive cross-spawn to7.1.0 within ESLint's existing `^7.0.6` constraint | Fresh lock/audit, inspect CLI behavior; Windows regression if Windows becomes eligible; Linux full verification |
| High build gate | Review @tailwindcss/postcss4.3.2 and coherently matching Tailwind4.3.2 family, then lock its PostCSS to a verified patched8.5.23+ | Registry metadata confirms4.3.2 replaces the exact8.5.15 pin with `^8.5.15`; select exact patched lock, compare generated CSS/maps and run full checks |
| Moderate tooling | Review TypeScript-ESLint8.74.0 family and resolve nested minimatch11.0.8+ | Registry metadata confirms typescript-estree8.74.0 uses `^11.0.1`, which permits11.0.8; inspect parser/config compatibility and full lint/typecheck/tests |

The suggested8.72.3 lookup returned404 and is **not** presented as an available fix. The8.74.0 metadata was read successfully. Proposed package metadata is evidence, not an installed or validated remediation candidate. Do not run broad `npm audit fix --force`, force minimatch10→11 under an incompatible old-parent constraint, or update unrelated production SDK/framework packages during this preparation.

Any changed lockfile invalidates the current766-file candidate fingerprint and requires its own Owner-approved corrective scope, new manifest/provenance, independent dependency review and pinned Node24.22.2/npm11.8.0/PostgreSQL16 lint/typecheck/unit/focused+fullPG/build/integrity verification. Current CI03 PASS cannot be transferred to upgraded bytes.

## Readiness decision

**Dependency assessment complete; remediation and risk decisions UNAPPROVED.** No dependency version changed. For the first proposed pilot, specify Linux only and keep the provider credential boundary separate from generated-code QA. Before processing untrusted generated source, either complete the narrow PostCSS/tooling remediation with full regression evidence, or obtain a separate explicit Owner/Security decision for a concrete tested containment-only exception. This report grants no exception and does not declare activation ready. A public/staging web deployment or Windows executor must not be inferred from the successful CI checkpoint.
