import { DropItem } from '../types/loom';

export type DropContentLayout = 'text_only' | 'media_first' | 'text_with_media';

export interface ResolvedDropContent {
  layout: DropContentLayout;
  mediaType: 'photo' | 'video' | 'reel' | null;
  mediaUrl?: string;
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
  badgeLabel: 'PHOTO' | 'VIDEO' | 'REEL' | 'POST' | 'STATUS';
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
  const mediaType: 'photo' | 'video' | 'reel' | null =
    drop.mediaType !== undefined
      ? drop.mediaType
      : drop.kind === 'video'
        ? 'video'
        : drop.kind === 'reel'
          ? 'reel'
          : drop.kind === 'photo'
            ? 'photo'
            : null;

  const mediaUrl = drop.mediaUrl ?? drop.imageUrl;
  const hasMedia = Boolean(mediaType && mediaUrl);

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
    (mediaType === 'video' ? 16 / 9 : mediaType === 'reel' ? 9 / 16 : 4 / 3);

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
