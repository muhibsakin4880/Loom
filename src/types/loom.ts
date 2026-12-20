export type FeedTab = 'trending' | 'fresh' | 'tuned_in';

export type AppTab = 'home' | 'discover' | 'create' | 'pulse' | 'profile';

export type PulseFilter = 'all' | 'urgent' | 'looms' | 'social';

export type PulseNotificationKind =
  | 'spark_batch'
  | 'comment_text'
  | 'comment_photo'
  | 'comment_gif'
  | 'loom_activity'
  | 'follow';

export interface PulseNotification {
  id: string;
  kind: PulseNotificationKind;
  category: 'social' | 'looms';
  bucket: 'today' | 'earlier';
  actorHandles: string[];
  leadLabel: string;
  bodyLabel: string;
  channelId?: string;
  dropId?: string;
  commentPreview?: string;
  timeAgo: string;
  isRead: boolean;
}

export type FormatRule = 'Photo' | 'Reel' | 'Text Status' | 'Story Text' | 'Mixed';

export type DropKind =
  | 'photo'
  | 'video'
  | 'reel'
  | 'story'
  | 'text_status'
  | 'story_text';

export type MediaPickerKind = 'photo' | 'video' | 'reel' | 'story';

export interface StoryFrame {
  id: string;
  kind: 'photo' | 'text';
  mediaUrl?: string;
  text?: string;
  durationMs?: number;
}

export type CtaCategory = 'Trending' | 'Fun' | 'Lifestyle' | 'Opinion' | 'City';

export type DropAccessMode = 'everyone' | 'followers' | 'following' | 'selected';

export type DefaultDropAccessSetting = 'everyone' | 'followers' | 'following';

export type DefaultCommentsSetting = 'everyone' | 'followers' | 'off';

export type AutoplaySetting = 'always' | 'wifi' | 'off';

export interface UserSettings {
  defaultDropAccess: DefaultDropAccessSetting;
  defaultComments: DefaultCommentsSetting;
  showStreakOnProfile: boolean;
  urgencyAlerts: {
    streakAtRisk: boolean;
    flashClosing: boolean;
    pulseCooling: boolean;
  };
  socialNotifications: {
    sparks: boolean;
    comments: boolean;
    tunedInDrops: boolean;
    newFollowers: boolean;
  };
  quietHoursEnabled: boolean;
  quietHoursLabel: string;
  startMuted: boolean;
  autoplayMode: AutoplaySetting;
  hapticsEnabled: boolean;
  blockedHandles: string[];
  hiddenLoomIds: string[];
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  defaultDropAccess: 'everyone',
  defaultComments: 'everyone',
  showStreakOnProfile: true,
  urgencyAlerts: {
    streakAtRisk: true,
    flashClosing: true,
    pulseCooling: true,
  },
  socialNotifications: {
    sparks: true,
    comments: true,
    tunedInDrops: true,
    newFollowers: true,
  },
  quietHoursEnabled: false,
  quietHoursLabel: '11:00 PM – 8:00 AM',
  startMuted: true,
  autoplayMode: 'always',
  hapticsEnabled: true,
  blockedHandles: ['@kenji.cuts'],
  hiddenLoomIds: ['cta-studio'],
};

export type CommentMediaType = 'photo' | 'gif' | null;

/** Architect Pressure pulse state on a Loom owned by the current user. */
export type PulseStatus = 'hot' | 'steady' | 'cooling';

/** Hard-streak state for the signed-in Architect. Real stakes on expiration. */
export interface UserStreakState {
  streakDays: number;
  hasDroppedToday: boolean;
  streakExpiresAt: number;
}

/** One flat, plain comment. No nesting, no branches, no view stack. */
export interface DropComment {
  id: string;
  authorHandle: string;
  authorName: string;
  authorAvatar: string;
  text?: string;
  mediaType?: CommentMediaType;
  mediaUrl?: string;
  sparksCount: number;
  isSparked?: boolean;
  createdAt: string;
}

/** Unpublished comment draft (text and/or one staged attachment). */
export interface CommentDraft {
  text?: string;
  mediaType?: CommentMediaType;
  mediaUrl?: string;
}

