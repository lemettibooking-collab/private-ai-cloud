import "server-only";
import { homedir } from "node:os";
import { join } from "node:path";
import { auth } from "../auth/next-auth.server";
import { createControllerExecutorRuntime } from "./controller-executor";
import { captureControllerPreparationGrant } from "./controller-preparation-grant";
import { roadmapFingerprint } from "../roadmap/roadmap-contract";
import { createControllerExecutorPilotIO, readControllerExecutorPilotKey } from "./controller-executor-pilot";

/** Exact single-pilot server binding; the original generic server root stays locked.
 * No route/action, env enable flag, default grant, browser key or provider SDK retry. */
export function createAuthenticatedControllerExecutorPilotRuntime(settings: Parameters<typeof createControllerExecutorRuntime>[0],
  options: { timeoutMs: number } = { timeoutMs: 30000 }) {
  const directory = join(homedir(), ".config/private-ai-cloud");
  const grantFingerprint = () => roadmapFingerprint(captureControllerPreparationGrant(settings.grantSource));
  const io = createControllerExecutorPilotIO({ directory, grantFingerprint,
    credential: () => readControllerExecutorPilotKey(directory, grantFingerprint()),
    post: (url, init) => fetch(url, { ...init, credentials: "omit", cache: "no-store" }) });
  // This pilot root can start only once. Ambiguity is handled through the existing
  // separately authorized GET-only recovery root, never an implicit follow-up.
  const runtime = createControllerExecutorRuntime(settings, { ...io, timeoutMs: options.timeoutMs });
  const call = async (method: Exclude<keyof typeof runtime, "runtimeDispatchAllowed">, input: unknown) => {
    try { return await runtime[method](input, await auth()); }
    catch { return Object.freeze({ status: "blocked" as const, runtimeDispatchAllowed: false as const }); }
  };
  return Object.freeze({ runtimeDispatchAllowed: false as const,
    inspect: (input: unknown) => call("inspect", input), advanceController: (input: unknown) => call("advanceController", input),
    prepareExecution: (input: unknown) => call("prepareExecution", input), authorizeTransmission: (input: unknown) => call("authorizeTransmission", input),
    revokeTransmission: (input: unknown) => call("revokeTransmission", input), advanceExecution: (input: unknown) => call("advanceExecution", input),
    approveFinancialRisk: (input: unknown) => call("approveFinancialRisk", input), revokeFinancialRisk: (input: unknown) => call("revokeFinancialRisk", input),
    cleanup: (input: unknown) => call("cleanup", input) });
}
