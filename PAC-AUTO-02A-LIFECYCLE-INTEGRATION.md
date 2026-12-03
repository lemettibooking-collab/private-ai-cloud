# Exact lifecycle integration

```mermaid
flowchart TD
  A[Fresh authenticated Owner] --> B[Accepted TrustedRuntimeProfile Resolver\nphysical and current DB preflight]
  B --> C[Short DB transaction\nOwner locks → project guard → Controller/plan/authority revalidation]
  C --> D[Durable project admission\nSandbox snapshot + audit event + immutable revision digest]
  D --> E[Storage operation exclusion\ncurrent DB-derived WorktreeContext]
  E --> F[Existing GitWorktreeAdapter\nexact baseline → durable physical worktree]
  F --> G[Short DB transaction: prepared]
  G --> H[Short DB transaction: start_intent\ncurrent Owner/profile/authority; no dispatch]
  H --> I[Opaque same-worker start evidence\nno provider capability]
  I --> J[Existing commitProviderStart transaction\ncurrent Owner/source + project guard\nController/current authority + budget/exposure fence\nexact lifecycle → atomic start + lifecycle checkpoint]
  J --> K[Existing acknowledged one-use start capability\ntransport absent in this task]
  J --> U[Unknown start / lost acknowledgement\nclaim retained, no redispatch]
  K --> L[External managed executor\nconnection BLOCKED / separate task]
  L --> M[Existing historical accepted settled outcome reader]
  U --> M
  D --> N[Explicit no-start proof\nonly before start_intent]
  G --> N
  M --> O[Persist terminal Sandbox cancellation\nretain project claim]
  N --> O
  O --> P[Persist cleanup ownership\nrecheck terminal proof]
  P --> Q[Existing adapter removes exact resource\nunder reviewed storage exclusion]
  Q --> R[Exclusive physical absence / Git inventory proof\nshort DB transaction: cleanup completed + released]
  P --> S[No prepared resource\nexclusive record/slot/Git absence proof]
  S --> R
  R --> T[Different approved run may claim project]
```

The project lifetime persists when every SQL transaction and storage callback has ended. It never expires. The operation mutex protects physical work; PostgreSQL project state protects worker lifetime. `start_intent` is not a provider capability. Persisted `start_committed` cannot reconstruct the ephemeral acknowledged capability after restart.

For enrolled projects, alternate raw executor starts need the exact branded same-worker fence, and legacy subscription/API consume/start ports deny. Enrollment remains sticky after release and after attempted audit truncation because of immutable command-journal anchors. Unenrolled generic projects keep existing semantics.

Execution context for resource creation comes from revalidated protected profile **plus** admitted durable ownership and the persisted Sandbox contract. Cleanup uses historical resource ownership/terminal proof, including after execution authority/profile revocation; it never reauthorizes execution.

All arrows to external transmission remain disconnected in production. The authenticated wrapper has no transport/start issuer, and `runtimeDispatchAllowed=false` throughout. Sandbox empty-command preparation has no local `start` capability. No DB transaction spans Git, model execution or slow provider work.