export type DiscoverTabFilter = 'all' | 'looms' | 'creators';

export type DiscoverCatalogueSectionKey =
  | 'creators_to_follow'
  | 'looms_you_may_like'
  | 'similar_creators'
  | 'similar_looms';

export interface DropAuthor {
  handle: string;
  initials: string;
  avatarColor: string;
  city: string;
}

export interface DropItem {
  id: string;
  kind: DropKind;
  author: DropAuthor;
  timeAgo: string;
  sparks: number;
  views?: number;
  // Unified content model (text, media, or both)
  text?: string;
  title?: string;
  caption?: string;
  mediaType?: 'photo' | 'video' | 'reel' | 'story' | null;
  mediaUrl?: string;
  storyFrames?: StoryFrame[];
  durationSec?: number;
  aspectRatio?: number;
  // Legacy / existing capture fields (kept backward-compatible)
  imageUrl?: string;
  videoDurationSec?: number;
  // Ambient dark gradient backdrop
  backdropGradient: readonly [string, string, string];
  // Legacy Text Status & Story Text fields
  statement?: string;
  moodPill?: string;
  headline?: string;
  readTimeLabel?: string;
  // Plain comments (flat, text / photo / GIF)
  comments?: DropComment[];
  /** Comment access rule stamped from userSettings.defaultComments on creation. */
  commentAccess?: DefaultCommentsSetting;
}

export interface CtaChannel {
  id: string;
  /** Platform-generated immutable 8-digit purely numeric ID (10000000–99999999). */
  numericId: string;
  title: string;
  instruction?: string;
  category?: CtaCategory;
  architectHandle: string;
  /** Flash Loom: a hard countdown window. Drops lock the instant `expiresAt` passes. */
  isFlash?: boolean;
  /** Unix timestamp (ms) when the window closes; `null` for evergreen Looms. */
  expiresAt?: number | null;
  /** Architect Pressure pulse — only meaningful on Looms owned by the current user. */
  pulseStatus?: PulseStatus;
  /** Last time the Architect contributed (Drop / comment / share) to this Loom. */
  lastContributionAt?: number;
  /** Hard Drop Cap / limited slots. `null` or `undefined` means unlimited. */
  maxDrops?: number | null;
  /** Controls who may upload Drops; viewing, Sparking, Sharing, and Tuning In remain public. */
  dropAccess?: DropAccessMode;
  /** Whitelisted @handles when dropAccess === 'selected'. */
  allowedDroppers?: string[];
  /** The Architect's Seed Drop #1 format only — never a restriction on replies. */
  formatRule: FormatRule;
  baseDropsCount: number;
  baseViewsCount?: number;
  tunedInCount: number;
  totalDropsLabel: string;
  heroActionLabel: string;
  baseMomentumCount: number;
  momentumText: string;
  trendingRank: number;
  freshRank: number;
  drops: DropItem[];
}

export interface LoomUser {
  handle: string;
  displayName?: string;
  tagline?: string;
  baseFollowersCount?: number;
  initials: string;
  avatarColor: string;
  city: string;
  authMethod: 'google' | 'phone';
}

export type PendingAuthAction =
  | { type: 'drop'; channel: CtaChannel; initialMediaPicker?: MediaPickerKind | null }
  | { type: 'spark'; channel: CtaChannel; dropId: string }
  | { type: 'create'; prefillTitle?: string }
  | { type: 'profile' }
  | { type: 'follow'; creatorHandle: string }
  | { type: 'follow_to_drop'; creatorHandle: string; channel: CtaChannel }
  | { type: 'tune_in'; channel: CtaChannel }
  | {
      type: 'comment';
      channelId: string;
      dropId: string;
      draft: CommentDraft;
    }
  | { type: 'spark_comment'; channelId: string; dropId: string; commentId: string };

export interface MockCaptureOption {
  id: string;
  label: string;
  imageUrl: string;
  durationSec?: number;
  aspectRatio?: number;
  backdropGradient: readonly [string, string, string];
}
