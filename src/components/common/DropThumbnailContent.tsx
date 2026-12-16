import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { DropItem } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { formatDurationMMSS } from '../../utils/format';
import { resolveDropContent } from '../../utils/dropContent';
import {
  CameraIcon,
  LandscapeVideoIcon,
  PlayBadgeIcon,
  StoryFramesIcon,
  TextCardIcon,
} from '../icons/LoomIcons';

interface DropThumbnailContentProps {
  drop?: DropItem;
  variant: 'spotlight' | 'grid' | 'mini' | 'banner';
  reelBadgePosition?: 'top-left' | 'top-right' | 'none';
  showReelCenterPlay?: boolean;
  /** Shows a tiny corner note icon when an attached photo/reel accompanies text writing. */
  showTextNoteBadge?: boolean;
  fallbackTitle?: string;
}

const DEFAULT_OBSIDIAN_GRADIENT: readonly [string, string, string] = [
  '#141418',
  '#111115',
  '#09090B',
];

/**
 * Shared format-aware thumbnail renderer used by Discover Spotlight/Grid cards,
 * CTA Grid Destination tiles, Profile My Looms thumbnails, and Profile My Drops tiles.
 */
export const DropThumbnailContent: React.FC<DropThumbnailContentProps> = React.memo(({
  drop,
  variant,
  reelBadgePosition = 'top-left',
  showReelCenterPlay = false,
  showTextNoteBadge = false,
  fallbackTitle,
}) => {
  const [imageFailed, setImageFailed] = useState(false);

  const resolved = drop ? resolveDropContent(drop) : null;
  const mediaUrl = resolved?.mediaUrl;

  useEffect(() => {
    setImageFailed(false);
  }, [mediaUrl]);

  const mediaType = resolved?.mediaType ?? null;
  const isStory = mediaType === 'story' && (resolved?.storyFrames.length ?? 0) > 0;
  // Story Drops resolve to their own layout. Keep their cover handling separate
  // from generic text Drops so a text-cover Story never renders as a blank tile.
  const isStorySequence = resolved?.layout === 'story_sequence';
  const storyCoverFrame = isStorySequence ? resolved?.storyFrames[0] : undefined;
  const storyCoverUrl =
    storyCoverFrame?.kind === 'photo' ? storyCoverFrame.mediaUrl : undefined;
  const isStoryTextCover = isStorySequence && !storyCoverUrl;
  const isTextOnly = !mediaType || !mediaUrl;
  const durationLabel = formatDurationMMSS(resolved?.durationSec ?? 10);
  const hasImage = Boolean(mediaType && mediaUrl && !imageFailed);
  const gradientColors =
    isTextOnly || !drop
      ? DEFAULT_OBSIDIAN_GRADIENT
      : drop.backdropGradient;
  const displayExcerpt =
    resolved?.bodyText ?? resolved?.caption ?? fallbackTitle ?? '';

  if (variant === 'mini') {
    return (
      <View style={styles.fill}>
        <LinearGradient colors={gradientColors} style={StyleSheet.absoluteFill} />

        {hasImage && mediaUrl ? (
          <>
            <Image
              source={{ uri: mediaUrl }}
              style={styles.fill}
              resizeMode="cover"
              onError={() => setImageFailed(true)}
            />
            <LinearGradient
              colors={['rgba(9, 9, 11, 0.10)', 'rgba(9, 9, 11, 0.45)']}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}

        {(mediaType === 'reel' || mediaType === 'video') && (
          <View style={styles.miniPlayCenter}>
            <View style={styles.miniPlayCircle}>
              {mediaType === 'video' ? (
                <LandscapeVideoIcon size={11} color={COLORS.coralGlow} />
              ) : (
                <PlayBadgeIcon size={10} color={COLORS.white} />
              )}
            </View>
          </View>
        )}

        {mediaType === 'photo' && !hasImage && (
          <View style={styles.miniPlayCenter}>
            <CameraIcon size={16} color={COLORS.zincLight} />
          </View>
        )}

        {isTextOnly && (
          <View style={styles.miniTextWrap}>
            {resolved?.title && (
              <Text style={styles.miniTitle} numberOfLines={1}>
                {resolved.title}
              </Text>
            )}
            <Text style={styles.miniBodyQuote} numberOfLines={3}>
              {displayExcerpt}
            </Text>
          </View>
        )}
      </View>
    );
  }

  if (variant === 'spotlight') {
    return (
      <View style={styles.fill}>
        <LinearGradient colors={gradientColors} style={StyleSheet.absoluteFill} />

        {hasImage && mediaUrl && (
          <Image
            source={{ uri: mediaUrl }}
            style={styles.fill}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        )}

        {isTextOnly && displayExcerpt.length > 0 && (
          <View style={styles.spotlightAmbientWrap}>
            <Text style={styles.spotlightAmbientQuote} numberOfLines={3}>
              {displayExcerpt}
            </Text>
          </View>
        )}

        <LinearGradient
          colors={[
            'rgba(9, 9, 11, 0.45)',
            'rgba(9, 9, 11, 0.72)',
            'rgba(9, 9, 11, 0.94)',
          ]}
          locations={[0, 0.48, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }

  if (variant === 'banner') {
    return (
      <View style={styles.fill}>
        <LinearGradient colors={gradientColors} style={StyleSheet.absoluteFill} />

        {hasImage && mediaUrl && (
          <Image
            source={{ uri: mediaUrl }}
            style={styles.fill}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        )}

        {isTextOnly && displayExcerpt.length > 0 && (
          <View style={styles.bannerAmbientWrap}>
            <Text style={styles.bannerAmbientQuote} numberOfLines={3}>
              {displayExcerpt}
            </Text>
          </View>
        )}

        <LinearGradient
          colors={[
            'rgba(9, 9, 11, 0.95)',
            'rgba(9, 9, 11, 0.78)',
            'rgba(9, 9, 11, 0.42)',
          ]}
          locations={[0, 0.56, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={['rgba(9, 9, 11, 0.14)', 'rgba(9, 9, 11, 0.68)']}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }

  // 'grid' variant (CTA Grid Destination tiles, Discover cards, & Profile My Drops tiles)
  return (
    <View
      style={[
        styles.fill,
        (isTextOnly || isStorySequence) && styles.gridObsidianBase,
      ]}
    >
      {!isTextOnly && (
        <LinearGradient colors={gradientColors} style={StyleSheet.absoluteFill} />
      )}

      {hasImage && mediaUrl && (
        <Image
          source={{ uri: mediaUrl }}
          style={styles.fill}
          resizeMode="cover"
          onError={() => setImageFailed(true)}
        />
      )}

      {(mediaType === 'photo' ||
        (isStorySequence && Boolean(storyCoverUrl))) &&
        !hasImage && (
          <View style={styles.gridFallbackWrap}>
            <View style={styles.gridFallbackRing}>
              <CameraIcon size={18} color={COLORS.zincLight} />
            </View>
          </View>
        )}

      {/* Dedicated Deep Obsidian editorial preview for text-cover Story Drops */}
      {isStoryTextCover && (
        <View style={styles.gridStoryTextWrap}>
          <Text style={styles.gridStoryText} numberOfLines={4}>
            {resolved?.bodyText?.trim() || fallbackTitle || ''}
          </Text>
        </View>
      )}

      {/* Clean Frameless Dark Obsidian Text Tile (NO red bar, NO card-in-card box) */}
      {isTextOnly && !isStorySequence && (
        <View style={styles.gridTextWrap}>
          {resolved?.title && (
            <Text style={styles.gridNaturalTitle} numberOfLines={2}>
              {resolved.title}
            </Text>
          )}
          {displayExcerpt.length > 0 && (
            <Text
              style={styles.gridExcerptText}
              numberOfLines={resolved?.title ? 3 : 5}
            >
              {displayExcerpt}
            </Text>
          )}
        </View>
      )}

      {/* Bottom readability scrim (subtle on text-only cards, cinematic on media) */}
      <LinearGradient
        colors={
          isTextOnly
            ? [
                'rgba(20, 20, 24, 0)',
                'rgba(14, 14, 18, 0.45)',
                'rgba(9, 9, 11, 0.92)',
              ]
            : [
                'rgba(9, 9, 11, 0.20)',
                'rgba(9, 9, 11, 0.24)',
                'rgba(9, 9, 11, 0.94)',
              ]
        }
        locations={[0, 0.46, 1]}
        style={StyleSheet.absoluteFill}
      />

      {(mediaType === 'reel' || mediaType === 'video') && showReelCenterPlay && (
        <View style={styles.gridReelCenterPlayWrap} pointerEvents="none">
          <View style={styles.gridReelCenterPlayCircle}>
            {mediaType === 'video' ? (
              <LandscapeVideoIcon size={14} color={COLORS.white} />
            ) : (
              <PlayBadgeIcon size={13} color={COLORS.white} />
            )}
          </View>
        </View>
      )}

      {/* Corner Text-Note Indicator on Text + Attached Media tiles */}
      {showTextNoteBadge && resolved?.layout === 'text_with_media' && (
        <View style={styles.gridNoteBadge} pointerEvents="none">
          <TextCardIcon size={10.5} color={COLORS.white} />
        </View>
      )}

      {mediaType === 'reel' && reelBadgePosition !== 'none' && (
        <View
          style={[
            styles.gridReelBadge,
            reelBadgePosition === 'top-right'
              ? styles.gridReelTopRight
              : styles.gridReelTopLeft,
          ]}
        >
          <PlayBadgeIcon size={9} color={COLORS.white} />
          <Text style={styles.gridReelText}>{durationLabel}</Text>
        </View>
      )}

      {mediaType === 'video' && reelBadgePosition !== 'none' && (
        <View
          style={[
            styles.gridVideoBadge,
            reelBadgePosition === 'top-right'
              ? styles.gridReelTopRight
              : styles.gridReelTopLeft,
          ]}
        >
          <LandscapeVideoIcon size={10.5} color={COLORS.coralGlow} />
          <Text style={styles.gridVideoText}>VIDEO · {durationLabel}</Text>
        </View>
      )}

      {isStory && reelBadgePosition !== 'none' && (
        <View style={[styles.gridStoryBadge, styles.gridReelTopRight]}>
          <StoryFramesIcon size={10.5} color={COLORS.coralGlow} />
          <Text style={styles.gridReelText}>
            {resolved?.storyFrames.length}
          </Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gridObsidianBase: {
    backgroundColor: '#141418',
  },
  // Mini thumbnail ('mini')
  miniPlayCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPlayCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(18, 18, 22, 0.80)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 1.5,
  },
  miniTextWrap: {
    flex: 1,
    padding: 6,
    justifyContent: 'center',
    gap: 2,
    overflow: 'hidden',
  },
  miniTitle: {
    fontFamily: FONTS.bold,
    fontSize: 8,
    lineHeight: 10,
    color: COLORS.white,
  },
  miniBodyQuote: {
    fontFamily: FONTS.medium,
    fontSize: 8,
    lineHeight: 10.5,
    color: 'rgba(255, 255, 255, 0.82)',
  },
  // Spotlight background ('spotlight')
  spotlightAmbientWrap: {
    position: 'absolute',
    top: 28,
    left: 20,
    right: 20,
  },
  spotlightAmbientQuote: {
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.20)',
  },
  // Grid 2-column visual card ('grid')
  gridFallbackWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 42,
  },
  gridFallbackRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridTextWrap: {
    position: 'absolute',
    top: 40,
    left: 13,
    right: 13,
    bottom: 72,
    justifyContent: 'center',
    gap: 5,
  },
  gridNaturalTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    lineHeight: 17,
    color: COLORS.white,
    letterSpacing: -0.1,
  },
  gridExcerptText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 17.5,
    color: 'rgba(255, 255, 255, 0.86)',
  },
  gridStoryTextWrap: {
    position: 'absolute',
    top: 44,
    left: 11,
    right: 11,
    bottom: 70,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(20, 20, 24, 0.82)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  gridStoryText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    color: COLORS.white,
  },
  gridNoteBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridReelBadge: {
    position: 'absolute',
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.80)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  gridReelTopLeft: {
    left: 11,
  },
  gridReelTopRight: {
    right: 11,
  },
  gridReelText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  gridVideoBadge: {
    position: 'absolute',
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 43, 0.36)',
  },
  gridStoryBadge: {
    position: 'absolute',
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  gridVideoText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 0.4,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  gridReelCenterPlayWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridReelCenterPlayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  bannerAmbientWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingLeft: 110,
    paddingRight: 18,
    paddingVertical: 16,
  },
  bannerAmbientQuote: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.18)',
    textAlign: 'right',
  },
});
