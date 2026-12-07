import { CtaChannel, DropAccessMode } from '../types/loom';

export type DropAccessEligibility =
  | 'eligible'
  | 'followers_required'
  | 'invite_only';

export function getChannelDropAccess(channel: CtaChannel): DropAccessMode {
  return channel.dropAccess ?? 'everyone';
}

export function canUserDropIntoLoom(
  channel: CtaChannel,
  currentUserHandle: string | null,
  followedCreators: string[],
): boolean {
  if (currentUserHandle && channel.architectHandle === currentUserHandle) {
    return true;
  }

  const access = getChannelDropAccess(channel);
  if (access === 'everyone') {
    return true;
  }

  if (access === 'followers') {
    return (
      Boolean(currentUserHandle) &&
      followedCreators.includes(channel.architectHandle)
    );
  }

  return (
    currentUserHandle !== null &&
    (channel.allowedDroppers ?? []).includes(currentUserHandle)
  );
}

export function getDropAccessRestrictionReason(
  channel: CtaChannel,
  currentUserHandle: string | null,
  followedCreators: string[],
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
  return allowedCount > 0 ? `Selected (${allowedCount})` : 'Selected followers';
}

export function formatDropAccessPreviewTag(
  access: DropAccessMode,
): string | null {
  if (access === 'everyone') return null;
  return access === 'followers' ? 'Followers only' : 'Invite only';
}

export function formatProfileAccessLabel(channel: CtaChannel): string | null {
  const access = getChannelDropAccess(channel);
  if (access === 'everyone') return null;
  if (access === 'followers') return 'Followers only';
  const count = channel.allowedDroppers?.length ?? 0;
  return count > 0 ? `Invite only · ${count} selected` : 'Invite only';
}
