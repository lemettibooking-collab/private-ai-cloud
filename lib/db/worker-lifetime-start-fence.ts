import type { WorkflowRuntimeSqlClient } from "./workflow-runtime-store";
import type { ResolvedWorkflowRuntimeTenant } from "./workflow-runtime-tenant";
import type { TrustedRuntimeProfile, TrustedRuntimeProfileSource } from "../composition/trusted-runtime-profile";
import type { WorkerLifetime } from "./worker-lifetime-journal";
// @ts-expect-error Direct Node TypeScript requires extension.
import { capturedMethod } from "./executor-start-transaction.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { boundedData } from "../local-handoff/local-handoff-policy.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFingerprint } from "../roadmap/roadmap-contract.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { snapshotProjectSession, lockProjectOwner } from "../projects/project-owner-access.ts";

type Fence = { workerId: string; profile: TrustedRuntimeProfile; session: NonNullable<ReturnType<typeof snapshotProjectSession>>; read: (...args: unknown[]) => unknown };
const fences = new WeakMap<object, Fence>();
/** Internal evidence only, not a provider-start capability/approval or a serializable grant.
 * Issued by the lifetime composition after current admission. Rechecked under the actual
 * accepted executor transaction. Production authorizeStart remains false in this task.
 */
export function createWorkerLifetimeStartFence(workerId: string, profile: TrustedRuntimeProfile, session: unknown, source?: TrustedRuntimeProfileSource): object {
  const read = capturedMethod(source, "read"), projected = snapshotProjectSession(session);
  if (!read || !projected) throw Error("worker_start_fence_denied");
  const token = Object.freeze({ kind: "worker_lifetime_fence" });
  fences.set(token, { workerId, profile, session: projected, read }); return token;
}
export async function validateWorkerStartPrincipal(client: WorkflowRuntimeSqlClient, tenant: ResolvedWorkflowRuntimeTenant, projectId: string, token: unknown) {
  const f = token && typeof token === "object" ? fences.get(token) : null;
  if (!f || f.profile.workspaceId !== tenant.workspaceId || f.profile.projectId !== projectId) return false;
  if (roadmapFingerprint(boundedData(Reflect.apply(f.read, undefined, []))) !== roadmapFingerprint(f.profile)) return false;
  // BEFORE project guard/authority/budget locks: existing Owner lock order retained.
  await lockProjectOwner(client, tenant, f.profile.ownerId, f.session.pacIdentity); return true;
}
export function workerStartFenceMatches(token: unknown, l: WorkerLifetime) {
  const f = token && typeof token === "object" ? fences.get(token) : null;
  return !!f && f.workerId === l.workerId && f.profile.ownerId === l.ownerId && roadmapFingerprint(f.profile) === l.profileFingerprint
    && roadmapFingerprint(boundedData(Reflect.apply(f.read, undefined, []))) === l.profileFingerprint;
}
