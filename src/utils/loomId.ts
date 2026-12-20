import { CtaChannel } from '../types/loom';

export function isEightDigitNumericId(value: string): boolean {
  return /^[1-9]\d{7}$/.test(value.trim());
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
