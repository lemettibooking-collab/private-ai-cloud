import { createHash } from "node:crypto";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { exactOwnData } from "../db/executor-start-transaction.ts";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { captureRoadmapData, isRoadmapCommandId, isRoadmapFingerprint, compareRoadmapIds } from "./roadmap-contract.ts";
// @ts-expect-error Node direct TypeScript needs the runtime extension.
import { isTaskKey, isProjectTaskStatus } from "../tasks/project-task.ts";

export const epicStatuses = Object.freeze(["draft", "active", "blocked", "completed", "cancelled"] as const);
export type EpicStatus = typeof epicStatuses[number];
export const epicTransitions: Readonly<Record<EpicStatus, readonly EpicStatus[]>> = Object.freeze({
  draft: Object.freeze(["active", "cancelled"] as const), active: Object.freeze(["blocked", "completed", "cancelled"] as const),
  blocked: Object.freeze(["active", "cancelled"] as const), completed: Object.freeze([]), cancelled: Object.freeze([]),
});
export type EpicMetadata = Readonly<{ title: string; objective: string; description: string | null; acceptanceCriteria: readonly string[]; nonGoals: readonly string[]; priority: "P0" | "P1" | "P2" | "P3" | "P4" | null }>;
export type EpicOperation = "createEpic" | "editEpicMetadata" | "transitionEpic" | "changeTaskEpicMembership";
export type EpicCommand = Readonly<{ commandId: string; projectId: string }> & Readonly<Record<string, unknown>>;
/** Immutable facts at the membership change; current task facts are EpicMemberFact. */
export type EpicMembership = Readonly<{ projectId: string; taskId: string; epicId: string | null; revision: number; taskVersionBefore: number; taskVersionAfter: number; taskStatus: string }>;
export type EpicMemberFact = Readonly<{ taskId: string; membershipRevision: number; taskVersion: number; status: string; completedAt: string | null }>;
export type EpicSnapshot = Readonly<{ projectId: string; epicId: string; metadata: EpicMetadata; status: EpicStatus; revision: number; blockerReason: string | null; completion: unknown; fingerprint: string; createdAt: string; updatedAt: string; completedAt: string | null; cancelledAt: string | null }>;
export type EpicResult = Readonly<{ kind: "pac.epic.command.v1"; operation: EpicOperation; status: "applied" | "replayed"; projectId: string; epics: readonly Readonly<{ epicId: string; revision: number }>[]; membership: EpicMembership | null; semanticEvidenceFingerprint: string }>
  | Readonly<{ status: "invalid_input" | "unauthenticated" | "unavailable" | "conflict" | "recovery_required" }>;
