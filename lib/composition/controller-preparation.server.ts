import "server-only";
import { auth } from "../auth/next-auth.server";
import { createControllerPreparationRuntime } from "./controller-preparation";
export type { ControllerPreparationGrant, ControllerPreparationGrantSource } from "./controller-preparation-grant";

/** No HTTP/Action or environment credentials. Host must supply a protected explicit grant. */
export function createAuthenticatedControllerPreparationRuntime(config: Parameters<typeof createControllerPreparationRuntime>[0]) {
  const runtime = createControllerPreparationRuntime(config);
  const call = async (method: "inspect" | "advanceController" | "prepareExecution", input: unknown) => {
    try { return await runtime[method](input, await auth()); }
    catch { return Object.freeze({ status: "blocked" as const, runtimeDispatchAllowed: false as const }); }
  };
  return Object.freeze({ runtimeDispatchAllowed: false as const, inspect: (input: unknown) => call("inspect", input),
    advanceController: (input: unknown) => call("advanceController", input), prepareExecution: (input: unknown) => call("prepareExecution", input) });
}
