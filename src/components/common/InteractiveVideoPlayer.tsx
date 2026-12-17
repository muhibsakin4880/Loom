import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Image,
  ImageLoadEvent,
  ImageStyle,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, FONTS } from '../../theme/tokens';
import { formatDurationMMSS } from '../../utils/format';
import { triggerLightHaptic } from '../../utils/haptics';
import {
  computeFeedMediaBox,
  DEFAULT_VIDEO_FALLBACK_RATIO,
  extractImageLoadAspectRatio,
  getCachedAspectRatio,
  probeImageAspectRatio,
} from '../../utils/mediaAspectRatio';
import {
  FullscreenExpandIcon,
  LandscapeVideoIcon,
  PauseIcon,
  PlayBadgeIcon,
  VolumeActiveIcon,
  VolumeMutedIcon,
} from '../icons/LoomIcons';

export interface VideoPlaybackSnapshot {
  elapsedMs: number;
  isPaused: boolean;
  playbackRate: number;
}

export interface VideoSyncSignal extends VideoPlaybackSnapshot {
  dropId: string;
  ts: number;
}

interface VideoSeekBarProps {
  currentRatio: number;
  durationSec: number;
  currentSec: number;
  isScrubbing: boolean;
  onScrubStart: (initialRatio: number) => void;
  onScrubMove: (nextRatio: number) => void;
  onScrubEnd: (finalRatio: number) => void;
}

/**
 * Shared gesture-safe horizontal timeline scrubber used inside both the
 * inline in-frame Video player and the Fullscreen Cinema player.
 */
