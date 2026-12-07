// @ts-expect-error Direct Node TypeScript requires extension.
import { boundedData, exactRecord } from "../local-handoff/local-handoff-policy.ts";

/** Documented non-authority metadata only. Project it away BEFORE the existing
 * strict identity/tool/environment/result validators; unknown fields still deny.
 * No raw metadata is persisted or granted authority. Canonical request bytes stay
 * unchanged so historical request fingerprints remain reconcilable. */
export function projectOpenAIAgentsMetadata(input: unknown, kind: "event" | "session" | "agent" | "turn") {
  const value = boundedData(input);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("invalid_executor_response");
  const r = { ...value } as Record<string, unknown>;
  const invalid = () => { throw Error("invalid_executor_response"); };
  if (kind === "event" && Object.hasOwn(r, "obfuscation")) {
    if (typeof r.obfuscation !== "string" || Buffer.byteLength(r.obfuscation) > 4096) invalid();
    delete r.obfuscation;
  }
  if ((kind === "session" || kind === "turn") && Object.hasOwn(r, "prompt_cache_options")) {
    if (r.prompt_cache_options !== null) {
      const cache = exactRecord(r.prompt_cache_options, ["ttl"]);
      if (!["30m", "12h"].includes(cache.ttl as string)) invalid();
    }
    delete r.prompt_cache_options;
  }
  if (kind === "session") {
    if (Object.hasOwn(r, "access_programs")) {
      if (exactRecord(r.access_programs, ["cyber"]).cyber !== "standard") invalid();
      delete r.access_programs;
    }
    if (Object.hasOwn(r, "review")) {
      if (r.review !== "none") invalid();
      delete r.review;
    }
  }
  if (kind === "agent") {
    if (Object.hasOwn(r, "compaction")) {
      if (r.compaction !== null && exactRecord(r.compaction, ["async"]).async !== false) invalid();
      delete r.compaction;
    }
    if (Object.hasOwn(r, "experimental")) {
      if (typeof exactRecord(r.experimental, ["time_awareness"]).time_awareness !== "boolean") invalid();
      delete r.experimental;
    }
  }
  return r;
}
