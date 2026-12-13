/**
 * Roll number format: FF0001 (no dash) — Hamza's chosen display format.
 *
 * Stored values may be "FF-0001" (the original database default) or
 * "FF0001" (after the optional no-dash migration). Everything here handles
 * both, so the site works before and after that migration, and members who
 * were told the old dashed format can still sign in.
 */

/** Display form of a stored roll number: "FF-0001" -> "FF0001". */
export function formatRoll(roll: string): string {
  return roll.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * Candidate stored values for a roll number as typed at login. Accepts
 * FF0001, FF-0001, ff0001, " FF 0001 ", even just "1" — all resolve to the
 * same member. Returns [] for input with no usable roll number.
 */
export function rollLookupCandidates(input: string): string[] {
  const compact = formatRoll(input);
  if (!compact) return [];
  const match = compact.match(/^([A-Z]*)(\d+)$/);
  if (!match) return [compact];
  const prefix = match[1] || "FF";
  const digits = match[2].padStart(4, "0");
  return [`${prefix}${digits}`, `${prefix}-${digits}`];
}
