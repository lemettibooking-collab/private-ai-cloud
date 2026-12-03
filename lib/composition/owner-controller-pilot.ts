import { randomUUID } from "node:crypto";
import type { createAuthenticatedControllerExecutorPilotRuntime } from "./controller-executor-pilot.server";
import type { ControllerPreparationGrant } from "./controller-preparation-grant";
// @ts-expect-error Direct Node TypeScript requires extension.
import { roadmapFingerprint } from "../roadmap/roadmap-contract.ts";
// @ts-expect-error Direct Node TypeScript requires extension.
import { financialRiskAcknowledgements } from "./controller-financial-risk-consent.ts";

export const pilotWritePath = "components/domain/development-agent-status-panel.tsx";
export const pilotReadPaths = ["components/ui/status-badge.tsx", "components/domain/owner-console/task-status.tsx"] as const;
export const pilotAcknowledgements = Object.keys(financialRiskAcknowledgements);
export type PilotInput = { action: "prepare" | "cleanup"; selection: string } | { action: "execute"; selection: string; requestFingerprint: string; acknowledgements: typeof financialRiskAcknowledgements; transmission: true; egress: true };
export function ownerControllerPilotInput(form: FormData): PilotInput | null {
  try {
    if (!(form instanceof FormData) || Object.getPrototypeOf(form) !== FormData.prototype) return null;
    const values = new Map<string, string>(); let count = 0;
    for (const [k, v] of form) {
      if (++count > 24 || k.length > 256) return null;
      if (k.startsWith("$ACTION_")) continue;
      if (!["action", "selection", "requestFingerprint", "transmission", "egress", ...pilotAcknowledgements].includes(k)
        || values.has(k) || typeof v !== "string" || v.length > 128) return null;
      values.set(k, v);
    }
    const action = values.get("action"), selection = values.get("selection");
    if (!["prepare", "execute", "cleanup"].includes(action ?? "") || !/^[a-f0-9]{64}$/u.test(selection ?? "")) return null;
    if (action === "execute") {
      if (values.size !== 5 + pilotAcknowledgements.length || ["transmission", "egress", ...pilotAcknowledgements].some(k => values.get(k) !== "on")) return null;
      if (!/^[a-f0-9]{64}$/u.test(values.get("requestFingerprint") ?? "")) return null;
      return { action, selection: selection!, requestFingerprint: values.get("requestFingerprint")!,
        acknowledgements: Object.fromEntries(pilotAcknowledgements.map(k => [k, values.get(k) === "on"])) as typeof financialRiskAcknowledgements, transmission: true, egress: true };
    } else if (values.size !== 2) return null;
    return { action: action as "prepare" | "cleanup", selection: selection! };
  } catch { return null; }
}
export type OwnerControllerPilotView = Readonly<{
  status: "unavailable" | "observed" | "ready" | "attempted" | "disabled" | "released";
  selection?: string; projectId?: string; projectTaskId?: string; planRevision?: number; planFingerprint?: string;
  baseline?: string; modelId?: string; maximumExposureUsdMicros?: number; requestFingerprint?: string;
  runtimeDispatchAllowed: false;
}>;
export const pilotUnavailable = (): OwnerControllerPilotView => ({ status: "unavailable", runtimeDispatchAllowed: false });
type Runtime = ReturnType<typeof createAuthenticatedControllerExecutorPilotRuntime>;

/** One process-local frame, not execution authority. The caller must authenticate and
 * re-read the exact protected grant on EVERY entry. DB/physical Git fences remain in
 * the existing runtime. Restart cannot resume/reconstruct a worker capability. */
