# PAC-RM-01-CORR-01 — result v1

Date: 2026-12-06 Europe/Moscow. **Final status: DESIGN PASS — exact v2 only.**
Independent reviewer: `/root/rm01_corr_design_review`, separate from candidate author.

## Result

The accepted0030 pre-work function consults current Run links;0010 FKs/unique indexes establish current ownership but not history retention. Attachment audit itself is not covered by0030's Epic-only immutability guard. Audit EXISTS alone would therefore be insufficient.

The independently reviewed correction retains existing links as immutable attachment facts, hardens original task.run_attached audit and task identities, and excludes membership when either retained source exists. No new history relation/ever-attached business marker, fabricated audit or reconstructed historical link is introduced. Two server transaction capture fields permit exact deferred new-link/new-audit pairing while preserving legacy link-only/audit-only evidence. History-sensitive writes are RC-only; current closure/status/read contracts remain intact. Historical workspace/runId ownership cannot move to another project/task after link loss.

Exact prospective allocation is **0030a_run_attachment_history_integrity.sql**, immediately between0030 and0031, pending explicit Owner approval. Current tooling does not support this name. The proposed narrowly bounded reader/harness/ledger change is part of the future corrective task, not implemented here.0031–0033 remain reserved. No migration file was created or changed by this task.

## Reviewed artifacts and hashes

| Artifact | SHA-256 |
| --- | --- |
| DESIGN-MANIFEST-v2.json | f8cd5f0748712e3e25bfdf4432687356d7175698a50e0cc72ed11a4c492940cd |
| ADR v2 candidate | 140407c20c47970fea49c175875432c1c1dcee7ab8b112aac1df93bf31a67457 |
| MIGRATION-SPEC-v2.md | a7425f34d186ae3bcc96a135be579729ef53b8ea2cf5a19b3ef31492392418a7 |
| Independent v2 review JSON | 35f3b4556a6fc87594d9e301265b5bec09dd6f81e10474c19b9c9fad0f8f1de7 |
| Independent v2 review Markdown | 7c73c5082d2de9e1d459444dd2b97081e84a57d1eeb63c2e74f84748e1e639ca |

V1 candidate/manifest and independent FAIL remain preserved. Static finding CORR-DESIGN-01 (future same Run ownership across different tasks/projects after legacy link loss) is closed in v2 at design level. No executable correction proof is claimed.

## Required Owner decisions

C1 retention, historical Run ownership and RC-only compatibility restriction; C2 exact supplemental0030a allocation/tooling exception; C3 fail-closed legacy treatment and unknowable fully erased history; C4 separate corrective implementation scope and acceptance gates. All remain **PENDING**. See OWNER-DECISIONS-v2.md for exact decisions.

## Evidence limits and preservation

Independent reviewer rehashed exact v2/v1 documents, all12 input hashes, all53 prior frozen paths and baseline tracked source. New verification here is documentation/source integrity only. Original PostgreSQL reproduction was inspected, not rerun. No correction implementation, new SQL execution, unit/PG/security regression, fresh/upgrade/concurrency/uncertain-COMMIT proof, lint/typecheck/build, source allocation or hosted gate was performed for an implementation under this task. Those remain mandatory future gates; design PASS cannot substitute for them.

Original migrations0001–0030, approved ADRs, Owner records, prior reproduction/negative findings and all frozen RM02 WIP bytes/modes remain unchanged. Documentation whitespace/integrity checks pass. No dependencies, waivers, execution authority, production, VPS, provider, branch, commit or push changes.

Baseline/HEAD remains d15e4873d39f4bcc8855c795ebc2b58e7425f99e. **PAC-RM-02 remains BLOCKED until corrective implementation and independent acceptance gates complete.** This result does not authorize implementation or publication.
