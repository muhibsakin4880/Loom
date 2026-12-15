import { CtaChannel, PulseStatus, UserStreakState } from '../types/loom';

/** A Flash Loom enters its critical phase inside the final 15 minutes. */
export const FLASH_CRITICAL_THRESHOLD_MS = 15 * 60 * 1000;

/** The at-risk Drop streak warning appears inside the final 4 hours. */
export const STREAK_WARNING_THRESHOLD_MS = 4 * 60 * 60 * 1000;

export type FlashPhase = 'active' | 'critical' | 'expired';

type FlashLike = Pick<CtaChannel, 'isFlash' | 'expiresAt'> | null | undefined;

const pad2 = (value: number) => String(value).padStart(2, '0');

export function isFlashLoom(channel: FlashLike): boolean {
  return Boolean(channel?.isFlash && channel.expiresAt != null);
}

export function isFlashExpired(channel: FlashLike, now = Date.now()): boolean {
  if (!isFlashLoom(channel)) return false;
  return now >= (channel!.expiresAt as number);
}

export function getFlashRemainingMs(channel: FlashLike, now = Date.now()): number {
  if (!isFlashLoom(channel)) return Number.POSITIVE_INFINITY;
  return Math.max(0, (channel!.expiresAt as number) - now);
}

export function getFlashPhase(channel: FlashLike, now = Date.now()): FlashPhase {
  if (!isFlashLoom(channel)) return 'active';
  const remaining = getFlashRemainingMs(channel, now);
  if (remaining <= 0) return 'expired';
  if (remaining <= FLASH_CRITICAL_THRESHOLD_MS) return 'critical';
  return 'active';
}

/** `02:14:09` — always zero-padded for tabular, jitter-free digits. */
export function formatHms(totalMs: number): string {
  const total = Math.max(0, Math.floor(totalMs / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

/** `1h 40m` down to the final minute, then `0m 45s`. */
export function formatHm(totalMs: number): string {
  const total = Math.max(0, Math.floor(totalMs / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${pad2(seconds)}s`;
}

export function isStreakAtRisk(
  streak: UserStreakState | null | undefined,
  now = Date.now(),
): boolean {
  if (!streak) return false;
  if (streak.streakDays <= 0 || streak.hasDroppedToday) return false;
  return streak.streakExpiresAt - now <= STREAK_WARNING_THRESHOLD_MS;
}

export function getStreakRemainingMs(
  streak: UserStreakState | null | undefined,
  now = Date.now(),
): number {
  if (!streak) return 0;
  return Math.max(0, streak.streakExpiresAt - now);
}

export function isPulseCooling(channel: CtaChannel | null | undefined): boolean {
  return channel?.pulseStatus === 'cooling';
}

export function pulseLabel(status: PulseStatus | undefined): string {
  if (status === 'hot') return 'Live Pulse · Trending';
  if (status === 'cooling') return 'Pulse Cooling';
  return 'Live Pulse · Steady';
}

/* -------------------------------------------------------------------------- */
/* Unified Loom limit state — one source of truth for every closed/scarcity UI */
/* -------------------------------------------------------------------------- */

type LimitLike =
  | Pick<CtaChannel, 'isFlash' | 'expiresAt' | 'maxDrops' | 'baseDropsCount'>
  | null
  | undefined;

export interface LoomLimitState {
  /** Accurate live total; `baseDropsCount` is incremented on every publish. */
  currentDropsCount: number;
  isTimeExpired: boolean;
  isCapReached: boolean;
  isClosed: boolean;
  spotsLeft: number | null;
  isScarcityCritical: boolean;
}

/**
 * The single shared helper for Flash windows and Drop Caps. Whichever limit
 * hits first immediately closes the Loom to new Drops.
 */
export function getLoomLimitState(
  loom: LimitLike,
  now = Date.now(),
): LoomLimitState {
  const currentDropsCount = loom?.baseDropsCount ?? 0;
  const maxDrops = loom?.maxDrops ?? null;
  const isTimeExpired = loom?.expiresAt != null && now >= loom.expiresAt;
  const isCapReached = maxDrops != null && currentDropsCount >= maxDrops;
  const isClosed = isTimeExpired || isCapReached;
  const spotsLeft =
    maxDrops != null ? Math.max(0, maxDrops - currentDropsCount) : null;
  const isScarcityCritical =
    spotsLeft != null &&
    spotsLeft > 0 &&
    maxDrops != null &&
    (spotsLeft <= 3 || spotsLeft / maxDrops <= 0.2);

  return {
    currentDropsCount,
    isTimeExpired,
    isCapReached,
    isClosed,
    spotsLeft,
    isScarcityCritical,
  };
}

/** Short label for a locked `+ Drop` pill: 🔒 Window Closed / 🔒 Loom Full. */
export function getClosedPillLabel(loom: LimitLike): string {
  const state = getLoomLimitState(loom);
  return state.isTimeExpired ? 'Window Closed' : 'Loom Full';
}

/** Calm, non-alarmist toast copy for a locked Loom. */
export function getClosedToastMessage(loom: LimitLike): string {
  const state = getLoomLimitState(loom);
  if (state.isTimeExpired) {
    return 'This Flash Loom closed — browse the archive.';
  }
  if (state.isCapReached) {
    return 'This Loom reached its drop limit — browse the archive.';
  }
  return 'This Loom is closed — browse the archive.';
}
