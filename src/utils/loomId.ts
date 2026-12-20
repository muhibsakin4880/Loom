import { CtaChannel } from '../types/loom';

export function isEightDigitNumericId(value: string): boolean {
  return /^[1-9]\d{7}$/.test(value.trim());
}

/**
 * Extracts raw digits when a user types a plain numeric Loom ID ("21212564")
 * or an optional `LID`-prefixed query ("LID 21212564", "lid21212564"),
 * returning null for non-numeric queries or bare "lid" with no digits.
 */
export function extractNumericLoomSearchQuery(rawQuery: string): string | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    return trimmed;
  }
  const lidPrefixed = trimmed.match(/^lid\s*(\d+)$/i);
  return lidPrefixed ? lidPrefixed[1] : null;
}

/**
 * Generates an immutable, unique 8-digit numeric Loom ID between
 * 10000000 and 99999999 (digits only, zero leading zeros or symbols)
 * while guaranteeing zero collisions against existing Looms in state.
 */
export function generateUniqueLoomId(
  existingChannels: ReadonlyArray<Pick<CtaChannel, 'numericId'>> = [],
): string {
  const used = new Set(
    existingChannels
      .map((ch) => ch.numericId)
      .filter((id): id is string => Boolean(id)),
  );

  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const candidate = Math.floor(10000000 + Math.random() * 90000000).toString();
    if (!used.has(candidate)) {
      return candidate;
    }
  }

  for (let n = 10000000; n <= 99999999; n += 1) {
    const candidate = n.toString();
    if (!used.has(candidate)) {
      return candidate;
    }
  }

  return Math.floor(10000000 + Math.random() * 90000000).toString();
}
