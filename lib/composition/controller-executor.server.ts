import "server-only";
import { auth } from "../auth/next-auth.server";
import { createControllerExecutorRuntime } from "./controller-executor";
/** Protected deployment construction only. No route, action, env toggle or default grant.
 * Credentials must be provided by the isolated host, never by checkout/plan/browser input. */
export function createAuthenticatedControllerExecutorRuntime(settings: Parameters<typeof createControllerExecutorRuntime>[0],
  credentials: { credential(): Promise<string> | string; timeoutMs: number }) {
  const runtime = createControllerExecutorRuntime(settings, { ...credentials, post: (url, init) => fetch(url, init), get: (url, init) => fetch(url, init) });
  const call = async (method: Exclude<keyof typeof runtime, "runtimeDispatchAllowed">, input: unknown) => {
    try { return await runtime[method](input, await auth()); }
    catch { return Object.freeze({ status: "blocked" as const, runtimeDispatchAllowed: false as const }); }
  };
  return Object.freeze({ runtimeDispatchAllowed: false as const,
    inspect: (input: unknown) => call("inspect", input), advanceController: (input: unknown) => call("advanceController", input),
    prepareExecution: (input: unknown) => call("prepareExecution", input), authorizeTransmission: (input: unknown) => call("authorizeTransmission", input),
    revokeTransmission: (input: unknown) => call("revokeTransmission", input), advanceExecution: (input: unknown) => call("advanceExecution", input),
    cleanup: (input: unknown) => call("cleanup", input) });
}
