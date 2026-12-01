import "server-only";
import { auth } from "../auth/next-auth.server";
import { createSingleWorkerLifecycle } from "./single-worker-lifecycle";

/** Trusted worker composition only; no route/Action, default profile or provider transport. */
export async function createAuthenticatedSingleWorkerLifecycle(config: Parameters<typeof createSingleWorkerLifecycle>[0]) {
  const lifecycle = await createSingleWorkerLifecycle(config);
  const call = async (method: "claim" | "prepare" | "armStart" | "observeTerminal" | "cleanup", input: unknown) => {
    try { return await lifecycle[method](input, await auth()); }
    catch { return Object.freeze({ status: "blocked" as const, lifetimeId: null, phase: null, revision: null, runtimeDispatchAllowed: false as const }); }
  };
  return Object.freeze({ runtimeDispatchAllowed: false as const,
    claim: (input: unknown) => call("claim", input), prepare: (input: unknown) => call("prepare", input),
    armStart: (input: unknown) => call("armStart", input), observeTerminal: (input: unknown) => call("observeTerminal", input), cleanup: (input: unknown) => call("cleanup", input) });
}
