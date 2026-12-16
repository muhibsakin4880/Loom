import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useViewportDimensions } from '../../utils/webLayout';
import { LinearGradient } from 'expo-linear-gradient';
import { EdgeInsets } from 'react-native-safe-area-context';
import { DropItem } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { resolveDropContent } from '../../utils/dropContent';
import { formatDurationMMSS } from '../../utils/format';
import { triggerLightHaptic } from '../../utils/haptics';
import {
  CloseIcon,
  FullscreenShrinkIcon,
  LandscapeVideoIcon,
  PauseIcon,
  PlayBadgeIcon,
  VolumeActiveIcon,
  VolumeMutedIcon,
} from '../icons/LoomIcons';
import {
  VideoPlaybackSnapshot,
  VideoSeekBar,
} from './InteractiveVideoPlayer';
import { SmoothTransitionOverlay } from './SmoothTransitionOverlay';

export interface FullscreenVideoSession extends VideoPlaybackSnapshot {
  drop: DropItem;
  channelTitle: string;
}

interface FullscreenVideoModalProps {
  session: FullscreenVideoSession | null;
  insets: EdgeInsets;
  isMuted: boolean;
  onToggleMute: () => void;
  onCloseSync: (
    snapshot: VideoPlaybackSnapshot & { dropId: string },
  ) => void;
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const;

export const FullscreenVideoModal: React.FC<FullscreenVideoModalProps> =
  React.memo(({
    session: propSession,
    insets,
    isMuted,
    onToggleMute,
    onCloseSync,
  }) => {
    const { width, height } = useViewportDimensions();

    const cachedSessionRef = useRef<FullscreenVideoSession | null>(null);
    if (propSession) cachedSessionRef.current = propSession;
    const session = propSession ?? cachedSessionRef.current;

    const resolved = session ? resolveDropContent(session.drop) : null;
    const safeDurationSec = Math.max(1, Math.round(resolved?.durationSec ?? 84));
    const durationMs = safeDurationSec * 1000;
    const aspectRatio = resolved?.aspectRatio ?? 16 / 9;

    const [isPaused, setIsPaused] = useState(false);
    const [elapsedMs, setElapsedMs] = useState(0);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [showControls, setShowControls] = useState(true);
    const [isScrubbing, setIsScrubbing] = useState(false);
    const [scrubRatio, setScrubRatio] = useState<number | null>(null);
    const [skipFeedback, setSkipFeedback] = useState<'back' | 'forward' | null>(
      null,
    );
    const [imageFailed, setImageFailed] = useState(false);
    const [isExiting, setIsExiting] = useState(false);

    const lastTickRef = useRef(Date.now());
    const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const skipFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastTapRef = useRef<{ time: number; zone: 'left' | 'center' | 'right' } | null>(
      null,
    );
    const elapsedRef = useRef(0);
    const isPausedRef = useRef(false);
    const rateRef = useRef(1);

    elapsedRef.current = elapsedMs;
    isPausedRef.current = isPaused;
    rateRef.current = playbackRate;

    const visible = propSession !== null;

    const clearTimers = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (singleTapTimerRef.current) {
      clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }
    if (skipFlashTimerRef.current) {
      clearTimeout(skipFlashTimerRef.current);
      skipFlashTimerRef.current = null;
    }
  }, []);