export function createOwnerControllerPilot(grant: ControllerPreparationGrant, runtime: Runtime, unused: () => boolean) {
  if (roadmapFingerprint(grant.writePaths) !== roadmapFingerprint([pilotWritePath])
    || roadmapFingerprint(grant.readPaths) !== roadmapFingerprint(pilotReadPaths)) throw Error("pilot_unavailable");
  const selection = roadmapFingerprint(grant), base = { projectId: grant.projectId, taskId: grant.projectTaskId };
  let receipt: Extract<Awaited<ReturnType<Runtime["prepareExecution"]>>, { requestFingerprint: string }> | null = null;
  let busy = false, attempted = false, released = false;
  const view = (status: OwnerControllerPilotView["status"]): OwnerControllerPilotView => Object.freeze({ status, selection,
    projectId: grant.projectId, projectTaskId: grant.projectTaskId, planRevision: grant.planRevision, planFingerprint: grant.planFingerprint,
    baseline: grant.baseline, modelId: grant.target.modelId, maximumExposureUsdMicros: grant.financialPolicy.maximumExposureUsdMicros,
    ...(receipt ? { requestFingerprint: receipt.requestFingerprint } : {}), runtimeDispatchAllowed: false });
  return Object.freeze({
    async load(): Promise<OwnerControllerPilotView> {
      const observed = await runtime.inspect(base);
      if (observed.status !== "observed") return pilotUnavailable();
      return view(released ? "released" : attempted ? "attempted" : !unused() ? "disabled" : receipt ? "ready" : "observed");
    },
    async act(input: PilotInput): Promise<OwnerControllerPilotView> {
      if (input.selection !== selection || busy) return pilotUnavailable();
      busy = true;
      try {
        if (input.action === "cleanup") {
          const result = await runtime.cleanup({});
          if (!("phase" in result) || result.phase !== "released") return pilotUnavailable();
          released = true; return view("released");
        }
        if (attempted || released || !unused()) return view("disabled");
        const observed = await runtime.inspect(base);
        if (!("state" in observed) || !observed.state) return pilotUnavailable();
        const state = observed.state;
        if (input.action === "prepare") {
          if (receipt) return view("ready");
          const run = state.runs.find(r => r.developmentTaskId === grant.developmentTaskId && r.intentFingerprint);
          if (!run) {
            // Exactly one existing Controller transition per explicit Owner action.
            const result = await runtime.advanceController({ ...base, commandId: randomUUID(), expectedVersion: state.taskVersion, expectedControllerRevision: state.controllerRevision });
            return result.status === "blocked" ? pilotUnavailable() : view("observed");
          }
          const result = await runtime.prepareExecution({ ...base, developmentRunId: run.developmentRunId, commandId: randomUUID() });
          if (!("requestFingerprint" in result)) return pilotUnavailable();
          receipt = result; return view("ready");
        }
        if (input.action !== "execute" || !receipt || input.requestFingerprint !== receipt.requestFingerprint) return pilotUnavailable();
        // Seal the process attempt before the first approval await. No automatic
        // retries after approval ACK loss, dispatch timeout or any other ambiguity.
        attempted = true;
        const expiresAt = Date.now() + 50000;
        const consent = await runtime.approveFinancialRisk({ commandId: randomUUID(), requestFingerprint: receipt.requestFingerprint,
          expiresAt, acknowledgements: input.acknowledgements });
        if (!("consentId" in consent)) return view("attempted");
        const authorization = await runtime.authorizeTransmission({ commandId: randomUUID(), receiptFingerprint: roadmapFingerprint(receipt),
          requestFingerprint: receipt.requestFingerprint, maximumExposureUsdMicros: grant.financialPolicy.maximumExposureUsdMicros,
          transmission: input.transmission, egress: input.egress, expiresAt });
        if (!("authorizationId" in authorization)) return view("attempted");
        await runtime.advanceExecution({ authorizationId: authorization.authorizationId, financialConsentId: consent.consentId,
          command: { ...base, commandId: randomUUID(), expectedVersion: state.taskVersion, expectedControllerRevision: state.controllerRevision } });
        return view("attempted"); // Never claim completion from an attempted POST.
      } catch { return pilotUnavailable(); }
      finally { busy = false; }
    },
  });
}