export const epicOutcome = <S extends string>(status: S) => Object.freeze({ status });
const secret = /(?:sk-[a-z0-9_-]{8,}|gh[pousr]_[a-z0-9]{8,}|github_pat_|bearer\s|private key|DATABASE_URL|(?:token|password|api[_-]?key)\s*[:=])/iu;
export function epicText(v: unknown, limit = 1000): string | null {
  if (typeof v !== "string" || Buffer.from(v, "utf8").toString("utf8") !== v) return null;
  const t = v.trim(); return t && Array.from(t).length <= limit && !/[\u0000-\u001f\u007f-\u009f]/u.test(t) && !secret.test(t) ? t : null;
}
const storedVersion = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= 2147483647;
export const epicVersion = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v < 2147483647;
export const epicHash = (value: unknown): string => createHash("sha256").update(JSON.stringify(captureRoadmapData(value))).digest("hex");
function textSet(raw: unknown, minimum: number): readonly string[] | null {
  if (!Array.isArray(raw) || raw.length < minimum || raw.length > 32) return null;
  const result = raw.map(v => epicText(v));
  return result.every((v): v is string => v !== null) && new Set(result).size === result.length ? Object.freeze(result.sort(compareRoadmapIds)) : null;
}
export function normalizeEpicMetadata(raw: unknown): EpicMetadata | null {
  try {
    const f = exactOwnData(captureRoadmapData(raw), ["title", "objective", "description", "acceptanceCriteria", "nonGoals", "priority"]);
    if (!f) return null;
    const title = epicText(f.title, 200), objective = epicText(f.objective), description = f.description === null ? null : epicText(f.description, 4000);
    const acceptanceCriteria = textSet(f.acceptanceCriteria, 1), nonGoals = textSet(f.nonGoals, 0);
    if (!title || !objective || (description === null && f.description !== null) || !acceptanceCriteria || !nonGoals || f.priority !== null && !["P0", "P1", "P2", "P3", "P4"].includes(f.priority as string)) return null;
    return Object.freeze({ title, objective, description, acceptanceCriteria, nonGoals, priority: f.priority as EpicMetadata["priority"] });
  } catch { return null; }
}
export function normalizeEpicCommand(operation: EpicOperation, raw: unknown): EpicCommand | null {
  try {
    const fields = operation === "createEpic" ? ["epicId", "metadata"] : operation === "editEpicMetadata" ? ["epicId", "metadata", "expectedEpicRevision", "reason"]
      : operation === "transitionEpic" ? ["epicId", "expectedEpicRevision", "expectedEpicFingerprint", "nextStatus", "reason", "attestation", "expectedMembersFingerprint"]
        : ["taskId", "sourceEpicId", "destinationEpicId", "expectedMembershipRevision", "expectedTaskVersion", "expectedSourceRevision", "expectedDestinationRevision"];
    const f = exactOwnData(captureRoadmapData(raw), ["commandId", "projectId", ...fields]);
    if (!f || !isRoadmapCommandId(f.commandId) || !isTaskKey(f.projectId)) return null;
    if (operation === "changeTaskEpicMembership") {
      if (!isTaskKey(f.taskId) || !epicVersion(f.expectedMembershipRevision) || !epicVersion(f.expectedTaskVersion) || f.sourceEpicId === f.destinationEpicId) return null;
      for (const [id, rev] of [[f.sourceEpicId, f.expectedSourceRevision], [f.destinationEpicId, f.expectedDestinationRevision]]) {
        if (id === null ? rev !== null : !isTaskKey(id) || !epicVersion(rev) || rev < 1) return null;
      }
    } else {
      if (!isTaskKey(f.epicId) || operation !== "createEpic" && (!epicVersion(f.expectedEpicRevision) || f.expectedEpicRevision < 1)) return null;
      if (operation !== "transitionEpic") { const metadata = normalizeEpicMetadata(f.metadata); if (!metadata) return null; f.metadata = metadata; }
      if (operation !== "createEpic") { const reason = epicText(f.reason); if (!reason) return null; f.reason = reason; }
      if (operation === "transitionEpic") {
        if (!epicStatuses.includes(f.nextStatus as EpicStatus) || !isRoadmapFingerprint(f.expectedEpicFingerprint)) return null;
        if (f.nextStatus === "completed") { const a = epicText(f.attestation); if (!a || !isRoadmapFingerprint(f.expectedMembersFingerprint)) return null; f.attestation = a; }
        else if (f.attestation !== null || f.expectedMembersFingerprint !== null) return null;
      }
    }
    if (Buffer.byteLength(JSON.stringify(f), "utf8") > 131072) return null;
    return captureRoadmapData(f) as EpicCommand;
  } catch { return null; }
}
export function parseEpicSnapshot(raw: unknown, workspaceId: string): EpicSnapshot | null {
  try {
    const f = exactOwnData(captureRoadmapData(raw), ["projectId", "epicId", "metadata", "status", "revision", "blockerReason", "completion", "fingerprint", "createdAt", "updatedAt", "completedAt", "cancelledAt"]);
    const m = f && normalizeEpicMetadata(f.metadata);
    if (!f || !m || epicHash(m) !== epicHash(f.metadata) || !isTaskKey(f.projectId) || !isTaskKey(f.epicId) || !epicStatuses.includes(f.status as EpicStatus) || !storedVersion(f.revision) || f.revision < 1 || !isRoadmapFingerprint(f.fingerprint)) return null;
    const semantic = { projectId: f.projectId, epicId: f.epicId, metadata: m, status: f.status, revision: f.revision, blockerReason: f.blockerReason, completion: f.completion };
    if (epicHash(["pac.epic.semantic.v1", workspaceId, semantic]) !== f.fingerprint || Buffer.byteLength(JSON.stringify(f), "utf8") > 131072) return null;
    for (const k of ["createdAt", "updatedAt", "completedAt", "cancelledAt"]) if (f[k] !== null && (typeof f[k] !== "string" || new Date(f[k] as string).toISOString() !== f[k])) return null;
    if (!f.createdAt || !f.updatedAt || (f.status === "completed") !== (f.completedAt !== null) || (f.status === "cancelled") !== (f.cancelledAt !== null) || (f.status === "completed") !== (f.completion !== null)) return null;
    if (f.status === "blocked" ? typeof f.blockerReason !== "string" || epicText(f.blockerReason) !== f.blockerReason : f.blockerReason !== null) return null;
    if ((f.updatedAt as string) < (f.createdAt as string)) return null;
    if (f.status === "completed") {
      const completion = exactOwnData(f.completion, ["statement", "epicRevision", "epicFingerprint", "members", "membersFingerprint"]);
      const facts = completion && parseEpicMembers(completion.members);
      if (!completion || !facts || !facts.length || facts.some(m => m.status !== "completed") || completion.epicRevision !== f.revision - 1 || !isRoadmapFingerprint(completion.epicFingerprint) || !isRoadmapFingerprint(completion.membersFingerprint)
        || typeof completion.statement !== "string" || epicText(completion.statement) !== completion.statement || epicHash(["pac.epic.members.v1", facts]) !== completion.membersFingerprint) return null;
    }
    return Object.freeze({ ...f, metadata: m }) as EpicSnapshot;
  } catch { return null; }
}
export function parseEpicMembership(raw: unknown): EpicMembership | null {
  try {
    const f = exactOwnData(captureRoadmapData(raw), ["projectId", "taskId", "epicId", "revision", "taskVersionBefore", "taskVersionAfter", "taskStatus"]);
    return f && isTaskKey(f.projectId) && isTaskKey(f.taskId) && (f.epicId === null || isTaskKey(f.epicId)) && storedVersion(f.revision) && f.revision > 0 && storedVersion(f.taskVersionBefore) && storedVersion(f.taskVersionAfter)
      && ["draft", "ready"].includes(f.taskStatus as string) && (f.taskVersionAfter === f.taskVersionBefore + 1 || f.taskVersionBefore === 0 && f.taskVersionAfter === 0) ? Object.freeze(f) as EpicMembership : null;
  } catch { return null; }
}
export function parseEpicMembers(raw: unknown): readonly EpicMemberFact[] | null {
  try {
    const a = captureRoadmapData(raw); if (!Array.isArray(a) || a.length > 256) return null;
    const out: EpicMemberFact[] = [];
    for (const v of a) {
      const f = exactOwnData(v, ["taskId", "membershipRevision", "taskVersion", "status", "completedAt"]);
      if (!f || !isTaskKey(f.taskId) || !storedVersion(f.membershipRevision) || f.membershipRevision < 1 || !storedVersion(f.taskVersion) || !isProjectTaskStatus(f.status) || (f.status === "completed") !== (f.completedAt !== null)
        || f.completedAt !== null && (typeof f.completedAt !== "string" || new Date(f.completedAt).toISOString() !== f.completedAt) || out.length && compareRoadmapIds(out[out.length - 1].taskId, f.taskId) >= 0) return null;
      out.push(Object.freeze(f) as EpicMemberFact);
    }
    return Object.freeze(out);
  } catch { return null; }
}
export function parseEpicResult(raw: unknown): Extract<EpicResult, { kind: string }> | null {
  try {
    const f = exactOwnData(captureRoadmapData(raw), ["kind", "status", "operation", "projectId", "epics", "membership", "semanticEvidenceFingerprint"]);
    if (!f || f.kind !== "pac.epic.command.v1" || f.status !== "applied" || !["createEpic", "editEpicMetadata", "transitionEpic", "changeTaskEpicMembership"].includes(f.operation as string) || !isTaskKey(f.projectId) || !isRoadmapFingerprint(f.semanticEvidenceFingerprint) || !Array.isArray(f.epics) || f.epics.length < 1 || f.epics.length > 2) return null;
    let last = "";
    for (const v of f.epics) { const e = exactOwnData(v, ["epicId", "revision"]); if (!e || !isTaskKey(e.epicId) || e.epicId <= last || !storedVersion(e.revision) || e.revision < 1) return null; last = e.epicId; }
    const m = f.membership === null ? null : parseEpicMembership(f.membership);
    if (f.operation === "changeTaskEpicMembership" ? !m || m.projectId !== f.projectId : f.membership !== null || f.epics.length !== 1) return null;
    return Object.freeze({ ...f, membership: m }) as Extract<EpicResult, { kind: string }>;
  } catch { return null; }
}
