import "server-only";
import { auth } from "../auth/next-auth.server";
import { createControllerExecutorRecovery } from "./controller-executor-recovery";
/** Protected deployment construction only; GET dependency cannot create or start sessions.
 * No public endpoint, default grant or browser credential input. */
export function createAuthenticatedControllerExecutorRecovery(settings: Parameters<typeof createControllerExecutorRecovery>[0],
  credentials: { credential(): Promise<string> | string }) {
  const runtime = createControllerExecutorRecovery(settings, { credential: credentials.credential, get: (url, init) => fetch(url, init) });
  const call = async (method: Exclude<keyof typeof runtime, "runtimeDispatchAllowed">, input: unknown) => {
    try { return await runtime[method](input, await auth()); }
    catch { return Object.freeze({ status: "blocked" as const, runtimeDispatchAllowed: false as const }); }
  };
  return Object.freeze({ runtimeDispatchAllowed: false as const, inspectRecovery: (input: unknown) => call("inspectRecovery", input),
    authorizeRecovery: (input: unknown) => call("authorizeRecovery", input), revokeRecovery: (input: unknown) => call("revokeRecovery", input),
    recover: (input: unknown) => call("recover", input) });
}
