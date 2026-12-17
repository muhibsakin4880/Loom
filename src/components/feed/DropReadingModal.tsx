import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  ImageLoadEvent,
  ImageStyle,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useViewportDimensions } from '../../utils/webLayout';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { CtaChannel, DropItem } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { GlassSurface } from '../common/GlassSurface';
import {
  InteractiveVideoPlayer,
  VideoPlaybackSnapshot,
  VideoSyncSignal,
} from '../common/InteractiveVideoPlayer';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import {
  CameraIcon,
  CloseIcon,
  PlayBadgeIcon,
  ShareIcon,
  SparkIcon,
  ThreadIcon,
} from '../icons/LoomIcons';
import { resolveDropContent } from '../../utils/dropContent';
import {
  formatCompactCount,
  formatDurationMMSS,
  formatSparkCount,
} from '../../utils/format';
import { triggerLightHaptic } from '../../utils/haptics';
import {
  DEFAULT_PHOTO_FALLBACK_RATIO,
  extractImageLoadAspectRatio,
  getCachedAspectRatio,
  probeImageAspectRatio,
} from '../../utils/mediaAspectRatio';

interface DropReadingModalProps {
  entry: { channel: CtaChannel; drop: DropItem } | null;
  insets: EdgeInsets;
  sparkedMap: Record<string, boolean>;
  isHigherModalOpen: boolean;
  /** Synced with userSettings.autoplayMode !== 'off'. */
  autoplayEnabled?: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
  onRequestSpark: (channel: CtaChannel, dropId: string) => void;
  onShareDrop: (channel: CtaChannel, drop: DropItem) => void;
  onOpenCreatorProfile: (handle: string) => void;
  onOpenMediaPreview: (drop: DropItem) => void;
  onOpenComments?: (channel: CtaChannel, drop: DropItem) => void;
  onOpenFullscreenVideo?: (
    channel: CtaChannel,
    drop: DropItem,
    snapshot: VideoPlaybackSnapshot,
  ) => void;
  videoSyncSignal?: VideoSyncSignal | null;
}