export const VideoSeekBar: React.FC<VideoSeekBarProps> = ({
  currentRatio,
  durationSec,
  currentSec,
  isScrubbing,
  onScrubStart,
  onScrubMove,
  onScrubEnd,
}) => {
  const [trackWidth, setTrackWidth] = useState(200);
  const trackRef = useRef<React.ComponentRef<typeof View>>(null);
  const trackWidthRef = useRef(200);
  const trackPageXRef = useRef(0);
  const scrubRatioRef = useRef(currentRatio);

  const computeRatioFromClientX = useCallback((clientX: number): number => {
    const el = trackRef.current as unknown as {
      getBoundingClientRect?: () => DOMRect;
    } | null;
    if (Platform.OS === 'web' && el && typeof el.getBoundingClientRect === 'function') {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      }
    }
    const w = Math.max(1, trackWidthRef.current);
    return Math.max(0, Math.min(1, (clientX - trackPageXRef.current) / w));
  }, []);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => Platform.OS !== 'web',
        onStartShouldSetPanResponderCapture: () => Platform.OS !== 'web',
        onMoveShouldSetPanResponder: () => Platform.OS !== 'web',
        onMoveShouldSetPanResponderCapture: () => Platform.OS !== 'web',
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          const fallbackRatio = Math.max(
            0,
            Math.min(1, (evt.nativeEvent.locationX ?? 0) / Math.max(1, trackWidthRef.current)),
          );
          scrubRatioRef.current = fallbackRatio;
          onScrubStart(fallbackRatio);
          trackRef.current?.measureInWindow(
            (x: number, _y: number, measuredW: number) => {
              if (measuredW > 0) {
                trackWidthRef.current = measuredW;
                setTrackWidth(measuredW);
              }
              trackPageXRef.current = x;
              const precise = Math.max(
                0,
                Math.min(
                  1,
                  (evt.nativeEvent.pageX - x) /
                    Math.max(1, measuredW || trackWidthRef.current),
                ),
              );
              scrubRatioRef.current = precise;
              onScrubMove(precise);
            },
          );
        },
        onPanResponderMove: (evt) => {
          const next = computeRatioFromClientX(evt.nativeEvent.pageX);
          scrubRatioRef.current = next;
          onScrubMove(next);
        },
        onPanResponderRelease: (evt) => {
          const next = computeRatioFromClientX(evt.nativeEvent.pageX);
          scrubRatioRef.current = next;
          onScrubEnd(next);
          triggerLightHaptic();
        },
        onPanResponderTerminate: () => {
          onScrubEnd(scrubRatioRef.current);
        },
      }),
    [computeRatioFromClientX, onScrubEnd, onScrubMove, onScrubStart],
  );

  const handleWebPointerDown = useCallback(
    (e: unknown) => {
      if (Platform.OS !== 'web') return;
      const evt = e as {
        stopPropagation?: () => void;
        preventDefault?: () => void;
        clientX?: number;
        nativeEvent?: { pageX?: number };
      };
      evt.stopPropagation?.();
      evt.preventDefault?.();

      const startX = evt.clientX ?? evt.nativeEvent?.pageX ?? 0;
      const initial = computeRatioFromClientX(startX);
      scrubRatioRef.current = initial;
      onScrubStart(initial);

      const handleMove = (moveEvt: PointerEvent) => {
        moveEvt.stopPropagation();
        const next = computeRatioFromClientX(moveEvt.clientX);
        scrubRatioRef.current = next;
        onScrubMove(next);
      };

      const finish = (upEvt?: PointerEvent) => {
        if (upEvt) {
          upEvt.stopPropagation();
          const finalRatio = computeRatioFromClientX(upEvt.clientX);
          scrubRatioRef.current = finalRatio;
          onScrubEnd(finalRatio);
        } else {
          onScrubEnd(scrubRatioRef.current);
        }
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [computeRatioFromClientX, onScrubEnd, onScrubMove, onScrubStart],
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      trackWidthRef.current = w;
      setTrackWidth(w);
    }
  };

  const clamped = Math.max(0, Math.min(1, currentRatio));
  const fillWidthPx = Math.max(0, Math.min(trackWidth, clamped * trackWidth));

  return (
    <View
      testID="video-seek-bar"
      ref={trackRef}
      onLayout={handleLayout}
      {...panResponder.panHandlers}
      {...(Platform.OS === 'web'
        ? ({
            onPointerDown: handleWebPointerDown,
            onMouseDown: (e: { stopPropagation?: () => void }) =>
              e.stopPropagation?.(),
          } as Record<string, unknown>)
        : {})}
      style={[
        styles.seekHitArea,
        Platform.OS === 'web' &&
          ({ touchAction: 'none', userSelect: 'none' } as unknown as ViewStyle),
      ]}
      accessibilityRole="adjustable"
      accessibilityLabel="Video timeline scrubber"
      accessibilityValue={{
        min: 0,
        max: durationSec,
        now: currentSec,
      }}
    >
      <View style={styles.seekTrackBg}>
        <View
          style={[
            styles.seekTrackFill,
            { width: `${Math.round(clamped * 1000) / 10}%` },
          ]}
        />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.seekThumb,
          isScrubbing && styles.seekThumbActive,
          { left: Math.max(-6, fillWidthPx - (isScrubbing ? 8 : 6)) },
        ]}
      />
    </View>
  );
};

interface InteractiveVideoPlayerProps {
  dropId?: string;
  uri?: string;
  backdropGradient: readonly [string, string, string];
  durationSec: number;
  aspectRatio?: number;
  maxWidth: number;
  maxHeight?: number;
  edgeToEdge?: boolean;
  showAmbientGlow?: boolean;
  /** Extra right inset for bottom in-frame controls so they clear a right-side vertical rail. */
  controlsRightInset?: number;
  isActive: boolean;
  /** When false (Autoplay Off), video starts paused on frame 1 until tapped. */
  autoplayEnabled?: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  shouldSuppressTap?: () => boolean;
  onScrubStateChange?: (isScrubbing: boolean) => void;
  onOpenFullscreen?: (snapshot: VideoPlaybackSnapshot) => void;
  syncSignal?: VideoSyncSignal | null;
  splashReplayKey?: number;
  testID?: string;
}

