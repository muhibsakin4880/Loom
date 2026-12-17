import { DropItem, StoryFrame } from '../types/loom';

export type DropContentLayout =
  | 'text_only'
  | 'media_first'
  | 'text_with_media'
  | 'story_sequence';

/**
 * Single source of truth for Story detection. A Drop is a Story when it
 * declares the `story` media type OR carries a non-empty `storyFrames` array
 * (legacy / locally composed Drops may omit one of the two signals).
 */
export function isStoryDrop(drop: DropItem): boolean {
  return (
    drop.kind === 'story' ||
    drop.mediaType === 'story' ||
    (Array.isArray(drop.storyFrames) && drop.storyFrames.length > 0)
  );
}

export interface ResolvedDropContent {
  layout: DropContentLayout;
  mediaType: 'photo' | 'video' | 'reel' | 'story' | null;
  mediaUrl?: string;
  storyFrames: StoryFrame[];
  title?: string;
  bodyText?: string;
  caption?: string;
  estimatedTextLines: number;
  isShortText: boolean;
  isLongTextOnly: boolean;
  isLongTextWithMedia: boolean;
  isCaptionLong: boolean;
  durationSec: number;
  videoDurationSec: number;
  aspectRatio: number;
  hasTextNoteOnMedia: boolean;
  badgeLabel: 'PHOTO' | 'VIDEO' | 'REEL' | 'STORY' | 'POST' | 'STATUS';
}

const UPPERCASE_SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'at',
  'before',
  'for',
  'in',
  'of',
  'on',
  'or',
  'over',
  'the',
  'to',
  'with',
]);

const PRESERVE_ACRONYMS = new Set(['AM', 'PM', 'UI', 'UX', 'TV', 'CEO', 'AI']);

function formatLegacyHeadline(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  const isMostlyUpper =
    trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed);
  if (!isMostlyUpper) return trimmed;

  const words = trimmed.toLowerCase().split(/\s+/);
  return words
    .map((word, index) => {
      const upper = word.toUpperCase();
      if (PRESERVE_ACRONYMS.has(upper)) return upper;
      if (index > 0 && UPPERCASE_SMALL_WORDS.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function estimateTextLines(
  text?: string,
  charsPerLine = 33,
): number {
  if (!text) return 0;
  const normalized = text.trim();
  if (!normalized) return 0;

  const paragraphs = normalized.split('\n');
  let lines = 0;
  for (let i = 0; i < paragraphs.length; i += 1) {
    const para = paragraphs[i].trim();
    if (!para) {
      lines += 0.65;
    } else {
      lines += Math.max(1, Math.ceil(para.length / charsPerLine));
    }
  }
  return Math.ceil(lines);
}

/**
 * Normalizes unified + legacy DropItem shapes into one consistent structure
 * used identically across Home Feed, Collection Viewer, Reading Sheet, and Grids.
 */
export function resolveDropContent(drop: DropItem): ResolvedDropContent {
  const storyFrames = drop.storyFrames ?? [];
  const storySequence = isStoryDrop(drop) && storyFrames.length > 0;

  const mediaType: 'photo' | 'video' | 'reel' | 'story' | null = storySequence
    ? 'story'
    : drop.mediaType !== undefined
      ? drop.mediaType
      : drop.kind === 'story'
        ? 'story'
        : drop.kind === 'video'
          ? 'video'
          : drop.kind === 'reel'
            ? 'reel'
            : drop.kind === 'photo'
              ? 'photo'
              : null;

  if (storySequence) {
    const coverFrame = storyFrames[0];
    const coverMediaUrl =
      coverFrame.kind === 'photo' ? coverFrame.mediaUrl : undefined;
    const coverText = coverFrame.text?.trim();
    const firstPhotoUrl =
      coverMediaUrl ??
      storyFrames.find((f) => f.kind === 'photo' && Boolean(f.mediaUrl))?.mediaUrl;
    const totalDurationSec = Math.max(
      1,
      Math.round(
        storyFrames.reduce((sum, f) => sum + (f.durationMs ?? 5000), 0) / 1000,
      ),
    );

    return {
      layout: 'story_sequence',
      mediaType: 'story',
      mediaUrl: coverMediaUrl ?? (coverFrame.kind === 'photo' ? firstPhotoUrl : undefined),
      storyFrames,
      title: drop.title?.trim(),
      bodyText: coverFrame.kind === 'text' ? coverText : undefined,
      caption: coverFrame.kind === 'photo' ? coverText : undefined,
      estimatedTextLines: estimateTextLines(coverText, 32),
      isShortText: false,
      isLongTextOnly: false,
      isLongTextWithMedia: false,
      isCaptionLong: false,
      durationSec: totalDurationSec,
      videoDurationSec: totalDurationSec,
      aspectRatio: 9 / 16,
      hasTextNoteOnMedia: Boolean(coverText),
      badgeLabel: 'STORY',
    };
  }

  const mediaUrl = drop.mediaUrl ?? drop.imageUrl;
  const hasMedia = Boolean(mediaType && mediaType !== 'story' && mediaUrl);

  const rawText = (drop.text ?? (hasMedia ? undefined : drop.statement))?.trim();
  const bodyText = rawText && rawText.length > 0 ? rawText : undefined;

  const rawCaption = drop.caption?.trim();
  const caption = rawCaption && rawCaption.length > 0 ? rawCaption : undefined;

  const title = drop.title?.trim() || formatLegacyHeadline(drop.headline);

  const estimatedTextLines = estimateTextLines(bodyText, 32);
  const estimatedCaptionLines = estimateTextLines(caption, 34);

  let layout: DropContentLayout = 'text_only';
  if (hasMedia) {
    layout = bodyText || title ? 'text_with_media' : 'media_first';
  }

  const isShortText =
    layout === 'text_only' && estimatedTextLines <= 3 && !title;
  const isLongTextOnly = layout === 'text_only' && estimatedTextLines > 8;
  const isLongTextWithMedia =
    layout === 'text_with_media' && estimatedTextLines > 4;
  const isCaptionLong =
    layout === 'media_first' &&
    Boolean(caption) &&
    (estimatedCaptionLines > 2 || (caption?.length ?? 0) > 74);

  const resolvedDurationSec =
    drop.durationSec ??
    drop.videoDurationSec ??
    (mediaType === 'video' ? 84 : 10);

  const resolvedAspectRatio =
    drop.aspectRatio ??
    (mediaType === 'video' ? 16 / 9 : mediaType === 'reel' ? 9 / 16 : 4 / 5);

  const badgeLabel: ResolvedDropContent['badgeLabel'] =
    layout === 'media_first'
      ? mediaType === 'video'
        ? 'VIDEO'
        : mediaType === 'reel'
          ? 'REEL'
          : 'PHOTO'
      : layout === 'text_with_media'
        ? 'POST'
        : isLongTextOnly || Boolean(title)
          ? 'POST'
          : 'STATUS';

  return {
    layout,
    mediaType,
    mediaUrl,
    storyFrames,
    title,
    bodyText,
    caption,
    estimatedTextLines,
    isShortText,
    isLongTextOnly,
    isLongTextWithMedia,
    isCaptionLong,
    durationSec: resolvedDurationSec,
    videoDurationSec: resolvedDurationSec,
    aspectRatio: resolvedAspectRatio,
    hasTextNoteOnMedia:
      layout === 'text_with_media' ||
      (layout === 'media_first' && Boolean(caption)),
    badgeLabel,
  };
}
