import { Image, ImageLoadEvent, Platform } from 'react-native';

/** Minimum aspect ratio allowed for feed media height clamping (4:5 portrait). */
export const MAX_FEED_PORTRAIT_RATIO = 4 / 5;
export const DEFAULT_PHOTO_FALLBACK_RATIO = 4 / 5;
export const DEFAULT_VIDEO_FALLBACK_RATIO = 16 / 9;

const MIN_VALID_RATIO = 0.2;
const MAX_VALID_RATIO = 5.0;

const aspectRatioCache = new Map<string, number>();
const inflightProbes = new Map<string, Array<(ratio: number) => void>>();

function sanitizeRatio(width?: number, height?: number): number | null {
  if (
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  const raw = width / height;
  if (!Number.isFinite(raw)) return null;
  return Math.max(MIN_VALID_RATIO, Math.min(MAX_VALID_RATIO, raw));
}

export function getCachedAspectRatio(uri?: string | null): number | null {
  if (!uri) return null;
  return aspectRatioCache.get(uri) ?? null;
}

export function cacheAspectRatio(uri: string, ratio: number): void {
  if (!uri || !Number.isFinite(ratio)) return;
  const clamped = Math.max(MIN_VALID_RATIO, Math.min(MAX_VALID_RATIO, ratio));
  aspectRatioCache.set(uri, clamped);
}

/**
 * Extracts natural `width / height` from an `<Image onLoad>` event on both
 * React Native (iOS/Android) and React Native Web.
 */
export function extractImageLoadAspectRatio(
  event: ImageLoadEvent,
  uri?: string | null,
): number | null {
  const native = (event as unknown as {
    nativeEvent?: {
      source?: { width?: number; height?: number };
      target?: { naturalWidth?: number; naturalHeight?: number };
    };
  })?.nativeEvent;
  const fromSource = sanitizeRatio(native?.source?.width, native?.source?.height);
  if (fromSource !== null) {
    if (uri) cacheAspectRatio(uri, fromSource);
    return fromSource;
  }
  if (Platform.OS === 'web') {
    const webTarget = (
      event as unknown as {
        currentTarget?: { naturalWidth?: number; naturalHeight?: number };
        target?: { naturalWidth?: number; naturalHeight?: number };
      }
    );
    const fromTarget =
      sanitizeRatio(native?.target?.naturalWidth, native?.target?.naturalHeight) ??
      sanitizeRatio(webTarget?.target?.naturalWidth, webTarget?.target?.naturalHeight) ??
      sanitizeRatio(
        webTarget?.currentTarget?.naturalWidth,
        webTarget?.currentTarget?.naturalHeight,
      );
    if (fromTarget !== null) {
      if (uri) cacheAspectRatio(uri, fromTarget);
      return fromTarget;
    }
  }
  return null;
}

/**
 * Resolves a remote/local image's natural aspect ratio and deduplicates
 * concurrent probes for the same URI. Returns a cancel function.
 */
export function probeImageAspectRatio(
  uri: string | undefined | null,
  onResolve: (ratio: number) => void,
): () => void {
  if (!uri) return () => {};
  const cached = aspectRatioCache.get(uri);
  if (cached !== undefined) {
    onResolve(cached);
    return () => {};
  }

  let cancelled = false;
  const wrapped = (ratio: number) => {
    if (!cancelled) onResolve(ratio);
  };

  const existing = inflightProbes.get(uri);
  if (existing) {
    existing.push(wrapped);
    return () => {
      cancelled = true;
    };
  }

  const listeners = [wrapped];
  inflightProbes.set(uri, listeners);

  const settle = (ratio: number | null) => {
    inflightProbes.delete(uri);
    if (ratio === null) return;
    aspectRatioCache.set(uri, ratio);
    for (const fn of listeners) {
      fn(ratio);
    }
  };

  try {
    Image.getSize(
      uri,
      (w, h) => settle(sanitizeRatio(w, h)),
      () => settle(null),
    );
  } catch {
    settle(null);
  }

  return () => {
    cancelled = true;
  };
}

export interface FeedMediaBox {
  width: number;
  height: number;
  isHeightClamped: boolean;
}

/**
 * Computes exact Facebook-style feed media dimensions:
 * - Full `containerWidth` whenever natural height fits within `maxHeight` and `4:5`.
 * - If taller than `4:5` or `maxHeight`, clamps height cleanly and preserves true ratio
 *   so `contain` renders 100% of the frame with zero side-cropping or upscaling distortion.
 */
export function computeFeedMediaBox(
  containerWidth: number,
  maxHeight: number,
  aspectRatio: number,
): FeedMediaBox {
  const safeW = Math.max(120, Math.round(containerWidth));
  const portraitCapH = Math.round(safeW / MAX_FEED_PORTRAIT_RATIO);
  const safeMaxH = Math.max(120, Math.min(Math.round(maxHeight), portraitCapH));
  const safeRatio =
    Number.isFinite(aspectRatio) && aspectRatio >= MIN_VALID_RATIO
      ? Math.min(MAX_VALID_RATIO, aspectRatio)
      : DEFAULT_PHOTO_FALLBACK_RATIO;

  const naturalH = Math.round(safeW / safeRatio);
  if (naturalH <= safeMaxH) {
    return { width: safeW, height: naturalH, isHeightClamped: false };
  }

  const clampedW = Math.min(safeW, Math.round(safeMaxH * safeRatio));
  return { width: clampedW, height: safeMaxH, isHeightClamped: true };
}