export const DropReadingModal: React.FC<DropReadingModalProps> = React.memo(({
  entry: propEntry,
  insets,
  sparkedMap,
  isHigherModalOpen,
  autoplayEnabled = true,
  isMuted,
  onToggleMute,
  onClose,
  onRequestSpark,
  onShareDrop,
  onOpenCreatorProfile,
  onOpenMediaPreview,
  onOpenComments,
  onOpenFullscreenVideo,
  videoSyncSignal = null,
}) => {
  const { width } = useViewportDimensions();
  const [imageFailed, setImageFailed] = useState(false);

  const cachedEntryRef = useRef<{ channel: CtaChannel; drop: DropItem } | null>(
    null,
  );
  if (propEntry) cachedEntryRef.current = propEntry;
  const entry = propEntry ?? cachedEntryRef.current;

  const activeMediaInfo = entry ? resolveDropContent(entry.drop) : null;
  const activeMediaUri =
    activeMediaInfo?.mediaType === 'photo' ? activeMediaInfo.mediaUrl : undefined;
  const [naturalPhotoRatio, setNaturalPhotoRatio] = useState<number | null>(() =>
    getCachedAspectRatio(activeMediaUri),
  );

  const sparkScale = useSharedValue(1);
  const visible = propEntry !== null;

  useEffect(() => {
    if (visible) {
      setImageFailed(false);
    }
    setNaturalPhotoRatio(getCachedAspectRatio(activeMediaUri));
  }, [activeMediaUri, propEntry?.drop.id, visible]);

  useEffect(() => {
    if (!visible || !activeMediaUri) return;
    return probeImageAspectRatio(activeMediaUri, (ratio) => {
      setNaturalPhotoRatio((prev) =>
        prev !== null && Math.abs(prev - ratio) <= 0.01 ? prev : ratio,
      );
    });
  }, [activeMediaUri, visible]);

  const sparkAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sparkScale.value }],
  }));

  const safeWidth = Math.max(220, Math.round(width));
  const mediaHeight = Math.round(Math.min(260, Math.max(185, (safeWidth - 32) * 0.66)));

  return (
    <SmoothTransitionOverlay
      visible={visible}
      variant="sheet"
      alignContent="stretch"
      zIndex={84}
      isHigherModalOpen={isHigherModalOpen}
      dismissOnBackdropPress={false}
      onClose={onClose}
    >
      {({ requestClose, isClosing }) => {
        if (!entry) return null;
        const { channel, drop } = entry;
        const resolved = resolveDropContent(drop);
        const displayCopy = resolved.bodyText ?? resolved.caption ?? '';
        const isSparked = Boolean(sparkedMap[drop.id]);
        const liveSparks = drop.sparks + (isSparked ? 1 : 0);
        const commentCount = drop.comments?.length ?? 0;
        const durationLabel = formatDurationMMSS(resolved.durationSec);
        const isPhotoMedia = resolved.mediaType === 'photo';
        const isVideoMedia = resolved.mediaType === 'video';
        const rawPhotoRatio =
          naturalPhotoRatio ??
          drop.aspectRatio ??
          resolved.aspectRatio ??
          DEFAULT_PHOTO_FALLBACK_RATIO;
        const clampedPhotoRatio = Math.max(
          0.45,
          Math.min(4.0, Number.isFinite(rawPhotoRatio) ? rawPhotoRatio : DEFAULT_PHOTO_FALLBACK_RATIO),
        );
        const fullPhotoHeight = Math.round(safeWidth / clampedPhotoRatio);
        // Allow up to 4:5 (un-squashed) inside the scrollable reading view without a tight fixed cap
        const fullVideoMaxHeight = Math.round(safeWidth / 0.8);

        return (
          <View
            testID="reading-modal"
            style={styles.root}
            accessibilityLabel={`Reading view for ${channel.title}`}
          >
            {/* Sticky Minimal Top Bar */}
            <View
              style={[
                styles.topBar,
                { paddingTop: Math.max(insets.top, 10) + 6 },
              ]}
            >
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  requestClose();
                }}
                style={styles.circleBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Close reading view"
              >
          <GlassSurface
            borderRadius={22}
            pointerEvents="none"
            style={styles.circleGlass}
          >
            <CloseIcon size={18} color={COLORS.white} />
          </GlassSurface>
        </Pressable>

        <Text style={styles.topTitle} numberOfLines={1}>
          {channel.title}
        </Text>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            onShareDrop(channel, drop);
          }}
          style={styles.circleBtn}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Share Drop link"
        >
          <GlassSurface
            borderRadius={22}
            pointerEvents="none"
            style={styles.circleGlass}
          >
            <ShareIcon size={17} color={COLORS.white} />
          </GlassSurface>
        </Pressable>
      </View>

      {/* Smooth Distraction-Free Vertical ScrollView (paddingHorizontal: 0 so media sits flush edge-to-edge) */}
      <ScrollView
        testID="reading-scroll"
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {(resolved.title || displayCopy.length > 0) && (
          <View testID="reading-text-block" style={styles.textBlock}>
            {resolved.title && (
              <Text style={styles.titleText}>{resolved.title}</Text>
            )}

            {displayCopy.length > 0 && (
              <Text style={styles.bodyText}>{displayCopy}</Text>
            )}
          </View>
        )}

        {resolved.mediaUrl &&
          (isVideoMedia ? (
            <View testID="reading-video-wrap" style={styles.edgeMediaWrap}>
              <InteractiveVideoPlayer
                dropId={drop.id}
                uri={resolved.mediaUrl}
                backdropGradient={drop.backdropGradient}
                durationSec={resolved.durationSec}
                aspectRatio={drop.aspectRatio ?? resolved.aspectRatio}
                maxWidth={safeWidth}
                maxHeight={fullVideoMaxHeight}
                edgeToEdge
                showAmbientGlow={false}
                isActive={visible && !isHigherModalOpen && !isClosing}
                autoplayEnabled={autoplayEnabled}
                isMuted={isMuted}
                onToggleMute={onToggleMute}
                onOpenFullscreen={
                  onOpenFullscreenVideo
                    ? (snap) => onOpenFullscreenVideo(channel, drop, snap)
                    : undefined
                }
                syncSignal={videoSyncSignal}
              />
            </View>
          ) : isPhotoMedia ? (
            <Pressable
              testID="reading-photo-frame"
              onPress={() => {
                triggerLightHaptic();
                onOpenMediaPreview(drop);
              }}
              style={({ pressed }) => [
                styles.edgePhotoFrame,
                { width: safeWidth, height: fullPhotoHeight },
                pressed && styles.pressedEdgeMedia,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open full screen photo preview"
            >
              {!imageFailed ? (
                <Image
                  source={{ uri: resolved.mediaUrl }}
                  style={[
                    styles.mediaImage,
                    Platform.OS === 'web' &&
                      ({ objectFit: 'contain' } as unknown as ImageStyle),
                  ]}
                  resizeMode="contain"
                  onLoad={(e: ImageLoadEvent) => {
                    const measured = extractImageLoadAspectRatio(
                      e,
                      resolved.mediaUrl,
                    );
                    if (measured !== null) {
                      setNaturalPhotoRatio((prev) =>
                        prev !== null && Math.abs(prev - measured) <= 0.01
                          ? prev
                          : measured,
                      );
                    }
                  }}
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <View style={styles.mediaFallback}>
                  <CameraIcon size={24} color={COLORS.zincMuted} />
                </View>
              )}
            </Pressable>
          ) : (
            <View style={styles.reelWrap}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onOpenMediaPreview(drop);
                }}
                style={({ pressed }) => [
                  styles.mediaCard,
                  { height: mediaHeight },
                  pressed && styles.pressedMedia,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Open full screen 10 second reel preview"
              >
                {!imageFailed ? (
                  <Image
                    source={{ uri: resolved.mediaUrl }}
                    style={styles.mediaImage}
                    resizeMode="cover"
                    onError={() => setImageFailed(true)}
                  />
                ) : (
                  <View style={styles.mediaFallback}>
                    <CameraIcon size={24} color={COLORS.zincMuted} />
                  </View>
                )}

                {resolved.mediaType === 'reel' && (
                  <>
                    <View style={styles.reelPlayCenter} pointerEvents="none">
                      <View style={styles.reelPlayCircle}>
                        <PlayBadgeIcon size={18} color={COLORS.white} />
                      </View>
                    </View>
                    <View style={styles.reelBadge} pointerEvents="none">
                      <PlayBadgeIcon size={9.5} color={COLORS.coralGlow} />
                      <Text style={styles.reelDurationText}>{durationLabel}</Text>
                    </View>
                  </>
                )}
              </Pressable>
            </View>
          ))}
      </ScrollView>

      {/* Compact Bottom Action Bar */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 12) + 8 },
        ]}
      >
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            onOpenCreatorProfile(drop.author.handle);
          }}
          style={({ pressed }) => [
            styles.authorTap,
            pressed && styles.pressedSoft,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Open profile ${drop.author.handle}`}
        >
          <View
            style={[
              styles.avatar,
              { backgroundColor: drop.author.avatarColor },
            ]}
          >
            <Text style={styles.avatarText}>{drop.author.initials}</Text>
          </View>
          <View style={styles.authorMeta}>
            <Text style={styles.handleText} numberOfLines={1}>
              {drop.author.handle}
            </Text>
            <Text style={styles.metaText} numberOfLines={1}>
              {drop.author.city} · {drop.timeAgo}
            </Text>
          </View>
        </Pressable>

        <View style={styles.bottomActionsRow}>
          {onOpenComments && (
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onOpenComments(channel, drop);
              }}
              style={({ pressed }) => [
                styles.threadBtn,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Open comments, ${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`}
            >
              <View style={styles.threadIconWrap} pointerEvents="none">
                <ThreadIcon size={15} color={COLORS.white} />
              </View>
              <Text style={styles.sparkCountText}>
                {commentCount >= 1000 ? formatCompactCount(commentCount) : String(commentCount)}
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => {
              triggerLightHaptic();
              sparkScale.value = withSequence(
                withSpring(1.22, { damping: 12, stiffness: 360 }),
                withSpring(1, { damping: 14, stiffness: 260 }),
              );
              onRequestSpark(channel, drop.id);
            }}
            style={({ pressed }) => [
              styles.sparkBtn,
              isSparked && styles.sparkBtnActive,
              pressed && styles.pressedSoft,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Spark drop, ${liveSparks} sparks`}
            accessibilityState={{ selected: isSparked }}
          >
            <Animated.View style={sparkAnimStyle}>
              <SparkIcon
                size={16}
                color={isSparked ? COLORS.coral : COLORS.white}
                filled={isSparked}
              />
            </Animated.View>
            <Text
              style={[
                styles.sparkCountText,
                isSparked && styles.sparkCountTextActive,
              ]}
            >
              {formatSparkCount(liveSparks)}
            </Text>
          </Pressable>
        </View>
      </View>
          </View>
        );
      }}
    </SmoothTransitionOverlay>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.obsidian,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: COLORS.obsidian,
    gap: 10,
  },
  circleBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleGlass: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  topTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    letterSpacing: 1.1,
    color: COLORS.zincMuted,
  },
  scrollArea: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  scrollContent: {
    paddingHorizontal: 0,
    paddingTop: 20,
    paddingBottom: 34,
    backgroundColor: COLORS.obsidian,
  },
  textBlock: {
    paddingHorizontal: 16,
  },
  edgeMediaWrap: {
    marginTop: 18,
    width: '100%',
    marginHorizontal: 0,
    paddingHorizontal: 0,
    borderRadius: 0,
    borderWidth: 0,
    backgroundColor: COLORS.obsidian,
  },
  edgePhotoFrame: {
    marginTop: 18,
    width: '100%',
    marginHorizontal: 0,
    paddingHorizontal: 0,
    borderRadius: 0,
    borderWidth: 0,
    overflow: 'hidden',
    backgroundColor: COLORS.obsidian,
    position: 'relative',
  },
  pressedEdgeMedia: {
    opacity: 0.92,
  },
  reelWrap: {
    paddingHorizontal: 16,
  },
  titleText: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    lineHeight: 30,
    letterSpacing: -0.3,
    color: COLORS.white,
    marginBottom: 14,
  },
  bodyText: {
    fontFamily: FONTS.regular,
    fontSize: 17,
    lineHeight: 27,
    color: 'rgba(255, 255, 255, 0.90)',
  },
  mediaCard: {
    marginTop: 20,
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: '#121216',
    position: 'relative',
  },
  pressedMedia: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  mediaFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reelPlayCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reelPlayCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  reelBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  reelDurationText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  bottomBar: {
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.10)',
    backgroundColor: 'rgba(12, 12, 16, 0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  authorTap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  avatarText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.white,
  },
  authorMeta: {
    flex: 1,
    minWidth: 0,
  },
  handleText: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
    color: COLORS.white,
  },
  metaText: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
    marginTop: 1,
  },
  bottomActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  threadBtn: {
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  threadIconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentDot: {
    position: 'absolute',
    top: -1,
    right: -2,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: COLORS.coral,
  },
  sparkBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  sparkBtnActive: {
    backgroundColor: 'rgba(255, 79, 43, 0.18)',
    borderColor: COLORS.coralBorder,
  },
  sparkCountText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  sparkCountTextActive: {
    color: COLORS.coralGlow,
  },
  pressedSoft: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
});
