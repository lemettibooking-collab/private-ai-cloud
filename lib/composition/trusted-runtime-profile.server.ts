import "server-only";
import { auth } from "../auth/next-auth.server";
import { createTrustedRuntimeProfileResolver } from "./trusted-runtime-profile";
export type { TrustedRuntimeProfile, TrustedRuntimeProfileSource } from "./trusted-runtime-profile";

export function createAuthenticatedTrustedRuntimeProfileResolver(config: Parameters<typeof createTrustedRuntimeProfileResolver>[0]) {
  const resolver = createTrustedRuntimeProfileResolver(config);
  return Object.freeze({ async resolve(input: unknown) {
    try { return await resolver.resolve(input, await auth()); }
    catch { return Object.freeze({ status: "denied" as const, profile: null, binding: null, runtimeDispatchAllowed: false as const }); }
  } });
}
