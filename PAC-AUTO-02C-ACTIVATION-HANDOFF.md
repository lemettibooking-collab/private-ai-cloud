# PAC-AUTO-02C — activation and first-PR handoff

This is a request checklist, not an approval. REAL_PROFILE_ACTIVATED=false; real transmission/spend/publication are BLOCKED. Generic runtimeDispatchAllowed=false remains unchanged. Synthetic test accounts and temporary roots are not real grants.

Before proposing even one real call, complete supported-version CI and resolve the recovery limitations in PAC-AUTO-02C-REPORT.md. Then obtain a separate, exact Owner decision containing all of:

| Pin / decision | Required value |
|---|---|
| Fresh authenticated GitHub PAC Owner identity and active DB role | UNRESOLVED |
| PAC domain workspace, resolved workspace UUID, registered project and repository identity/revision | UNRESOLVED |
| Exact ProjectTask / development task / run / attempt and intent fingerprint | UNRESOLVED |
| Approved FeaturePlan ID, immutable revision/fingerprint and approvalRequestId | UNRESOLVED |
| Active durable authority generation | UNRESOLVED |
| Private protected checkout/common-directory paths, inode/device identities, exact immutable baseline SHA | UNRESOLVED |
| Exact read-context files and task-admitted write files, sanitized context/request fingerprints | UNRESOLVED |
| Exact ExecutorRouter route/executor version and OpenAI model/account | UNRESOLVED |
| Maximum USD-micro exposure, workspace policy and provider defense limits/overrun treatment | UNRESOLVED |
| Exact credential provider and evidence it binds the selected account | UNRESOLVED |
| Explicit transmission=true, egress=true for the reviewed canonical request | NOT GRANTED |
| Exact command ID, receipt fingerprint, request fingerprint and bounded expiry | UNRESOLVED |
| Read-only reconciliation authorization and human recovery responsibility | UNRESOLVED |
| Separate approval for the one bounded integration smoke, its sanitized evidence and stop condition | NOT GRANTED |

The server constructor takes protected deployment configuration and a credential callback. There is no HTTP route, Server Action, browser grant, default account or enable switch. Its existence is not evidence that a real deployment has been isolated or an actual credential belongs to the configured account. Do not infer either from a synthetic test.

Required trusted host evidence: use an isolated service identity and protected Git roots outside this working checkout and production secrets; private deployment configuration; no public mutable grant source; no untrusted module/writer/process in the trusted host; no provider credential in checkout, browser, FeaturePlan, DB/audit, logs or inherited generated-code environment. Use narrowly scoped account credentials outside Git and a credential resolver limited to that exact account. Authorize egress only to the reviewed provider endpoints. PAC emits a proposal-only request with environment=none, no vaults, no executable tools and subagents disabled. No generated code runs in this task. Storage/path validation does not establish OS or process containment.

No real provider credential was supplied to the new composition or transmitted. No credential or env-file contents were manually inspected. The required local Next build automatically reported loading the existing `.env.local`; its contents were not inspected, so that build is NOT evidence of a secret-free trusted environment. Supported CI must omit host env files. Tests use a constant synthetic credential and disposable PostgreSQL/Git roots. Fake POST/GET are injected only at the external IO dependency; Controller, profile, lifecycle, financial stores, identity parser and outcome validation are production code. Decoded credential-echo attacks are rejected before durable output capture.

A complete first PAC-generated PR still requires: supported CI and recovery re-gate; provision/independently verify the real profile and trusted host; the separate exact Owner approval above; perform one bounded live smoke in its own explicitly authorized task; reconcile factual outcome/financial evidence; independently verify the proposed patch in an isolated environment with separately authorized test commands; run existing quality/security and Owner code-acceptance gates. Only then request a separate exact GitHub publication approval. This task does not grant publication, merge or deploy, nor does model settlement establish feature acceptance.
