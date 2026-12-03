import "server-only";
import { homedir } from "node:os";
import { join } from "node:path";
import { auth } from "../auth/next-auth.server";
import { createGitHubSessionIdentitySource } from "../auth/github-session-identity-source";
import { resolveSessionOwner } from "../integrations/chatgpt/chatgpt-owner-authority";
import { createWorkflowRuntimePostgresDatabase } from "../db/postgres";
import { createAuthenticatedControllerExecutorPilotRuntime } from "./controller-executor-pilot.server";
import { readControllerPilotGrant, controllerPilotUnused } from "./controller-pilot-grant-file";
import { createOwnerControllerPilot, ownerControllerPilotInput, pilotUnavailable } from "./owner-controller-pilot";
import { roadmapFingerprint } from "../roadmap/roadmap-contract";
import type { OwnerControllerPilotView, PilotInput } from "./owner-controller-pilot";

type Slot = { fingerprint: string; pilot: ReturnType<typeof createOwnerControllerPilot> };
// RSC/action bundles share ONE process frame. This cache grants no authority; all
// calls reauthenticate and re-read protected configuration, then DB fences do so again.
const host = globalThis as typeof globalThis & { __pacOwnerControllerPilot?: Slot };
async function entry(input?: PilotInput): Promise<OwnerControllerPilotView> {
  let admission: ReturnType<typeof createWorkflowRuntimePostgresDatabase> | undefined;
  try {
    const workspace = process.env.APP_DEMO_WORKSPACE_SLUG;
    if (!workspace) return pilotUnavailable();
    admission = createWorkflowRuntimePostgresDatabase({ connectionString: process.env.DATABASE_URL, maxConnections: 2 });
    const identitySource = createGitHubSessionIdentitySource({ database: admission, sessionResolver: { resolve: () => auth() } });
    const owner = await resolveSessionOwner(admission, workspace, identitySource);
    if (owner.status !== "owner") return pilotUnavailable();
    const directory = join(homedir(), ".config/private-ai-cloud");
    const grant = readControllerPilotGrant(directory), fingerprint = roadmapFingerprint(grant);
    if (grant.ownerId !== owner.ownerUserId || grant.workspaceId !== workspace) return pilotUnavailable();
    if (host.__pacOwnerControllerPilot && host.__pacOwnerControllerPilot.fingerprint !== fingerprint) return pilotUnavailable();
    if (!host.__pacOwnerControllerPilot) {
      // A single retained pool belongs to the single process worker. No async gap
      // during slot creation; concurrent requests cannot allocate competing slots.
      const database = admission;
      const runtime = createAuthenticatedControllerExecutorPilotRuntime({ database, domainWorkspaceId: workspace,
        grantSource: { read: () => readControllerPilotGrant(directory) },
        storageDirectory: join(directory, "pilot-records"), sandboxRoot: join(directory, "pilot-worktrees") });
      const pilot = createOwnerControllerPilot(grant, runtime, () => controllerPilotUnused(directory));
      host.__pacOwnerControllerPilot = { fingerprint, pilot }; admission = undefined;
    }
    return input ? await host.__pacOwnerControllerPilot.pilot.act(input) : await host.__pacOwnerControllerPilot.pilot.load();
  } catch { return pilotUnavailable(); }
  finally { await admission?.close().catch(() => undefined); }
}
export async function loadOwnerControllerPilot() { return entry(); }
export async function submitOwnerControllerPilot(form: FormData) {
  const input = ownerControllerPilotInput(form);
  return input ? entry(input) : pilotUnavailable();
}
