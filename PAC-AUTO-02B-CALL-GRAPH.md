# Exact Controller-to-lifecycle call graph

```mermaid
flowchart TD
  A[Authenticated preparation wrapper: auth per operation] --> B[Protected pre-intent grant: no default permission]
  B --> C[Each DB transaction: Owner and project guard, original approval/repository/source]
  C --> D[Original DevelopmentController: preparation_only, one bounded step]
  D --> E[Original approval consumption and run transitions, Router]
  E --> F[Exact Git-object context outside transaction]
  F --> G[Original saveAttemptIntent CAS: run, route, context, policy]
  G --> H[prepareExecution: context/policy parity and immutable command admission]
  H --> I[Original registerCurrentAuthority: actual Controller binding]
  I --> J[Derive accepted profile from stored facts and acknowledged generation]
  J --> K[Accepted profile resolver and SingleWorkerLifecycle.claim]
  K --> L[Accepted Sandbox snapshot, GitWorktreeAdapter, reviewed storage]
  L --> M[Durable prepared lifetime and exact-baseline worktree]
  M --> N[Canonical request and budget policy: inspect only, no reserve]
  N --> O[Storage exclusion: record, inode and detached HEAD verification]
  O --> P[Final short DB transaction: current intent/authority/policy/lifetime]
  P --> Q[Immutable receipt and audit: pre_transmission_locked]
  Q --> R[No reservation, capability, transmission or publication]
  D --> S[Start, observe, reconcile, QA and Security ports: UNREACHABLE]
```

Internal methods: inspect, advanceController, prepareExecution. No route/action, provider SDK, credentials or live/start issuer. The grant contains no incoming approved/run/intent/generation declarations; original DB decisions and Controller CAS produce the facts. A profile snapshot never directly becomes SandboxAuthority.

Physical work runs outside SQL transactions. The storage exclusion remains held through final receipt commit. PostgreSQL lifetime persists after callbacks/transactions/processes end; a restarted facade cannot regain old worker ownership. Source is synchronous/local at commit fences. The final receipt validates policy but reserves/spends nothing; live connection is a separate task.
