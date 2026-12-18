import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Image,
  ImageLoadEvent,
  ImageStyle,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { DropItem } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { GlassSurface } from '../common/GlassSurface';
import {
  InteractiveVideoPlayer,
  VideoPlaybackSnapshot,
  VideoSyncSignal,
} from '../common/InteractiveVideoPlayer';
import {
  CameraIcon,
  CheckIcon,
  LandscapeVideoIcon,
  MoreHorizontalIcon,
  PauseIcon,
  PlayBadgeIcon,
  PlusIcon,
  ShareIcon,
  SparkIcon,
  ThreadIcon,
  VolumeActiveIcon,
  VolumeMutedIcon,
} from '../icons/LoomIcons';
import { StoryDropPlayer } from './StoryDropPlayer';
import { estimateTextLines, resolveDropContent } from '../../utils/dropContent';
import {
  computeFeedMediaBox,
  extractImageLoadAspectRatio,
  getCachedAspectRatio,
  probeImageAspectRatio,
} from '../../utils/mediaAspectRatio';
import {
  formatCompactCount,
  formatDurationMMSS,
  formatSparkCount,
} from '../../utils/format';
import { triggerLightHaptic } from '../../utils/haptics';

interface DropCanvasCardProps {
  drop: DropItem;
  width: number;
  height: number;
  insets: EdgeInsets;
  navHeight: number;
  isActive: boolean;
  /** True when this slide is selected even if paused by an overlay; defaults to isActive. */
  isSelectedSlide?: boolean;
  /** When false (Autoplay Off), Video/Reel/Story start paused on frame 1 until tapped. */
  autoplayEnabled?: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  /** Tighter bottom positioning when rendered inside the Quick Drop / Seed review modal */
  isPreview?: boolean;
  /** Collection viewer draws its own contributor + format chrome in the bottom dock. */
  isCollectionViewer?: boolean;
  /** True strictly when rendered inside the Main Home Feed. */
  isHomeFeed?: boolean;
  /** True when the Home Feed top-right Drop counter pill (X/Y) is visible. */
  hasCounterPill?: boolean;
  /** True on Home Feed's Tuned In tab where an origin micro-pill adds ~26px to the header. */
  hasOriginBadge?: boolean;
  /** Returns true when parent scroll container just dragged, suppressing accidental reel pause */
  shouldSuppressTap?: () => boolean;
  /** Notifies parent 2D scroll containers when user scrubs a Video seek bar */
  onScrubStateChange?: (isScrubbing: boolean) => void;
  /** Increments on splash replay to restart Drop #1 Reel from 0:00 once splash clears */
  splashReplayKey?: number;
  isAuthorFollowing?: boolean;
  currentUserHandle?: string | null;
  sparkCount?: number;
  isSparked?: boolean;
  onToggleSpark?: () => void;
  onShareDropOrCta?: () => void;
  onOpenDropMenu?: () => void;
  onOpenFullscreenVideo?: (
    drop: DropItem,
    snapshot: VideoPlaybackSnapshot,
  ) => void;
  videoSyncSignal?: VideoSyncSignal | null;
  onOpenCreatorProfile?: (handle: string) => void;
  onQuickFollowCreator?: (handle: string) => void;
  onOpenReadingView?: (drop: DropItem) => void;
  onOpenMediaPreview?: (drop: DropItem) => void;
  onOpenComments?: (drop: DropItem) => void;
  onStoryFrameChange?: (dropId: string, frameIndex: number) => void;
}