export const InteractiveVideoPlayer: React.FC<InteractiveVideoPlayerProps> = React.memo(({
  dropId,
  uri,
  backdropGradient,
  durationSec,
  aspectRatio = 16 / 9,
  maxWidth,
  maxHeight,
  edgeToEdge = false,
  showAmbientGlow = false,
  controlsRightInset = 0,
  isActive,
  autoplayEnabled = true,
  isMuted,
  onToggleMute,
  shouldSuppressTap,
  onScrubStateChange,
  onOpenFullscreen,
  syncSignal,
  splashReplayKey = 0,
  testID = 'interactive-video-player',
}) => {
  const safeDurationSec = Math.max(1, Math.round(durationSec));
  const durationMs = safeDurationSec * 1000;
  const fallbackRatio =
    aspectRatio > 0 ? aspectRatio : DEFAULT_VIDEO_FALLBACK_RATIO;

  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [naturalRatio, setNaturalRatio] = useState<number | null>(() =>
    getCachedAspectRatio(uri),
  );
  const [isPaused, setIsPaused] = useState(!autoplayEnabled);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showControls, setShowControls] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);

  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const lastTickRef = useRef(Date.now());
  const elapsedRef = useRef(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAppliedSyncRef = useRef<number>(0);

  elapsedRef.current = elapsedMs;

  const clearAutoHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleAutoHide = useCallback(() => {
    clearAutoHideTimer();
    hideTimerRef.current = setTimeout(() => {
      setShowControls(false);
    }, 2500);
  }, [clearAutoHideTimer]);

  useEffect(() => {
    setImageLoaded(false);
    setImageFailed(false);
    setNaturalRatio(getCachedAspectRatio(uri));
    setIsPaused(!autoplayEnabled);
    setElapsedMs(0);
    setPlaybackRate(1);
    setShowControls(false);
    setScrubRatio(null);
    setIsScrubbing(false);
    clearAutoHideTimer();
  }, [autoplayEnabled, clearAutoHideTimer, dropId, durationMs, uri]);

  useEffect(() => {
    if (splashReplayKey > 0) {
      setIsPaused(!autoplayEnabled);
      setElapsedMs(0);
      setShowControls(false);
    }
  }, [autoplayEnabled, splashReplayKey]);

  // Apply seamless timestamp + pause + rate sync returning from Fullscreen Cinema
  useEffect(() => {
    if (
      syncSignal &&
      dropId &&
      syncSignal.dropId === dropId &&
      syncSignal.ts !== lastAppliedSyncRef.current
    ) {
      lastAppliedSyncRef.current = syncSignal.ts;
      setElapsedMs(Math.max(0, Math.min(durationMs - 1, syncSignal.elapsedMs)));
      setIsPaused(syncSignal.isPaused);
      setPlaybackRate(syncSignal.playbackRate);
      if (syncSignal.isPaused) {
        clearAutoHideTimer();
        setShowControls(true);
      }
    }
  }, [clearAutoHideTimer, dropId, durationMs, syncSignal]);

  // Auto-hide controls 2.5s after play starts or user interacts while playing
  useEffect(() => {
    if (isPaused || isScrubbing) {
      clearAutoHideTimer();
      return;
    }
    if (showControls && isActive) {
      scheduleAutoHide();
      return () => clearAutoHideTimer();
    }
    clearAutoHideTimer();
    return undefined;
  }, [clearAutoHideTimer, isActive, isPaused, isScrubbing, scheduleAutoHide, showControls]);

  // Real-time simulated playback ticking ONLY on visible centered active slide
  useEffect(() => {
    const shouldPlay = isActive && !isPaused && !isScrubbing;
    if (!shouldPlay) return undefined;

    lastTickRef.current = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = (now - lastTickRef.current) * playbackRate;
      lastTickRef.current = now;
      setElapsedMs((prev) => (prev + delta) % durationMs);
    }, 200);

    return () => clearInterval(timer);
  }, [durationMs, isActive, isPaused, isScrubbing, playbackRate]);

  useEffect(() => {
    if (!uri) return;
    return probeImageAspectRatio(uri, (ratio) => {
      setNaturalRatio((prev) =>
        prev !== null && Math.abs(prev - ratio) <= 0.01 ? prev : ratio,
      );
    });
  }, [uri]);

  useEffect(() => {
    return () => {
      clearAutoHideTimer();
      onScrubStateChange?.(false);
    };
  }, [clearAutoHideTimer, onScrubStateChange]);

  const effectiveRatio = naturalRatio ?? fallbackRatio;
  const safeStageWidth = Math.max(200, Math.round(maxWidth));

  // Compute exact natural aspect-ratio dimensions (full width when fitting inside safe stage & 4:5;
  // clamped cleanly to maxHeight otherwise so contain preserves 100% of pixels with zero side-cropping).
  const { width: frameWidth, height: frameHeight } = useMemo(
    () =>
      computeFeedMediaBox(
        safeStageWidth,
        maxHeight ?? Math.round(safeStageWidth / 0.8),
        effectiveRatio,
      ),
    [effectiveRatio, maxHeight, safeStageWidth],
  );

  const controlsVisible = showControls || isPaused || isScrubbing;

  const handleSurfacePressIn = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    pressOriginRef.current = { x: pageX, y: pageY };
  };

  const handleSurfacePress = (e: GestureResponderEvent) => {
    if (shouldSuppressTap?.()) return;
    const origin = pressOriginRef.current;
    pressOriginRef.current = null;
    if (origin) {
      const dx = Math.abs(e.nativeEvent.pageX - origin.x);
      const dy = Math.abs(e.nativeEvent.pageY - origin.y);
      if (dx > 8 || dy > 8) return;
    }
    triggerLightHaptic();
    if (isPaused) {
      // If paused, tapping surface resumes and schedules auto-hide cleanly
      setIsPaused(false);
      setShowControls(true);
      return;
    }
    setShowControls((prev) => !prev);
  };

  const handleTogglePlayPause = () => {
    triggerLightHaptic();
    setIsPaused((prev) => {
      const nextPaused = !prev;
      setShowControls(true);
      return nextPaused;
    });
  };

  const handleScrubStart = useCallback(
    (ratio: number) => {
      clearAutoHideTimer();
      setShowControls(true);
      setIsScrubbing(true);
      setScrubRatio(ratio);
      onScrubStateChange?.(true);
    },
    [clearAutoHideTimer, onScrubStateChange],
  );

  const handleScrubMove = useCallback((ratio: number) => {
    setScrubRatio(ratio);
  }, []);

  const handleScrubEnd = useCallback(
    (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      setElapsedMs(Math.round(clamped * durationMs));
      setScrubRatio(null);
      setIsScrubbing(false);
      onScrubStateChange?.(false);
      if (!isPaused) {
        scheduleAutoHide();
      }
    },
    [durationMs, isPaused, onScrubStateChange, scheduleAutoHide],
  );

  const currentRatio =
    scrubRatio !== null
      ? scrubRatio
      : Math.max(0, Math.min(1, elapsedMs / durationMs));
  const currentSec = Math.min(
    safeDurationSec,
    Math.floor((currentRatio * durationMs + 250) / 1000),
  );
  const ambientTintTop = backdropGradient[0] ?? '#16161C';
  const ambientTintBottom = backdropGradient[1] ?? '#101014';

  return (
    <View
      style={[styles.stageRoot, { width: safeStageWidth }]}
      testID={testID}
    >
      {/* Subtle Ambient Cinema Glow bleeding smoothly above & below the stage */}
      {showAmbientGlow && (
        <>
          <LinearGradient
            colors={['rgba(9, 9, 11, 0)', `${ambientTintTop}66`]}
            locations={[0, 1]}
            style={[styles.ambientGlowTop, { width: frameWidth }]}
            pointerEvents="none"
          />
          <LinearGradient
            colors={[`${ambientTintBottom}5C`, 'rgba(9, 9, 11, 0)']}
            locations={[0, 1]}
            style={[styles.ambientGlowBottom, { width: frameWidth }]}
            pointerEvents="none"
          />
        </>
      )}

      {/* Natural Aspect-Ratio Video Container */}
      <View
        testID="video-media-frame"
        style={[
          styles.videoFrame,
          edgeToEdge ? styles.videoFrameEdge : styles.videoFrameRounded,
          { width: frameWidth, height: frameHeight },
        ]}
      >
        {(!edgeToEdge || showAmbientGlow) && (
          <LinearGradient colors={backdropGradient} style={StyleSheet.absoluteFill} />
        )}

        {uri && !imageFailed ? (
          <Image
            source={{ uri }}
            style={[
              styles.videoPoster,
              Platform.OS === 'web' &&
                ({ objectFit: 'contain' } as unknown as ImageStyle),
            ]}
            resizeMode="contain"
            onLoad={(e: ImageLoadEvent) => {
              const measured = extractImageLoadAspectRatio(e, uri);
              if (measured !== null) {
                setNaturalRatio((prev) =>
                  prev !== null && Math.abs(prev - measured) <= 0.01
                    ? prev
                    : measured,
                );
              }
              setImageLoaded(true);
            }}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={styles.fallbackStage}>
            <LandscapeVideoIcon size={30} color={COLORS.zincLight} />
          </View>
        )}

        {!imageLoaded && !imageFailed && (
          <View style={styles.loadingVeil} pointerEvents="none" />
        )}

        {/* Full-Surface Tap Layer to Toggle Controls (swipe-safe) */}
        <Pressable
          testID="video-tap-surface"
          onPressIn={handleSurfacePressIn}
          onPress={handleSurfacePress}
          style={[
            styles.tapSurface,
            Platform.OS === 'web' &&
              ({ outlineStyle: 'none', touchAction: 'auto' } as unknown as ViewStyle),
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            controlsVisible
              ? 'Hide video controls'
              : `Show video controls, ${formatDurationMMSS(safeDurationSec)}`
          }
        />

        {/* PLAYING IDLE STATE: Clean edge-anchored mute pill + razor-thin 2.5px coral line */}
        {!controlsVisible && (
          <>
            <Pressable
              testID="video-idle-mute-btn"
              onPress={() => {
                triggerLightHaptic();
                onToggleMute();
              }}
              hitSlop={8}
              style={({ pressed }) => [
                styles.idleMutePill,
                controlsRightInset > 0 && {
                  right:
                    10 +
                    Math.max(
                      0,
                      controlsRightInset -
                        Math.floor((safeStageWidth - frameWidth) / 2),
                    ),
                },
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
            >
              {isMuted ? (
                <VolumeMutedIcon size={14} color={COLORS.white} />
              ) : (
                <VolumeActiveIcon size={14} color={COLORS.coralGlow} />
              )}
            </Pressable>
            <View
              testID="video-idle-progress-track"
              style={styles.idleProgressTrack}
              pointerEvents="none"
            >
              <View
                style={[
                  styles.idleProgressFill,
                  { width: `${Math.round(currentRatio * 1000) / 10}%` },
                ]}
              />
            </View>
          </>
        )}

        {/* ACTIVE CONTROLS OVERLAY (Auto-hides 2.5s while playing; stays visible while paused) */}
        {controlsVisible && (
          <View style={styles.controlsOverlay} pointerEvents="box-none">
            <LinearGradient
              colors={[
                'rgba(0, 0, 0, 0.14)',
                'rgba(0, 0, 0, 0.08)',
                'rgba(0, 0, 0, 0.72)',
              ]}
              locations={[0, 0.45, 1]}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />

            {/* Single Center 52px Translucent Play / Pause Circle */}
            <View style={styles.centerBtnWrap} pointerEvents="box-none">
              <Pressable
                testID="video-center-play-btn"
                onPress={handleTogglePlayPause}
                hitSlop={10}
                style={({ pressed }) => [
                  styles.centerPlayCircle,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel={isPaused ? 'Play video' : 'Pause video'}
              >
                {isPaused ? (
                  <PlayBadgeIcon size={22} color={COLORS.white} />
                ) : (
                  <PauseIcon size={21} color={COLORS.white} />
                )}
              </Pressable>
            </View>

            {/* Bottom In-Frame Scrubber + Timestamp + Mute + Fullscreen */}
            <View
              style={[
                styles.bottomInFrameBar,
                controlsRightInset > 0 && {
                  paddingRight:
                    14 +
                    Math.max(
                      0,
                      controlsRightInset -
                        Math.floor((safeStageWidth - frameWidth) / 2),
                    ),
                },
              ]}
              pointerEvents="box-none"
            >
              <VideoSeekBar
                currentRatio={currentRatio}
                durationSec={safeDurationSec}
                currentSec={currentSec}
                isScrubbing={isScrubbing}
                onScrubStart={handleScrubStart}
                onScrubMove={handleScrubMove}
                onScrubEnd={handleScrubEnd}
              />

              <View style={styles.bottomMetaRow} pointerEvents="box-none">
                <Text style={styles.timeReadout}>
                  {formatDurationMMSS(currentSec)} / {formatDurationMMSS(safeDurationSec)}
                </Text>

                <View style={styles.rightIconGroup}>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      onToggleMute();
                      if (!isPaused) scheduleAutoHide();
                    }}
                    style={({ pressed }) => [
                      styles.inFrameActionBtn,
                      pressed && styles.pressedSoft,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
                  >
                    {isMuted ? (
                      <VolumeMutedIcon size={17} color={COLORS.white} />
                    ) : (
                      <VolumeActiveIcon size={17} color={COLORS.coralGlow} />
                    )}
                  </Pressable>

                  {onOpenFullscreen && (
                    <Pressable
                      testID="video-fullscreen-btn"
                      onPress={() => {
                        triggerLightHaptic();
                        onOpenFullscreen({
                          elapsedMs: elapsedRef.current,
                          isPaused,
                          playbackRate,
                        });
                      }}
                      style={({ pressed }) => [
                        styles.inFrameActionBtn,
                        pressed && styles.pressedSoft,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Open fullscreen video"
                    >
                      <FullscreenExpandIcon size={17} color={COLORS.white} />
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  stageRoot: {
    alignSelf: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  ambientGlowTop: {
    position: 'absolute',
    top: -46,
    left: 0,
    height: 46,
  },
  ambientGlowBottom: {
    position: 'absolute',
    bottom: -48,
    left: 0,
    height: 48,
  },
  videoFrame: {
    overflow: 'hidden',
    backgroundColor: '#09090B',
    position: 'relative',
  },
  videoFrameEdge: {
    borderRadius: 0,
    borderWidth: 0,
  },
  videoFrameRounded: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  videoPoster: {
    width: '100%',
    height: '100%',
  },
  fallbackStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingVeil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  tapSurface: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 4,
  },
  idleMutePill: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(9, 9, 11, 0.64)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 8,
  },
  idleProgressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    zIndex: 6,
  },
  idleProgressFill: {
    height: '100%',
    backgroundColor: COLORS.coral,
  },
  controlsOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    justifyContent: 'space-between',
  },
  centerBtnWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 22,
  },
  centerPlayCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(18, 18, 22, 0.66)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomInFrameBar: {
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  bottomMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -2,
  },
  timeReadout: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  rightIconGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  inFrameActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekHitArea: {
    width: '100%',
    height: 28,
    justifyContent: 'center',
    position: 'relative',
    cursor: Platform.OS === 'web' ? ('pointer' as unknown as undefined) : undefined,
  },
  seekTrackBg: {
    height: 3.5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    overflow: 'hidden',
  },
  seekTrackFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.coral,
  },
  seekThumb: {
    position: 'absolute',
    top: 8,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.coral,
    borderWidth: 2,
    borderColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.45,
    shadowRadius: 3,
    elevation: 4,
  },
  seekThumbActive: {
    top: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  pressedSoft: {
    opacity: 0.78,
    transform: [{ scale: 0.94 }],
  },
});
