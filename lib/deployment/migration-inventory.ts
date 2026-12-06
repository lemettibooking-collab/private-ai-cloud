// Exact Owner-approved supplemental allocation; no generic alphabetical suffix support.
export const attachmentCorrectionMigration = "0030a_run_attachment_history_integrity.sql";
export function orderedMigrationNames(input: readonly string[]): readonly string[] {
  const names = input.filter(n => n !== ".gitkeep").slice().sort();
  const fail = () => { throw new Error("migration_gate_denied"); };
  if (!names.length || names.length > 128 || new Set(names).size !== names.length) fail();
  let numeric = 1, supplemental = false;
  for (const name of names) {
    if (name === attachmentCorrectionMigration) {
      if (numeric !== 31 || supplemental) fail();
      supplemental = true;
    } else {
      if (!/^[0-9]{4}_[a-z0-9_]+\.sql$/u.test(name)
        || !name.startsWith(String(numeric).padStart(4, "0") + "_")
        || (numeric > 30 && !supplemental)) fail();
      numeric++;
    }
  }
  if (numeric > 30 && !supplemental) fail();
  return Object.freeze(names);
}