export const DropCanvasCard: React.FC<DropCanvasCardProps> = React.memo(({
  drop,
  width,
  height,
  insets,
  navHeight,
  isActive,
  isSelectedSlide,
  autoplayEnabled = true,
  isMuted,
  onToggleMute,
  isPreview = false,
  isCollectionViewer = false,
  isHomeFeed = false,
  hasCounterPill = false,
  hasOriginBadge = false,
  shouldSuppressTap,
  onScrubStateChange,
  splashReplayKey = 0,
  isAuthorFollowing = false,
  currentUserHandle = null,
  sparkCount,
  isSparked = false,
  onToggleSpark,
  onShareDropOrCta,
  onOpenDropMenu,
  onOpenFullscreenVideo,
  videoSyncSignal = null,
  onOpenCreatorProfile,
  onQuickFollowCreator,
  onOpenReadingView,
  onOpenMediaPreview,
  onOpenComments,
  onStoryFrameChange,
}) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  // Interactive tap-to-pause / play state for Full-Bleed Reel Drops
  const [isPaused, setIsPaused] = useState(!autoplayEnabled);
  const [reelElapsedMs, setReelElapsedMs] = useState(0);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [morphingFollowCheck, setMorphingFollowCheck] = useState(false);
  const prevAuthorFollowingRef = useRef(isAuthorFollowing);
  const prevFollowDropIdRef = useRef(drop.id);
  const followMorphTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevVideoSparkedRef = useRef(isSparked);

  const imageOpacity = useSharedValue(0);
  const shimmerPulse = useSharedValue(0.45);
  const kenBurnsScale = useSharedValue(1.02);
  const kenBurnsX = useSharedValue(0);
  const kenBurnsY = useSharedValue(0);
  const eqBar1 = useSharedValue(0.35);
  const eqBar2 = useSharedValue(0.8);
  const eqBar3 = useSharedValue(0.5);
  const playPulseOpacity = useSharedValue(0);
  const playPulseScale = useSharedValue(0.85);
  const followBadgeScale = useSharedValue(1);
  const followBadgeOpacity = useSharedValue(1);
  const videoSparkScale = useSharedValue(1);

  const resolved = resolveDropContent(drop);
  const isStoryDrop =
    resolved.layout === 'story_sequence' && resolved.storyFrames.length > 0;
  const isVideoDrop =
    resolved.mediaType === 'video' && Boolean(resolved.mediaUrl);
  const isFullBleedReel =
    resolved.layout === 'media_first' && resolved.mediaType === 'reel';
  const isStandardPhoto =
    resolved.layout === 'media_first' &&
    resolved.mediaType === 'photo' &&
    Boolean(resolved.mediaUrl);
  const isAttachedPhoto =
    resolved.layout === 'text_with_media' &&
    resolved.mediaType === 'photo' &&
    Boolean(resolved.mediaUrl);
  /** Standard Photos, Text+Photos, and Standard Videos render as cohesive Insta/FB feed posts. */
  const isFeedMediaPost = isStandardPhoto || isAttachedPhoto || isVideoDrop;
  /** Only Reels stay full-bleed 9:16 here (Stories render inside StoryDropPlayer). */
  const isFullBleedMedia = isFullBleedReel;
  const hasAnyMedia =
    resolved.mediaType !== null &&
    resolved.mediaType !== 'video' &&
    resolved.mediaType !== 'story' &&
    Boolean(resolved.mediaUrl);
  const [naturalAspectRatio, setNaturalAspectRatio] = useState<number | null>(() =>
    isStandardPhoto || isAttachedPhoto
      ? getCachedAspectRatio(resolved.mediaUrl)
      : null,
  );
  const reelDurationSec = resolved.videoDurationSec;
  const reelDurationMs = reelDurationSec * 1000;
  const lastTickRef = useRef<number>(Date.now());

  // Reset image loading & pause state when drop id or autoplay setting changes
  useEffect(() => {
    setImageLoaded(false);
    setImageFailed(false);
    setIsPaused(!autoplayEnabled);
    setReelElapsedMs(0);
    imageOpacity.value = 0;
    setNaturalAspectRatio(
      isStandardPhoto || isAttachedPhoto
        ? getCachedAspectRatio(resolved.mediaUrl)
        : null,
    );
  }, [drop.id, imageOpacity]);

  // Probe natural photo aspect ratio (deduplicated & cached across feed/viewer)
  useEffect(() => {
    if ((!isStandardPhoto && !isAttachedPhoto) || !resolved.mediaUrl) return;
    return probeImageAspectRatio(resolved.mediaUrl, (ratio) => {
      setNaturalAspectRatio((prev) =>
        prev !== null && Math.abs(prev - ratio) <= 0.01 ? prev : ratio,
      );
    });
  }, [isAttachedPhoto, isStandardPhoto, resolved.mediaUrl]);

  // React immediately when user toggles Autoplay & Data Saver in Settings
  const resolvedSelected = isSelectedSlide ?? isActive;
  useEffect(() => {
    if (!autoplayEnabled) {
      setIsPaused(true);
    } else if (resolvedSelected) {
      setIsPaused(false);
    }
  }, [autoplayEnabled, resolvedSelected]);

  // Spark spring bounce for horizontal Video action bar
  useEffect(() => {
    if (isSparked && !prevVideoSparkedRef.current) {
      videoSparkScale.value = withSequence(
        withSpring(1.24, { damping: 10, stiffness: 360 }),
        withSpring(1, { damping: 14, stiffness: 260 }),
      );
    }
    prevVideoSparkedRef.current = isSparked;
  }, [isSparked, videoSparkScale]);

  // Brief "+" -> "✓" morph then soft fade-out when creator becomes followed
  useEffect(() => {
    if (followMorphTimerRef.current) {
      clearTimeout(followMorphTimerRef.current);
      followMorphTimerRef.current = null;
    }

    if (prevFollowDropIdRef.current !== drop.id) {
      prevFollowDropIdRef.current = drop.id;
      prevAuthorFollowingRef.current = isAuthorFollowing;
      setMorphingFollowCheck(false);
      followBadgeOpacity.value = 1;
      followBadgeScale.value = 1;
      return;
    }

    const wasFollowing = prevAuthorFollowingRef.current;
    prevAuthorFollowingRef.current = isAuthorFollowing;

    if (!wasFollowing && isAuthorFollowing) {
      setMorphingFollowCheck(true);
      followBadgeOpacity.value = 1;
      followBadgeScale.value = withSequence(
        withSpring(1.24, { damping: 12, stiffness: 360 }),
        withSpring(1, { damping: 14, stiffness: 280 }),
      );
      followBadgeOpacity.value = withDelay(
        480,
        withTiming(0, { duration: 280, easing: Easing.out(Easing.quad) }),
      );
      followMorphTimerRef.current = setTimeout(() => {
        setMorphingFollowCheck(false);
      }, 780);
    } else if (!isAuthorFollowing) {
      setMorphingFollowCheck(false);
      followBadgeOpacity.value = 1;
      followBadgeScale.value = 1;
    }

    return () => {
      if (followMorphTimerRef.current) {
        clearTimeout(followMorphTimerRef.current);
        followMorphTimerRef.current = null;
      }
    };
  }, [drop.id, followBadgeOpacity, followBadgeScale, isAuthorFollowing]);

  // Reset Reel clock cleanly when replaying the launch splash
  useEffect(() => {
    if (splashReplayKey > 0) {
      setIsPaused(!autoplayEnabled);
      setReelElapsedMs(0);
    }
  }, [autoplayEnabled, splashReplayKey]);

  // Shimmer skeleton animation for Photo / Reel while image loads
  useEffect(() => {
    if (imageLoaded || imageFailed || !hasAnyMedia) {
      cancelAnimation(shimmerPulse);
      return;
    }
    shimmerPulse.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 700, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.35, { duration: 700, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(shimmerPulse);
  }, [hasAnyMedia, imageFailed, imageLoaded, shimmerPulse]);

  // Full-bleed Reel playback timer + Ken Burns motion + 3-bar audio equalizer waveform
  useEffect(() => {
    if (!isFullBleedReel) return;

    const playing = isActive && !isPaused;
    if (!playing) {
      cancelAnimation(kenBurnsScale);
      cancelAnimation(kenBurnsX);
      cancelAnimation(kenBurnsY);
      cancelAnimation(eqBar1);
      cancelAnimation(eqBar2);
      cancelAnimation(eqBar3);
      return;
    }

    lastTickRef.current = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      setReelElapsedMs((prev) => (prev + delta) % reelDurationMs);
    }, 100);

    kenBurnsScale.value = withRepeat(
      withSequence(
        withTiming(1.09, { duration: 4600, easing: Easing.inOut(Easing.quad) }),
        withTiming(1.02, { duration: 4600, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      true,
    );

    kenBurnsX.value = withRepeat(
      withSequence(
        withTiming(-12, { duration: 4600, easing: Easing.inOut(Easing.quad) }),
        withTiming(12, { duration: 4600, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      true,
    );

    kenBurnsY.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 3800, easing: Easing.inOut(Easing.quad) }),
        withTiming(6, { duration: 3800, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      true,
    );

    if (!isHomeFeed) {
      eqBar1.value = withRepeat(
        withSequence(
          withTiming(1.0, { duration: 280 }),
          withTiming(0.28, { duration: 320 }),
        ),
        -1,
        true,
      );
      eqBar2.value = withRepeat(
        withSequence(
          withTiming(0.32, { duration: 240 }),
          withTiming(1.0, { duration: 260 }),
        ),
        -1,
        true,
      );
      eqBar3.value = withRepeat(
        withSequence(
          withTiming(0.92, { duration: 340 }),
          withTiming(0.25, { duration: 270 }),
        ),
        -1,
        true,
      );
    }

    return () => {
      clearInterval(interval);
      cancelAnimation(kenBurnsScale);
      cancelAnimation(kenBurnsX);
      cancelAnimation(kenBurnsY);
      cancelAnimation(eqBar1);
      cancelAnimation(eqBar2);
      cancelAnimation(eqBar3);
    };
  }, [
    eqBar1,
    eqBar2,
    eqBar3,
    isActive,
    isFullBleedReel,
    isHomeFeed,
    isPaused,
    kenBurnsScale,
    kenBurnsX,
    kenBurnsY,
    reelDurationMs,
  ]);

  const handlePressOrigin = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    pressOriginRef.current = { x: pageX, y: pageY };
  };

  const didMoveTooFar = (e: GestureResponderEvent): boolean => {
    const origin = pressOriginRef.current;
    pressOriginRef.current = null;
    if (!origin) return false;
    const dx = e.nativeEvent.pageX - origin.x;
    const dy = e.nativeEvent.pageY - origin.y;
    return Math.hypot(dx, dy) > 8;
  };

  const handleTogglePlayPause = (e: GestureResponderEvent) => {
    if (!isFullBleedReel) return;
    if (shouldSuppressTap?.() || didMoveTooFar(e)) {
      return;
    }
    setIsPaused((prev) => {
      const nextPaused = !prev;
      cancelAnimation(playPulseOpacity);
      cancelAnimation(playPulseScale);
      playPulseScale.value = 0.85;
      playPulseScale.value = withTiming(1, { duration: 180 });
      if (nextPaused) {
        playPulseOpacity.value = withTiming(0.95, { duration: 150 });
      } else {
        playPulseOpacity.value = withSequence(
          withTiming(0.95, { duration: 120 }),
          withTiming(0, { duration: 420 }),
        );
      }
      return nextPaused;
    });
  };

  const handleOpenReadMore = (e: GestureResponderEvent) => {
    if (shouldSuppressTap?.() || didMoveTooFar(e)) return;
    triggerLightHaptic();
    onOpenReadingView?.(drop);
  };

  const handleOpenMediaTap = (e: GestureResponderEvent) => {
    if (shouldSuppressTap?.() || didMoveTooFar(e)) return;
    triggerLightHaptic();
    onOpenMediaPreview?.(drop);
  };

  const handleImageLoad = (e: ImageLoadEvent) => {
    if (isStandardPhoto || isAttachedPhoto) {
      const measured = extractImageLoadAspectRatio(e, resolved.mediaUrl);
      if (measured !== null) {
        setNaturalAspectRatio((prev) =>
          prev !== null && Math.abs(prev - measured) <= 0.01 ? prev : measured,
        );
      }
    }
    setImageLoaded(true);
    imageOpacity.value = withTiming(1, { duration: 240 });
  };

  const handleImageError = () => {
    setImageFailed(true);
  };

  const mediaWrapStyle = useAnimatedStyle(() => ({
    opacity: imageOpacity.value,
    transform: isFullBleedReel
      ? [
          { scale: kenBurnsScale.value },
          { translateX: kenBurnsX.value },
          { translateY: kenBurnsY.value },
        ]
      : [],
  }));

  const attachedMediaStyle = useAnimatedStyle(() => ({
    opacity: imageOpacity.value,
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: shimmerPulse.value,
  }));

  const eqStyle1 = useAnimatedStyle(() => ({
    height: isPaused || !isActive ? 4 : Math.round(4 + eqBar1.value * 9),
  }));
  const eqStyle2 = useAnimatedStyle(() => ({
    height: isPaused || !isActive ? 6 : Math.round(4 + eqBar2.value * 9),
  }));
  const eqStyle3 = useAnimatedStyle(() => ({
    height: isPaused || !isActive ? 4 : Math.round(4 + eqBar3.value * 9),
  }));

  const playOverlayStyle = useAnimatedStyle(() => ({
    opacity: isPaused ? 0.95 : playPulseOpacity.value,
    transform: [{ scale: playPulseScale.value }],
  }));

  const followBadgeAnimStyle = useAnimatedStyle(() => ({
    opacity: followBadgeOpacity.value,
    transform: [{ scale: followBadgeScale.value }],
  }));

  const videoSparkAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: videoSparkScale.value }],
  }));

  const isOwnDrop =
    Boolean(currentUserHandle) && drop.author.handle === currentUserHandle;
  const showQuickFollowBadge =
    !isPreview &&
    !isOwnDrop &&
    Boolean(onQuickFollowCreator) &&
    (!isAuthorFollowing || morphingFollowCheck);

  const isCompactWidth = width < 375;
  const reelProgressRatio = Math.min(1, reelElapsedMs / reelDurationMs);
  const currentSec = Math.min(
    reelDurationSec,
    Math.floor((reelElapsedMs + 250) / 1000),
  );

  const homeHeaderExtra = hasOriginBadge ? 26 : 0;
  const hudTopOffset = isPreview
    ? insets.top + 88
    : isCollectionViewer
      ? insets.top + 164
      : isHomeFeed && hasCounterPill
        ? insets.top + 125 + homeHeaderExtra
        : isHomeFeed
          ? insets.top + 94 + homeHeaderExtra
          : insets.top + 114 + homeHeaderExtra;
  const contributorBottom = isPreview
    ? Math.max(insets.bottom, 16) + 96
    : navHeight + 116;
  const scrubberBottom = isPreview
    ? Math.max(insets.bottom, 16) + 70
    : navHeight + 90;

  // Safe vertical reading bounds clear top headers and bottom docks/contributors
  const readingTopPad = isPreview
    ? insets.top + 86
    : isCollectionViewer
      ? Math.max(insets.top, 10) + 92
      : isHomeFeed
        ? insets.top + 100 + homeHeaderExtra
        : insets.top + 120 + homeHeaderExtra;
  const readingBottomPad = isPreview
    ? Math.max(insets.bottom, 16) + 96
    : isCollectionViewer
      ? navHeight + 28
      : navHeight + 186;
  const readingRightPad = isPreview ? 22 : 76;

  // Layout C attached media frame sizing (for 10s Reel & natural-ratio Photo attachments)
  const attachedFrameHeight = Math.min(
    isCompactWidth ? 164 : 204,
    Math.max(136, Math.round(height * 0.255)),
  );
  const attachedDurationLabel = formatDurationMMSS(resolved.durationSec);
  // Unified Reel-style bottom-left caption/body for Standard Photos, Text+Photos & Standard Videos
  const effectivePhotoRatio =
    naturalAspectRatio ?? drop.aspectRatio ?? resolved.aspectRatio;
  const feedOverlayCopy = isFeedMediaPost
    ? resolved.title && resolved.bodyText
      ? `${resolved.title} — ${resolved.bodyText}`
      : (resolved.bodyText ?? resolved.caption ?? resolved.title)
    : undefined;
  const hasFeedOverlayCopy = Boolean(feedOverlayCopy);
  const isFeedOverlayLong =
    hasFeedOverlayCopy &&
    Boolean(feedOverlayCopy) &&
    (resolved.isCaptionLong ||
      resolved.isLongTextWithMedia ||
      estimateTextLines(feedOverlayCopy, isCompactWidth ? 30 : 34) > 2);
  const feedOverlayReserve = hasFeedOverlayCopy
    ? isFeedOverlayLong
      ? 68
      : 46
    : 0;

  const feedPostTop = isPreview
    ? insets.top + 80
    : isCollectionViewer
      ? Math.max(insets.top, 10) + 78
      : isHomeFeed
        ? insets.top + 88 + homeHeaderExtra
        : insets.top + 106 + homeHeaderExtra;
  const feedPostBottom = isPreview
    ? Math.max(insets.bottom, 16) + 116 + feedOverlayReserve
    : isCollectionViewer
      ? navHeight + 24 + (hasFeedOverlayCopy ? feedOverlayReserve + 16 : 0)
      : contributorBottom + 48 + (hasFeedOverlayCopy ? feedOverlayReserve + 12 : 0);
  const feedPostMediaMaxHeight = Math.max(
    180,
    height - feedPostTop - feedPostBottom,
  );
  const feedPhotoBox = computeFeedMediaBox(
    width,
    feedPostMediaMaxHeight,
    effectivePhotoRatio,
  );

  const storySegmentedLineTop = Math.max(insets.top, 10) + 58;
  const homeStorySegmentedLineTop = insets.top + 90 + homeHeaderExtra;
  const storyTopOffset = isPreview
    ? insets.top + 84
    : isCollectionViewer
      ? Math.max(insets.top, 10) + 74
      : isHomeFeed && hasCounterPill
        ? insets.top + 134 + homeHeaderExtra
        : isHomeFeed
          ? insets.top + 102 + homeHeaderExtra
          : insets.top + 114 + homeHeaderExtra;
  const storyCaptionBottom = isPreview
    ? Math.max(insets.bottom, 16) + 108
    : isCollectionViewer
      ? navHeight + 28
      : contributorBottom + 48;

  const resolvedSparkCount = sparkCount ?? drop.sparks;
  const commentCount = drop.comments?.length ?? 0;
  const displayCommentLabel =
    commentCount >= 1000 ? formatCompactCount(commentCount) : String(commentCount);
  const displaySparkLabel =
    resolvedSparkCount >= 1000
      ? formatCompactCount(resolvedSparkCount)
      : formatSparkCount(resolvedSparkCount);

  // Pure Obsidian canvas for feed media posts & text-forward posts; preserve atmospheric base for full-bleed Reels
  const canvasGradient: readonly [string, string, string] = isFullBleedMedia
    ? drop.backdropGradient
    : isFeedMediaPost
      ? ['#09090B', '#09090B', '#09090B']
      : ['#0C0C10', '#0A0A0D', '#09090B'];

  return (
    <View style={[styles.card, { width, height }]}>
      <LinearGradient
        colors={[...canvasGradient]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* ==================================================================== */}
      {/* LAYOUT S: Permanent Auto-Advancing Multi-Frame Story Drop            */}
      {/* ==================================================================== */}
      {isStoryDrop && (
        <StoryDropPlayer
          dropId={drop.id}
          frames={resolved.storyFrames}
          width={width}
          height={height}
          topChromeOffset={storyTopOffset}
          bottomCaptionOffset={storyCaptionBottom}
          isSelectedDrop={isSelectedSlide ?? isActive}
          isPlaying={isActive}
          autoplayEnabled={autoplayEnabled}
          shouldSuppressTap={shouldSuppressTap}
          splashReplayKey={splashReplayKey}
          onFrameChange={onStoryFrameChange}
          showStorySegmentedLine={isCollectionViewer || isHomeFeed}
          segmentedLineTopOffset={
            isCollectionViewer
              ? storySegmentedLineTop
              : isHomeFeed
                ? homeStorySegmentedLineTop
                : undefined
          }
          segmentedLineHorizontalInset={isHomeFeed ? 16 : 14}
          segmentedLineTestIdPrefix={
            isHomeFeed ? 'home-story' : 'viewer-story'
          }
        />
      )}

      {/* ==================================================================== */}
      {/* EDGE-TO-EDGE NATURAL MEDIA STAGE (Standard Photo & Standard Video)   */}
      {/* Author identity & caption reuse the exact Reel-style bottom-left     */}
      {/* overlay below; media stays 100% flush with true natural ratio.       */}
      {/* ==================================================================== */}
      {isFeedMediaPost && (
        <View
          testID="feed-media-post"
          style={[
            styles.feedPostColumn,
            {
              paddingTop: feedPostTop,
              paddingBottom: feedPostBottom,
            },
          ]}
          pointerEvents="box-none"
        >
          <View style={[styles.feedPostMediaSeam, { width }]} pointerEvents="box-none">
            {isVideoDrop ? (
              <InteractiveVideoPlayer
                dropId={drop.id}
                uri={resolved.mediaUrl}
                backdropGradient={drop.backdropGradient}
                durationSec={resolved.durationSec}
                aspectRatio={drop.aspectRatio ?? resolved.aspectRatio}
                maxWidth={width}
                maxHeight={feedPostMediaMaxHeight}
                edgeToEdge
                showAmbientGlow={false}
                controlsRightInset={isPreview ? 0 : 66}
                isActive={isActive}
                autoplayEnabled={autoplayEnabled}
                isMuted={isMuted}
                onToggleMute={onToggleMute}
                shouldSuppressTap={shouldSuppressTap}
                onScrubStateChange={onScrubStateChange}
                onOpenFullscreen={
                  onOpenFullscreenVideo
                    ? (snap) => onOpenFullscreenVideo(drop, snap)
                    : undefined
                }
                syncSignal={videoSyncSignal}
                splashReplayKey={splashReplayKey}
              />
            ) : !imageFailed && resolved.mediaUrl ? (
              <View
                testID={isAttachedPhoto ? 'attached-photo-frame' : 'standard-photo-frame'}
                style={[
                  styles.standardPhotoFrame,
                  {
                    width,
                    height: feedPhotoBox.height,
                  },
                ]}
              >
                <Animated.View
                  style={[styles.standardPhotoInner, attachedMediaStyle]}
                  pointerEvents="none"
                >
                  <Image
                    source={{ uri: resolved.mediaUrl }}
                    style={[
                      styles.standardPhotoImage,
                      Platform.OS === 'web' &&
                        ({ objectFit: 'contain' } as unknown as ImageStyle),
                    ]}
                    resizeMode="contain"
                    onLoad={handleImageLoad}
                    onError={handleImageError}
                  />
                </Animated.View>
                {!imageLoaded && (
                  <Animated.View
                    style={[styles.shimmerOverlay, shimmerStyle]}
                    pointerEvents="none"
                  >
                    <View style={styles.loadingBadge}>
                      <View style={styles.loadingDot} />
                    </View>
                  </Animated.View>
                )}
              </View>
            ) : (
              <View
                style={[
                  styles.feedPostFallbackStage,
                  { width, height: Math.min(260, feedPostMediaMaxHeight) },
                ]}
                pointerEvents="none"
              >
                <CameraIcon size={26} color={COLORS.coralGlow} />
                <Text style={styles.fallbackFrameText}>Photo Frame</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* ==================================================================== */}
      {/* LAYOUT B: Full-Bleed 10s Reel (9:16 Immersive — Unchanged)           */}
      {/* ==================================================================== */}
      {isFullBleedMedia && resolved.mediaUrl && !imageFailed && (
        <Animated.View
          style={[StyleSheet.absoluteFill, mediaWrapStyle]}
          pointerEvents="none"
        >
          <Image
            source={{ uri: resolved.mediaUrl }}
            style={styles.fullBleedImage}
            resizeMode="cover"
            onLoad={handleImageLoad}
            onError={handleImageError}
          />
        </Animated.View>
      )}

      {isFullBleedMedia && !imageLoaded && !imageFailed && (
        <Animated.View
          style={[styles.shimmerOverlay, shimmerStyle]}
          pointerEvents="none"
        >
          <View style={styles.loadingBadge}>
            <View style={styles.loadingDot} />
          </View>
        </Animated.View>
      )}

      {isFullBleedMedia && imageFailed && (
        <View style={styles.fallbackFrameWrap} pointerEvents="none">
          <View style={styles.fallbackFrameBox}>
            <CameraIcon size={26} color={COLORS.coralGlow} />
            <Text style={styles.fallbackFrameText}>
              {isFullBleedReel ? '10s Reel Frame' : 'Photo Frame'}
            </Text>
          </View>
        </View>
      )}

      {/* Interactive Tap-to-Pause / Play Layer for Full-Bleed Reel Drops */}
      {isFullBleedReel && (
        <Pressable
          testID="reel-tap-surface"
          onPressIn={handlePressOrigin}
          onPress={handleTogglePlayPause}
          style={[
            StyleSheet.absoluteFill,
            Platform.OS === 'web' &&
              ({ outlineStyle: 'none', touchAction: 'auto' } as unknown as ViewStyle),
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            isPaused ? 'Resume reel playback' : 'Pause reel playback'
          }
        >
          <View style={styles.centerPlayOverlay} pointerEvents="none">
            <Animated.View style={[styles.playPulseCircle, playOverlayStyle]}>
              {isPaused ? (
                <PlayBadgeIcon size={28} color={COLORS.white} />
              ) : (
                <PauseIcon size={26} color={COLORS.white} />
              )}
            </Animated.View>
          </View>
        </Pressable>
      )}

      {/* ==================================================================== */}
      {/* LAYOUT A: Frameless Pure Editorial Text (Short / Medium / Long)      */}
      {/* ==================================================================== */}
      {resolved.layout === 'text_only' && (
        <View
          style={[
            styles.textSafeZone,
            {
              paddingTop: readingTopPad,
              paddingBottom: readingBottomPad,
              paddingRight: readingRightPad,
              justifyContent: resolved.isLongTextOnly ? 'flex-start' : 'center',
            },
          ]}
          pointerEvents="box-none"
        >
          {resolved.title && (
            <Text
              style={[
                styles.naturalTitle,
                isCompactWidth && styles.naturalTitleCompact,
              ]}
              pointerEvents="none"
            >
              {resolved.title}
            </Text>
          )}

          {resolved.bodyText &&
            (resolved.isLongTextOnly ? (
              <View style={styles.longTextBlock} pointerEvents="box-none">
                <View style={styles.longTextFadeWrap} pointerEvents="none">
                  <Text
                    style={[
                      styles.editorialBodyText,
                      isCompactWidth && styles.editorialBodyCompact,
                    ]}
                    numberOfLines={9}
                  >
                    {resolved.bodyText}
                  </Text>

                  <LinearGradient
                    colors={['rgba(9, 9, 11, 0)', 'rgba(9, 9, 11, 0.86)']}
                    locations={[0, 1]}
                    style={styles.longTextBottomFade}
                    pointerEvents="none"
                  />
                </View>

                {onOpenReadingView && (
                  <Pressable
                    onPressIn={handlePressOrigin}
                    onPress={handleOpenReadMore}
                    style={({ pressed }) => [
                      styles.readMoreBtn,
                      pressed && styles.pressedSoft,
                    ]}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Read full post"
                  >
                    <Text style={styles.readMoreText}>Read more</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <View pointerEvents="none">
                <Text
                  style={[
                    resolved.isShortText
                      ? styles.shortBodyText
                      : styles.editorialBodyText,
                    isCompactWidth &&
                      (resolved.isShortText
                        ? styles.shortBodyCompact
                        : styles.editorialBodyCompact),
                  ]}
                >
                  {resolved.bodyText}
                </Text>
              </View>
            ))}
        </View>
      )}

      {/* ==================================================================== */}
      {/* LAYOUT C: Status Text + Attached 10s Reel (Text-First)               */}
      {/* ==================================================================== */}
      {resolved.layout === 'text_with_media' && !isFeedMediaPost && (
        <View
          style={[
            styles.textWithMediaZone,
            {
              paddingTop: readingTopPad,
              paddingBottom: readingBottomPad,
              paddingRight: readingRightPad,
            },
          ]}
          pointerEvents="box-none"
        >
          {resolved.title && (
            <Text
              style={[
                styles.naturalTitle,
                isCompactWidth && styles.naturalTitleCompact,
              ]}
              numberOfLines={2}
              pointerEvents="none"
            >
              {resolved.title}
            </Text>
          )}

          {resolved.bodyText && (
            <View pointerEvents="box-none">
              <Text
                style={[
                  styles.attachedStatusBody,
                  isCompactWidth && styles.attachedStatusBodyCompact,
                ]}
                numberOfLines={4}
              >
                {resolved.bodyText}
              </Text>

              {resolved.isLongTextWithMedia && onOpenReadingView && (
                <Pressable
                  onPressIn={handlePressOrigin}
                  onPress={handleOpenReadMore}
                  style={({ pressed }) => [
                    styles.readMoreInlineBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Read full post"
                >
                  <Text style={styles.readMoreText}>Read more</Text>
                </Pressable>
              )}
            </View>
          )}

          {resolved.mediaUrl && (
              <Pressable
                onPressIn={handlePressOrigin}
                onPress={handleOpenMediaTap}
                disabled={!onOpenMediaPreview}
                style={({ pressed }) => [
                  styles.attachedMediaFrame,
                  { height: attachedFrameHeight },
                  pressed && onOpenMediaPreview && styles.pressedMediaFrame,
                ]}
                accessibilityRole={onOpenMediaPreview ? 'button' : 'none'}
                accessibilityLabel="Preview attached 10 second reel"
              >
                {!imageFailed ? (
                  <Animated.View
                    style={[StyleSheet.absoluteFill, attachedMediaStyle]}
                    pointerEvents="none"
                  >
                    <Image
                      source={{ uri: resolved.mediaUrl }}
                      style={styles.fullBleedImage}
                      resizeMode="cover"
                      onLoad={handleImageLoad}
                      onError={handleImageError}
                    />
                  </Animated.View>
                ) : (
                  <View style={styles.attachedFallback} pointerEvents="none">
                    <CameraIcon size={22} color={COLORS.zincMuted} />
                  </View>
                )}

                {!imageLoaded && !imageFailed && (
                  <Animated.View
                    style={[styles.shimmerOverlay, shimmerStyle]}
                    pointerEvents="none"
                  />
                )}

                {resolved.mediaType === 'reel' && (
                  <>
                    <View style={styles.attachedPlayCenter} pointerEvents="none">
                      <View style={styles.attachedPlayCircle}>
                        <PlayBadgeIcon size={16} color={COLORS.white} />
                      </View>
                    </View>
                    <View style={styles.attachedDurationPill} pointerEvents="none">
                      <PlayBadgeIcon size={9.5} color={COLORS.coralGlow} />
                      <Text style={styles.attachedDurationText}>
                        {attachedDurationLabel}
                      </Text>
                    </View>
                  </>
                )}
              </Pressable>
            )}
        </View>
      )}

      {/* Soft bottom dark gradient scrim for Contributor Tag, Caption, Rail, and Hero CTA legibility */}
      <LinearGradient
        colors={
          isFeedMediaPost
            ? [
                'rgba(9, 9, 11, 0)',
                'rgba(9, 9, 11, 0.42)',
                'rgba(9, 9, 11, 0.88)',
                '#09090B',
              ]
            : [
                'rgba(9, 9, 11, 0)',
                'rgba(9, 9, 11, 0.44)',
                'rgba(9, 9, 11, 0.88)',
                '#09090B',
              ]
        }
        locations={isFeedMediaPost ? [0, 0.42, 0.78, 1] : [0, 0.36, 0.72, 1]}
        style={[
          styles.bottomScrim,
          {
            height: isFeedMediaPost
              ? Math.max(navHeight + 130, feedPostBottom + 16)
              : navHeight + 235,
          },
        ]}
        pointerEvents="none"
      />

      {/* TYPE A HUD: REEL Pill + Equalizer Waveform + Sound Toggle (Non-Home-Feed Full-Bleed Reels only) */}
      {isFullBleedReel && !isHomeFeed && (
        <View
          testID="reel-top-right-hud"
          style={[styles.topRightHudRow, { top: hudTopOffset }]}
          pointerEvents="box-none"
        >
          <GlassSurface
            borderRadius={999}
            pointerEvents="none"
            style={styles.reelBadgePill}
          >
            <View style={styles.equalizerRow}>
              <Animated.View style={[styles.eqBar, eqStyle1]} />
              <Animated.View style={[styles.eqBar, eqStyle2]} />
              <Animated.View style={[styles.eqBar, eqStyle3]} />
            </View>
            <Text style={styles.reelBadgeText}>
              {isPaused ? 'PAUSED' : 'REEL'}
            </Text>
          </GlassSurface>

          <Pressable
            onPress={onToggleMute}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isMuted ? 'Unmute reel audio' : 'Mute reel audio'}
          >
            <GlassSurface
              borderRadius={999}
              pointerEvents="none"
              style={styles.soundTogglePill}
            >
              {isMuted ? (
                <VolumeMutedIcon size={14} color={COLORS.white} />
              ) : (
                <VolumeActiveIcon size={14} color={COLORS.coralGlow} />
              )}
              <Text style={styles.soundToggleText}>
                {isMuted ? 'Muted' : 'Sound On'}
              </Text>
            </GlassSurface>
          </Pressable>
        </View>
      )}

      {/* Unified Reel-Style Bottom-Left Caption (Reels, Standard Photos & Standard Videos) */}
      {((isFullBleedMedia && Boolean(resolved.caption)) ||
        (isFeedMediaPost && hasFeedOverlayCopy)) && (
        <View
          testID="feed-post-caption"
          style={[
            styles.captionOverlayWrap,
            {
              bottom: isPreview
                ? Math.max(insets.bottom, 16) + 108
                : isCollectionViewer
                  ? navHeight + 28
                  : contributorBottom + 48,
              right: isPreview ? 16 : 82,
            },
          ]}
          pointerEvents="box-none"
        >
          <Text style={styles.captionText} numberOfLines={2} pointerEvents="none">
            {isFeedMediaPost ? feedOverlayCopy : resolved.caption}
          </Text>
          {(isFeedMediaPost ? isFeedOverlayLong : resolved.isCaptionLong) &&
            onOpenReadingView && (
              <Pressable
                onPressIn={handlePressOrigin}
                onPress={handleOpenReadMore}
                style={({ pressed }) => [
                  styles.captionMoreBtn,
                  pressed && styles.pressedSoft,
                ]}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={
                  isFeedMediaPost && resolved.layout === 'text_with_media'
                    ? 'Read full post'
                    : 'Read full caption'
                }
              >
                <Text style={styles.captionMoreText}>
                  {isFeedMediaPost ? '... See more' : '... more'}
                </Text>
              </Pressable>
            )}
        </View>
      )}

      {/* Unified Reel-Style Bottom-Left Author Block (Collection Viewer keeps it strictly in bottom dock) */}
      {!isCollectionViewer && (
        <View
          testID="contributor-row"
          style={[styles.contributorRow, { bottom: contributorBottom }]}
          pointerEvents="box-none"
        >
          <View style={styles.avatarAnchor} pointerEvents="box-none">
            <Pressable
              onPress={() => {
                if (isPreview || !onOpenCreatorProfile || shouldSuppressTap?.()) {
                  return;
                }
                triggerLightHaptic();
                onOpenCreatorProfile(drop.author.handle);
              }}
              disabled={isPreview || !onOpenCreatorProfile}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 2 }}
              accessibilityRole={
                onOpenCreatorProfile && !isPreview ? 'button' : 'none'
              }
              accessibilityLabel={`Open profile ${drop.author.handle}`}
            >
              <View
                style={[
                  styles.avatarCircle,
                  { backgroundColor: drop.author.avatarColor },
                ]}
              >
                <Text style={styles.avatarInitials}>{drop.author.initials}</Text>
              </View>
            </Pressable>

            {showQuickFollowBadge && (
              <Animated.View
                style={[styles.quickFollowBadgeWrap, followBadgeAnimStyle]}
              >
                <Pressable
                  onPress={() => {
                    if (morphingFollowCheck || shouldSuppressTap?.()) return;
                    triggerLightHaptic();
                    onQuickFollowCreator?.(drop.author.handle);
                  }}
                  disabled={morphingFollowCheck}
                  hitSlop={10}
                  style={({ pressed }) => [
                    styles.quickFollowBadge,
                    morphingFollowCheck && styles.quickFollowBadgeDone,
                    pressed && styles.quickFollowPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Follow ${drop.author.handle}`}
                >
                  {morphingFollowCheck ? (
                    <CheckIcon size={9.5} color={COLORS.white} />
                  ) : (
                    <PlusIcon size={9.5} color={COLORS.white} />
                  )}
                </Pressable>
              </Animated.View>
            )}
          </View>

          <Pressable
            onPress={() => {
              if (isPreview || !onOpenCreatorProfile || shouldSuppressTap?.()) {
                return;
              }
              triggerLightHaptic();
              onOpenCreatorProfile(drop.author.handle);
            }}
            disabled={isPreview || !onOpenCreatorProfile}
            style={styles.contributorMeta}
            hitSlop={{ top: 6, bottom: 6, left: 2, right: 6 }}
            accessibilityRole={
              onOpenCreatorProfile && !isPreview ? 'button' : 'none'
            }
            accessibilityLabel={`View creator ${drop.author.handle}`}
          >
            <Text style={styles.authorHandle} numberOfLines={1}>
              {drop.author.handle}
            </Text>
            <Text style={styles.authorLocationTime} numberOfLines={1}>
              {drop.author.city} · {drop.timeAgo}
            </Text>
          </Pressable>
        </View>
      )}

      {/* TYPE A HUD: Live Ticking Timestamp + Smooth Scrubber Bar above Hero CTA Dock */}
      {isFullBleedReel && (
        <View
          style={[styles.reelScrubberContainer, { bottom: scrubberBottom }]}
          pointerEvents="none"
        >
          <View style={styles.reelTimestampRow}>
            <Text style={styles.reelTimestampText}>
              {formatDurationMMSS(currentSec)} / {formatDurationMMSS(reelDurationSec)}
            </Text>
          </View>
          <View style={styles.reelProgressTrack}>
            <View
              style={[
                styles.reelProgressFill,
                { width: `${Math.round(reelProgressRatio * 1000) / 10}%` },
              ]}
            />
          </View>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.obsidian,
    overflow: 'hidden',
  },
  videoCinemaColumn: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
  },
  videoActionStrip: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  videoAuthorGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  videoAvatarWrap: {
    position: 'relative',
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  videoAvatarInitials: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.white,
  },
  videoAuthorMeta: {
    flex: 1,
    minWidth: 0,
  },
  videoAuthorHandle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  videoAuthorSub: {
    marginTop: 1,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  viewerVideoBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  viewerVideoBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 0.35,
    color: COLORS.zincLight,
    fontVariant: ['tabular-nums'],
  },
  videoActionBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  videoSparkPill: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    justifyContent: 'center',
  },
  videoSparkPillActive: {
    backgroundColor: 'rgba(255, 79, 43, 0.16)',
    borderColor: COLORS.coralBorder,
  },
  videoSparkInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  videoSparkCountText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  videoSparkCountActive: {
    color: COLORS.coralGlow,
  },
  videoThreadPill: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  videoThreadIconWrap: {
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
  videoCircleActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoDescriptionBlock: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  videoDescTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.white,
    marginBottom: 4,
  },
  videoDescBody: {
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    lineHeight: 21,
    color: 'rgba(255, 255, 255, 0.86)',
  },
  videoReadMoreBtn: {
    alignSelf: 'flex-start',
    marginTop: 4,
    minHeight: 28,
    justifyContent: 'center',
    paddingRight: 16,
  },
  fullBleedImage: {
    width: '100%',
    height: '100%',
  },
  shimmerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: COLORS.coral,
  },
  fallbackFrameWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackFrameBox: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    gap: 8,
  },
  fallbackFrameText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.zincLight,
  },
  centerPlayOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPulseCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: 'rgba(18, 18, 22, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Frameless Editorial Typography Zones (Layout A & Layout C)
  textSafeZone: {
    flex: 1,
    paddingLeft: 22,
  },
  textWithMediaZone: {
    flex: 1,
    paddingLeft: 22,
    justifyContent: 'center',
  },
  naturalTitle: {
    fontFamily: FONTS.bold,
    fontSize: 21,
    lineHeight: 28,
    letterSpacing: -0.25,
    color: COLORS.white,
    marginBottom: 10,
  },
  naturalTitleCompact: {
    fontSize: 19.5,
    lineHeight: 26,
    marginBottom: 8,
  },
  shortBodyText: {
    fontFamily: FONTS.semiBold,
    fontSize: 21,
    lineHeight: 30,
    letterSpacing: -0.25,
    color: COLORS.white,
  },
  shortBodyCompact: {
    fontSize: 19,
    lineHeight: 27,
  },
  editorialBodyText: {
    fontFamily: FONTS.regular,
    fontSize: 16.5,
    lineHeight: 25.5,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  editorialBodyCompact: {
    fontSize: 15.5,
    lineHeight: 24,
  },
  longTextBlock: {
    alignItems: 'flex-start',
  },
  longTextFadeWrap: {
    position: 'relative',
    width: '100%',
  },
  longTextBottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 30,
  },
  readMoreBtn: {
    marginTop: 6,
    minHeight: 38,
    justifyContent: 'center',
    paddingRight: 16,
  },
  readMoreInlineBtn: {
    alignSelf: 'flex-start',
    marginTop: 4,
    minHeight: 34,
    justifyContent: 'center',
    paddingRight: 16,
  },
  readMoreText: {
    fontFamily: FONTS.semiBold,
    fontSize: 14.5,
    color: COLORS.coralGlow,
  },
  attachedStatusBody: {
    fontFamily: FONTS.regular,
    fontSize: 16,
    lineHeight: 23.5,
    color: 'rgba(255, 255, 255, 0.90)',
  },
  attachedStatusBodyCompact: {
    fontSize: 15,
    lineHeight: 22,
  },
  // Unified Instagram / Facebook-style Feed Post (Standard Photo & Video)
  feedPostColumn: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    backgroundColor: '#09090B',
  },
  feedPostHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 10,
  },
  feedPostAuthorTap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  feedPostAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexShrink: 0,
  },
  feedPostAvatarText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.white,
  },
  feedPostAuthorMeta: {
    flex: 1,
    minWidth: 0,
  },
  feedPostHandle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    lineHeight: 18,
    color: COLORS.white,
    letterSpacing: -0.1,
  },
  feedPostSubmeta: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    lineHeight: 15,
    color: COLORS.zincMuted,
  },
  feedPostHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  feedPostMoreBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedPostTextAbove: {
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  feedPostTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16.5,
    lineHeight: 22,
    color: COLORS.white,
    letterSpacing: -0.15,
    marginBottom: 4,
  },
  feedPostBody: {
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    lineHeight: 20.5,
    color: 'rgba(255, 255, 255, 0.92)',
  },
  feedPostMediaSeam: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderRadius: 0,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#09090B',
    overflow: 'hidden',
  },
  feedPostFallbackStage: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#101014',
    gap: 8,
  },
  feedPostCaptionWrap: {
    paddingLeft: 14,
    paddingRight: 14,
    paddingTop: 10,
    paddingBottom: 4,
  },
  feedPostCaptionRailClear: {
    paddingRight: 76,
  },
  feedPostCaptionText: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  feedPostReadMore: {
    alignSelf: 'flex-start',
    paddingTop: 3,
    paddingBottom: 2,
    paddingRight: 12,
  },
  feedPostReadMoreText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.zincMuted,
  },
  standardPhotoFrame: {
    borderRadius: 0,
    borderWidth: 0,
    marginHorizontal: 0,
    paddingHorizontal: 0,
    overflow: 'hidden',
    backgroundColor: '#09090B',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  standardPhotoInner: {
    width: '100%',
    height: '100%',
  },
  standardPhotoImage: {
    width: '100%',
    height: '100%',
  },
  attachedMediaFrame: {
    marginTop: 12,
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: '#121216',
    position: 'relative',
  },
  pressedMediaFrame: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  attachedFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachedPlayCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachedPlayCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  attachedDurationPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.80)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  attachedDurationText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  captionOverlayWrap: {
    position: 'absolute',
    left: 16,
    zIndex: 14,
  },
  captionText: {
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.92)',
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  captionMoreBtn: {
    alignSelf: 'flex-start',
    paddingTop: 3,
    paddingBottom: 4,
    paddingRight: 12,
  },
  captionMoreText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13.5,
    color: COLORS.coralGlow,
  },
  bottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  topRightHudRow: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 18,
  },
  reelBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderColor: COLORS.coralBorder,
  },
  equalizerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 13,
  },
  eqBar: {
    width: 2.5,
    borderRadius: 1.5,
    backgroundColor: COLORS.coral,
  },
  reelBadgeText: {
    fontFamily: FONTS.extraBold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    color: COLORS.white,
  },
  soundTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: COLORS.glassSurfaceSheet,
  },
  soundToggleText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.zincLight,
  },
  contributorRow: {
    position: 'absolute',
    left: 16,
    right: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 12,
  },
  avatarAnchor: {
    position: 'relative',
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.32)',
  },
  quickFollowBadgeWrap: {
    position: 'absolute',
    right: -3,
    bottom: -2,
    zIndex: 15,
  },
  quickFollowBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.coral,
    borderWidth: 1.5,
    borderColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickFollowBadgeDone: {
    backgroundColor: COLORS.liveGreen,
  },
  quickFollowPressed: {
    transform: [{ scale: 0.9 }],
  },
  avatarInitials: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.white,
    letterSpacing: 0.4,
  },
  contributorMeta: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  authorHandle: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
    lineHeight: 18,
    color: COLORS.white,
  },
  authorLocationTime: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.zincMuted,
    marginTop: 1,
  },
  reelScrubberContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 16,
  },
  reelTimestampRow: {
    marginBottom: 5,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  reelTimestampText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.zincLight,
    fontVariant: ['tabular-nums'],
  },
  reelProgressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  reelProgressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: COLORS.coral,
  },
  pressedSoft: {
    opacity: 0.78,
  },
});