  const scheduleAutoHide = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = setTimeout(() => {
      setShowControls(false);
    }, 2500);
  }, []);

  useEffect(() => {
    if (propSession) {
      setIsPaused(propSession.isPaused);
      setElapsedMs(Math.max(0, Math.min(durationMs - 1, propSession.elapsedMs)));
      setPlaybackRate(propSession.playbackRate || 1);
      setShowControls(true);
      setScrubRatio(null);
      setIsScrubbing(false);
      setSkipFeedback(null);
      setImageFailed(false);
      setIsExiting(false);
    } else {
      clearTimers();
    }
  }, [clearTimers, durationMs, propSession]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleCloseComplete = useCallback(() => {
    const active = propSession ?? cachedSessionRef.current;
    if (!active) return;
    clearTimers();
    onCloseSync({
      dropId: active.drop.id,
      elapsedMs: elapsedRef.current,
      isPaused: isPausedRef.current,
      playbackRate: rateRef.current,
    });
  }, [clearTimers, onCloseSync, propSession]);

  useEffect(() => {
    if (!visible || isExiting || isPaused || isScrubbing) {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      return undefined;
    }
    if (showControls) {
      scheduleAutoHide();
    }
    return undefined;
  }, [isExiting, isPaused, isScrubbing, scheduleAutoHide, showControls, visible]);

  // Real-time simulated playback synced with active playback speed
  useEffect(() => {
    if (!visible || isExiting || isPaused || isScrubbing) return undefined;

    lastTickRef.current = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = (now - lastTickRef.current) * playbackRate;
      lastTickRef.current = now;
      setElapsedMs((prev) => (prev + delta) % durationMs);
    }, 200);

    return () => clearInterval(timer);
  }, [durationMs, isExiting, isPaused, isScrubbing, playbackRate, visible]);

  const stageDims = useMemo(() => {
    const safeW = Math.max(240, width);
    const safeH = Math.max(220, height);
    const byWidthH = Math.round(safeW / aspectRatio);
    if (byWidthH <= safeH) {
      return { w: safeW, h: byWidthH };
    }
    return { w: Math.round(safeH * aspectRatio), h: safeH };
  }, [aspectRatio, height, width]);

  const triggerSkip = useCallback(
    (direction: 'back' | 'forward') => {
      triggerLightHaptic();
      setElapsedMs((prev) => {
        if (direction === 'back') {
          return Math.max(0, prev - 10000);
        }
        return Math.min(Math.max(0, durationMs - 250), prev + 10000);
      });
      setSkipFeedback(direction);
      if (skipFlashTimerRef.current) {
        clearTimeout(skipFlashTimerRef.current);
      }
      skipFlashTimerRef.current = setTimeout(() => {
        setSkipFeedback(null);
      }, 650);
    },
    [durationMs],
  );

  const handleStageTap = (e: GestureResponderEvent) => {
    const ne = e.nativeEvent as unknown as {
      pageX?: number;
      clientX?: number;
      locationX?: number;
    };
    const tapX = ne.pageX ?? ne.clientX ?? ne.locationX ?? width / 2;
    const relX = width > 0 ? tapX / width : 0.5;
    const zone: 'left' | 'center' | 'right' =
      relX < 0.36 ? 'left' : relX > 0.64 ? 'right' : 'center';

    const now = Date.now();
    const prev = lastTapRef.current;

    if (
      prev &&
      now - prev.time < 320 &&
      prev.zone === zone &&
      zone !== 'center'
    ) {
      lastTapRef.current = null;
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      triggerSkip(zone === 'left' ? 'back' : 'forward');
      return;
    }

    lastTapRef.current = { time: now, zone };
    if (singleTapTimerRef.current) {
      clearTimeout(singleTapTimerRef.current);
    }
    singleTapTimerRef.current = setTimeout(() => {
      lastTapRef.current = null;
      triggerLightHaptic();
      setShowControls((open) => !open);
    }, 240);
  };

  const handleCycleSpeed = () => {
    triggerLightHaptic();
    setPlaybackRate((curr) => {
      const idx = SPEED_OPTIONS.indexOf(curr as (typeof SPEED_OPTIONS)[number]);
      return SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    });
    if (!isPaused) scheduleAutoHide();
  };

  const handleScrubStart = useCallback((ratio: number) => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    setShowControls(true);
    setIsScrubbing(true);
    setScrubRatio(ratio);
  }, []);

  const handleScrubMove = useCallback((ratio: number) => {
    setScrubRatio(ratio);
  }, []);

  const handleScrubEnd = useCallback(
    (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      setElapsedMs(Math.round(clamped * durationMs));
      setScrubRatio(null);
      setIsScrubbing(false);
      if (!isPausedRef.current) {
        scheduleAutoHide();
      }
    },
    [durationMs, scheduleAutoHide],
  );

  const controlsVisible = showControls || isPaused || isScrubbing;
  const currentRatio =
    scrubRatio !== null
      ? scrubRatio
      : Math.max(0, Math.min(1, elapsedMs / durationMs));
  const currentSec = Math.min(
    safeDurationSec,
    Math.floor((currentRatio * durationMs + 250) / 1000),
  );

  return (
    <SmoothTransitionOverlay
      visible={visible}
      variant="sheet"
      alignContent="stretch"
      zIndex={96}
      backdropColor="rgba(0, 0, 0, 0.92)"
      dismissOnBackdropPress={false}
      onBeginClose={() => {
        triggerLightHaptic();
        setIsExiting(true);
        clearTimers();
      }}
      onClose={handleCloseComplete}
    >
      {({ requestClose }) => {
        if (!session || !resolved) return null;
        return (
          <View
            style={styles.root}
            testID="fullscreen-video-modal"
            accessibilityLabel={`Fullscreen video ${session.channelTitle}`}
          >
      {/* Pure #000000 Stage + Maximized Natural Aspect-Ratio Video */}
      <Pressable
        testID="fullscreen-stage-tap"
        onPress={handleStageTap}
        style={styles.stageTapWrap}
        accessibilityRole="button"
        accessibilityLabel="Toggle fullscreen video controls or double tap edges to skip 10 seconds"
      >
        <View
          style={[styles.videoStageBox, { width: stageDims.w, height: stageDims.h }]}
          pointerEvents="none"
        >
          {resolved.mediaUrl && !imageFailed ? (
            <Image
              source={{ uri: resolved.mediaUrl }}
              style={styles.videoImg}
              resizeMode="cover"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <View style={styles.fallbackBox}>
              <LandscapeVideoIcon size={36} color={COLORS.zincLight} />
            </View>
          )}
        </View>
      </Pressable>

      {/* Double-Tap Edge Skip Feedback Ripples (-10s / +10s) */}
      {skipFeedback === 'back' && (
        <View style={[styles.skipRipple, styles.skipLeft]} pointerEvents="none">
          <Text style={styles.skipText}>« 10s</Text>
        </View>
      )}
      {skipFeedback === 'forward' && (
        <View style={[styles.skipRipple, styles.skipRight]} pointerEvents="none">
          <Text style={styles.skipText}>10s »</Text>
        </View>
      )}

      {/* Auto-Hiding Top & Bottom Cinema Controls */}
      {controlsVisible && (
        <>
          {/* Top Gradient & Bar */}
          <View
            style={[
              styles.topBarWrap,
              { paddingTop: Math.max(insets.top, 12) + 6 },
            ]}
            pointerEvents="box-none"
          >
            <LinearGradient
              colors={['rgba(0, 0, 0, 0.78)', 'rgba(0, 0, 0, 0)']}
              style={[
                styles.topScrim,
                { height: Math.max(insets.top, 12) + 84 },
              ]}
              pointerEvents="none"
            />

            <Pressable
              testID="fullscreen-close-btn"
              onPress={requestClose}
              style={({ pressed }) => [
                styles.iconCircleBtn,
                pressed && styles.pressedSoft,
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close fullscreen video"
            >
              <CloseIcon size={20} color={COLORS.white} />
            </Pressable>

            <Text style={styles.channelTitleText} numberOfLines={1}>
              {session.channelTitle}
            </Text>

            <Pressable
              testID="fullscreen-speed-btn"
              onPress={handleCycleSpeed}
              style={({ pressed }) => [
                styles.speedPill,
                playbackRate !== 1 && styles.speedPillActive,
                pressed && styles.pressedSoft,
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Playback speed ${playbackRate}x`}
            >
              <Text style={styles.speedPillText}>{playbackRate}x</Text>
            </Pressable>
          </View>

          {/* Center Translucent Play / Pause Circle */}
          <View style={styles.centerControlWrap} pointerEvents="box-none">
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setIsPaused((p) => !p);
                setShowControls(true);
              }}
              hitSlop={12}
              style={({ pressed }) => [
                styles.centerPlayCircle,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel={isPaused ? 'Play video' : 'Pause video'}
            >
              {isPaused ? (
                <PlayBadgeIcon size={26} color={COLORS.white} />
              ) : (
                <PauseIcon size={24} color={COLORS.white} />
              )}
            </Pressable>
          </View>

          {/* Bottom Gradient & Full-Width Scrubber Bar */}
          <View
            style={[
              styles.bottomBarWrap,
              { paddingBottom: Math.max(insets.bottom, 14) + 8 },
            ]}
            pointerEvents="box-none"
          >
            <LinearGradient
              colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.84)']}
              style={styles.bottomScrim}
              pointerEvents="none"
            />

            <VideoSeekBar
              currentRatio={currentRatio}
              durationSec={safeDurationSec}
              currentSec={currentSec}
              isScrubbing={isScrubbing}
              onScrubStart={handleScrubStart}
              onScrubMove={handleScrubMove}
              onScrubEnd={handleScrubEnd}
            />

            <View style={styles.bottomControlsRow}>
              <View style={styles.bottomLeftGroup}>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    setIsPaused((p) => !p);
                  }}
                  style={({ pressed }) => [
                    styles.actionIconBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={isPaused ? 'Play video' : 'Pause video'}
                >
                  {isPaused ? (
                    <PlayBadgeIcon size={18} color={COLORS.white} />
                  ) : (
                    <PauseIcon size={17} color={COLORS.white} />
                  )}
                </Pressable>

                <Text style={styles.timeReadout}>
                  {formatDurationMMSS(currentSec)} / {formatDurationMMSS(safeDurationSec)}
                </Text>
              </View>

              <View style={styles.bottomRightGroup}>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onToggleMute();
                    if (!isPaused) scheduleAutoHide();
                  }}
                  style={({ pressed }) => [
                    styles.actionIconBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
                >
                  {isMuted ? (
                    <VolumeMutedIcon size={18} color={COLORS.white} />
                  ) : (
                    <VolumeActiveIcon size={18} color={COLORS.coralGlow} />
                  )}
                </Pressable>

                <Pressable
                  testID="fullscreen-shrink-btn"
                  onPress={requestClose}
                  style={({ pressed }) => [
                    styles.actionIconBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Exit fullscreen video"
                >
                  <FullscreenShrinkIcon size={18} color={COLORS.white} />
                </Pressable>
              </View>
            </View>
          </View>
        </>
      )}

      {/* Clean thin coral progress line when controls auto-hide */}
      {!controlsVisible && (
        <View
          style={[
            styles.idleBottomLineTrack,
            { bottom: Math.max(insets.bottom, 6) },
          ]}
          pointerEvents="none"
        >
          <View
            style={[
              styles.idleBottomLineFill,
              { width: `${Math.round(currentRatio * 1000) / 10}%` },
            ]}
          />
        </View>
      )}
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
    backgroundColor: '#000000',
  },
  stageTapWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoStageBox: {
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  videoImg: {
    width: '100%',
    height: '100%',
  },
  fallbackBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipRipple: {
    position: 'absolute',
    top: '44%',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    zIndex: 18,
  },
  skipLeft: {
    left: 34,
  },
  skipRight: {
    right: 34,
  },
  skipText: {
    fontFamily: FONTS.extraBold,
    fontSize: 15,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  topBarWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 20,
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(18, 18, 22, 0.64)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelTitleText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 12,
    letterSpacing: 0.45,
    color: 'rgba(255, 255, 255, 0.86)',
    textAlign: 'center',
  },
  speedPill: {
    minWidth: 52,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(18, 18, 22, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedPillActive: {
    backgroundColor: 'rgba(255, 79, 43, 0.22)',
    borderColor: COLORS.coralBorder,
  },
  speedPillText: {
    fontFamily: FONTS.extraBold,
    fontSize: 12.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  centerControlWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 14,
  },
  centerPlayCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(18, 18, 22, 0.66)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.26)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 28,
    zIndex: 20,
  },
  bottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  bottomControlsRow: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bottomRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeReadout: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  idleBottomLineTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    zIndex: 16,
  },
  idleBottomLineFill: {
    height: '100%',
    backgroundColor: COLORS.coral,
  },
  pressedSoft: {
    opacity: 0.78,
    transform: [{ scale: 0.94 }],
  },
});
