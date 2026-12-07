/** Reject credential echoes after JSON decoding as well as on the wire. Provider output
 * can contain nested JSON proposal strings; escaping never makes a secret safe to persist. */
export function executorCredentialEcho(value: unknown, credential: string, depth = 0): boolean {
  if (typeof value === "string") {
    if (value.includes(credential) || value.replace(/\\u([a-f0-9]{4})/giu, (_match, code: string) => String.fromCharCode(Number.parseInt(code, 16))).includes(credential)) return true;
    try {
      const decoded: unknown = JSON.parse(value);
      if (depth >= 8) return true; // Ambiguous nested encoding is denied, never projected.
      return executorCredentialEcho(decoded, credential, depth + 1);
    } catch { return false; }
  }
  if (Array.isArray(value)) return value.some(v => executorCredentialEcho(v, credential, depth));
  if (value && typeof value === "object") return Object.entries(value).some(([k, v]) => k.includes(credential) || executorCredentialEcho(v, credential, depth));
  return false;
}
