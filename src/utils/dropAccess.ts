import { CtaChannel, DropAccessMode } from '../types/loom';
import { getLoomLimitState } from './urgency';

export type DropAccessEligibility =
  | 'eligible'
  | 'followers_required'
  | 'invite_only';

export interface CanCurrentUserDropParams {
  channel: CtaChannel;
  currentUserHandle: string | null;
  followedCreators: readonly string[];
  /** Optional pre-computed closed/full state (avoids duplicate limit checks). */
  isClosed?: boolean;
  /** Optional central closed-loom ID list for synchronous expiry parity. */
  closedLoomIds?: readonly string[];
  now?: number;
}

function normalizeHandle(handle: string | null | undefined): string | null {
  if (!handle) return null;
  const trimmed = handle.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : null;
}

export function getChannelDropAccess(channel: CtaChannel): DropAccessMode {
  return channel.dropAccess ?? 'everyone';
}

export function canUserDropIntoLoom(
  channel: CtaChannel,
  currentUserHandle: string | null,
  followedCreators: readonly string[],
): boolean {
  const access = getChannelDropAccess(channel);
  if (access === 'everyone') {
    return true;
  }

  const normalizedUser = normalizeHandle(currentUserHandle);
  if (!normalizedUser) {
    return false;
  }

  const normalizedArchitect = normalizeHandle(channel.architectHandle);
  if (normalizedArchitect && normalizedUser === normalizedArchitect) {
    return true;
  }

  if (access === 'followers') {
    return Boolean(
      normalizedArchitect &&
        followedCreators.some((h) => normalizeHandle(h) === normalizedArchitect),
    );
  }

  // 'selected' (Invite Only), 'following' (People I follow), or any restricted tier:
  // fail closed unless the signed-in user is explicitly in allowedDroppers.
  return (channel.allowedDroppers ?? []).some(
    (h) => normalizeHandle(h) === normalizedUser,
  );
}

/**
 * Single shared permission helper controlling whether the current user may drop
 * into a Loom (used by Home Feed Quick Drop `+`, CTA Grid Destination, and drop handlers).
 * - Closed (time expired) or Full (cap reached) -> false.
 * - Everyone / Open -> true (including Guests so tapping triggers JIT Auth).
 * - Invite Only ('selected') / People I follow ('following') -> true ONLY if
 *   signed in AND Architect or explicitly invited in `allowedDroppers`.
 * - Followers ('followers') -> true ONLY if signed in AND Architect or follows Architect.
 */
export function canCurrentUserDrop({
  channel,
  currentUserHandle,
  followedCreators,
  isClosed,
  closedLoomIds,
  now,
}: CanCurrentUserDropParams): boolean {
  const windowClosed =
    isClosed ??
    (getLoomLimitState(channel, now).isClosed ||
      closedLoomIds?.includes(channel.id) === true);
  if (windowClosed) {
    return false;
  }

  return canUserDropIntoLoom(channel, currentUserHandle, followedCreators);
}

export function getDropAccessRestrictionReason(
  channel: CtaChannel,
  currentUserHandle: string | null,
  followedCreators: readonly string[],
): DropAccessEligibility {
  if (canUserDropIntoLoom(channel, currentUserHandle, followedCreators)) {
    return 'eligible';
  }
  return getChannelDropAccess(channel) === 'followers'
    ? 'followers_required'
    : 'invite_only';
}

export function formatDropAccessSelectorLabel(
  access: DropAccessMode,
  allowedCount = 0,
): string {
  if (access === 'everyone') return 'Everyone';
  if (access === 'followers') return 'Followers only';
  if (access === 'following') return 'People I follow';
  return allowedCount > 0 ? `Selected (${allowedCount})` : 'Selected followers';
}

export function formatDropAccessPreviewTag(
  access: DropAccessMode,
): string | null {
  if (access === 'everyone') return null;
  if (access === 'followers') return 'Followers only';
  if (access === 'following') return 'People I follow';
  return 'Invite only';
}

export function formatProfileAccessLabel(channel: CtaChannel): string | null {
  const access = getChannelDropAccess(channel);
  if (access === 'everyone') return null;
  if (access === 'followers') return 'Followers only';
  if (access === 'following') return 'People I follow';
  const count = channel.allowedDroppers?.length ?? 0;
  return count > 0 ? `Invite only · ${count} selected` : 'Invite only';
}
