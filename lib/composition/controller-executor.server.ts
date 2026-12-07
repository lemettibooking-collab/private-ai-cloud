import "server-only";
import { auth } from "../auth/next-auth.server";
import { createControllerExecutorRuntime } from "./controller-executor";
import { blockedOpenAIAgentsFinancialStart } from "../executors/openai-agents-financial-semantics";
/** Protected deployment construction only. No route, action, env toggle or default grant.
 * Credentials must be provided by the isolated host, never by checkout/plan/browser input. */
export function createAuthenticatedControllerExecutorRuntime(settings: Parameters<typeof createControllerExecutorRuntime>[0],
  credentials: { credential(): Promise<string> | string; timeoutMs: number }) {
  const runtime = createControllerExecutorRuntime(settings, { ...credentials, // Defense in depth: no real POST binding until a reviewed residual-risk contract exists.
    post: async () => { throw Error("financial_risk_acceptance_unavailable"); }, get: (url, init) => fetch(url, init) });
  const call = async (method: Exclude<keyof typeof runtime, "runtimeDispatchAllowed">, input: unknown) => {
    // Existing transmission booleans/amounts cannot acknowledge unbounded residual billing.
    if (method === "authorizeTransmission" || method === "advanceExecution") return blockedOpenAIAgentsFinancialStart();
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
