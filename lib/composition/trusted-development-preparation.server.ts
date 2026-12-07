import "server-only";
import { auth } from "../auth/next-auth.server";
import { createTrustedDevelopmentPreparation } from "./trusted-development-preparation";
export type { TrustedDevelopmentProfile } from "./trusted-development-preparation";

/** Internal host composition. No Action/route and no caller session/principal argument. */
export function createAuthenticatedTrustedDevelopmentPreparation(config: Parameters<typeof createTrustedDevelopmentPreparation>[0]) {
  const preflight = createTrustedDevelopmentPreparation(config);
  return Object.freeze({ async prepare(input: unknown) {
    try { return await preflight.prepare(input, await auth()); }
    catch { return Object.freeze({ status: "unavailable" as const, context: null, runtimeDispatchAllowed: false as const }); }
  } });
}
