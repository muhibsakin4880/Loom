export type FeedTab = 'trending' | 'fresh' | 'tuned_in';

export type AppTab = 'home' | 'discover' | 'create' | 'profile';

export type FormatRule = 'Photo' | 'Reel' | 'Text Status' | 'Story Text' | 'Mixed';

export type DropKind = 'photo' | 'video' | 'reel' | 'text_status' | 'story_text';

export type MediaPickerKind = 'photo' | 'video' | 'reel';

export type CtaCategory = 'Trending' | 'Fun' | 'Lifestyle' | 'Opinion' | 'City';

export type DropAccessMode = 'everyone' | 'followers' | 'selected';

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
  mediaType?: 'photo' | 'video' | 'reel' | null;
  mediaUrl?: string;
  durationSec?: number;
  aspectRatio?: number;
  // Legacy / existing capture fields (kept backward-compatible for Steps 2–3)
  imageUrl?: string;
  videoDurationSec?: number;
  // Ambient dark gradient backdrop
  backdropGradient: readonly [string, string, string];
  // Legacy Text Status & Story Text fields
  statement?: string;
  moodPill?: string;
  headline?: string;
  readTimeLabel?: string;
}

export interface CtaChannel {
  id: string;
  title: string;
  instruction?: string;
  category?: CtaCategory;
  architectHandle: string;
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
  | { type: 'tune_in'; channel: CtaChannel };

export interface MockCaptureOption {
  id: string;
  label: string;
  imageUrl: string;
  durationSec?: number;
  aspectRatio?: number;
  backdropGradient: readonly [string, string, string];
}
