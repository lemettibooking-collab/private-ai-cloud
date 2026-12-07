# PAC-UI-MVP-01 capability matrix

Base: `3808cbaebb2a71d7a984eff55de7628185b36ee9`. One scoped release: Development Workflow, then Platform Console. This is a local implementation inventory, not production acceptance evidence.

| Owner route | Classification | Factual behavior / boundary |
|---|---|---|
| `/`, `/dashboard` | READ_ONLY | Authenticated PostgreSQL Owner summary; `/` redirects to dashboard. |
| `/attention` | READ_ONLY | Scoped persisted task/run/approval attention. |
| `/projects` | LIVE | Existing authenticated project registry and audited project creation. |
| `/projects/[projectId]` | LIVE | Existing repository metadata binding, Knowledge and planning contracts; a URL is not repository verification. |
| `/projects/[projectId]/planning` | LIVE | Existing source-bound planning draft/Owner decision/backlog materialization and Project Planning enrollment. Provider planning requires its existing policy and consent. |
| `/knowledge` | LIVE | Existing project-scoped protected Knowledge reads/uploads. |
| `/knowledge/[documentId]` | PLANNED / retired | Explicit not-found, no fallback mock document. |
| `/tasks` | READ_ONLY | Real scoped task list. |
| `/tasks/new` | LIVE | Existing draft task create; grants no execution. |
| `/tasks/[taskId]` | READ_ONLY | Real task, actual persisted state, linked runtime runs. |
| `/tasks/[taskId]/development` | LIVE | Immutable FeaturePlan history/editor; existing explicitly approved planning interview; new manual-task enrollment, ready, Controller claim/wait, exact-plan approval request/decision/consumption. No provider start in the new surface. |
| `/roadmap` | READ_ONLY | Existing integrity-validated milestones/tasks, Controller states, nodes, QA/security gates and exposure. |
| `/approvals` | LIVE / READ_ONLY | New exact FeaturePlan approval queue/detail links; ordinary runtime risk queue retains real Run links. |
| `/approvals/[approvalId]` | LIVE | Actual FeaturePlan binding only; no prototype fallback. Current task/plan/version checked again for every decision. Historical/stale or missing request cannot be approved. |
| `/runs`, `/runs/[runId]` | READ_ONLY | Existing actual Workflow Run read models, invocation usage and audit. Enrollment/approval are control-plane task state changes, not invented Workflow Runs. Development Controller run/gate state remains on Roadmap. |
| `/usage` | READ_ONLY | PostgreSQL model invocation/token/cost and reservation rows; separate Executor exposure/usage observations. Exact project/model/status and fixed period filters. Bounded results show truncation. Missing cost/usage stays UNKNOWN. Provider invoices/confirmed charges: PLANNED. |
| `/security` | READ_ONLY | Existing audit event types/timestamps (no raw payload), FeaturePlan bindings, pending Controller operations, recovery-required task/exposure and durable START fence counts. Zero records is not a security PASS. Host receipt inspection: UNKNOWN. VPS logs/PAC CyberSec: PLANNED. |
| `/settings` | READ_ONLY | Actual workspace/registry binding metadata and existing safe ChatGPT/OpenAI connection/model/limit projections. |
| `/settings/integrations` | LIVE / PLANNED | Existing protected ChatGPT/OpenAI configuration Server Actions preserved; other prototype integration cards explicitly PLANNED. Connecting a credential grants no invocation authority. |
| `/settings/security` | READ_ONLY | Redirect to factual `/security`. |
| `/settings/roles`, `/settings/assistants`, `/settings/operator-console` | PLANNED | Existing previews explicitly labelled unavailable; no new authority or operational write. |
| `/workflows/development-execution/pilot` | LIVE, protected | Existing one-shot pilot composition/action unchanged. Denies absent protected grant/policy/checkout/Owner authority. Explicit financial/transmission authorization remains independent. No smoke performed. |
| `/workflows/development-execution/proof` | LIVE, protected | Existing separately scoped Owner proof contracts unchanged. No execution performed by this task. |
| `/workflows` | DEMO | Explicit simulator catalogue; previews do not represent provider execution. |
| `/workflows/{support-reply,qa-review,telegram-content,codex-task,development-plan,development-execution}/run` | DEMO | Existing deterministic simulators explicitly labelled. Generated proposals/artifacts are not real execution or QA evidence. |
| `/workflows/runs/[runId]` | DEMO | Explicit historical mock simulator result surface, separate from real `/runs`. |
| `/chat`, `/departments`, `/reports`, `/operations` | DEMO | Explicit preview banner; no fabricated live integration. VPS/CyberSec operations remain unavailable. |

Auth.js sign-in/out and the existing loopback ChatGPT callback retain their accepted contracts. No business HTTP API was added. Locale is presentation only, never an authorization/tenant/financial input.

## Control Plane Status

The shell removes obsolete “Owner writes: draft” and “external actions: locked” labels. Fresh Owner-authorized project-scoped PostgreSQL counts show pending FeaturePlan approvals and recovery-required records, with a precise Owner action. Generic dispatch stays `runtimeDispatchAllowed=false`; protected Pilot and existing planning invocation permissions are separate contracts. Unavailable data displays unavailable, never “secure” or “ready”. The status links to Security and cannot unlock runtime. The legacy workspace-global bell is explicitly labelled runtime risk approvals; the scoped sidebar and FeaturePlan queue show plan approvals separately.
