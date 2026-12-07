import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Image,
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
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { COLORS, FONTS } from '../../theme/tokens';
import { formatDurationMMSS } from '../../utils/format';
import { triggerLightHaptic } from '../../utils/haptics';
import {
  LandscapeVideoIcon,
  PauseIcon,
  PlayBadgeIcon,
  VolumeActiveIcon,
  VolumeMutedIcon,
} from '../icons/LoomIcons';

interface InteractiveVideoPlayerProps {
  uri?: string;
  backdropGradient: readonly [string, string, string];
  durationSec: number;
  aspectRatio?: number;
  maxWidth: number;
  maxHeight?: number;
  isActive: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  shouldSuppressTap?: () => boolean;
  onScrubStateChange?: (isScrubbing: boolean) => void;
  variant?: 'standalone' | 'compact';
  splashReplayKey?: number;
  testID?: string;
}

export const InteractiveVideoPlayer: React.FC<InteractiveVideoPlayerProps> = ({
  uri,
  backdropGradient,
  durationSec,
  aspectRatio = 16 / 9,
  maxWidth,
  maxHeight,
  isActive,
  isMuted,
  onToggleMute,
  shouldSuppressTap,
  onScrubStateChange,
  variant = 'standalone',
  splashReplayKey = 0,
  testID = 'interactive-video-player',
}) => {
  const safeDurationSec = Math.max(1, Math.round(durationSec));
  const durationMs = safeDurationSec * 1000;
  const safeRatio = aspectRatio > 0 ? aspectRatio : 16 / 9;

  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);
  const [trackWidth, setTrackWidth] = useState(180);

  const trackRef = useRef<React.ComponentRef<typeof View>>(null);
  const trackWidthRef = useRef(180);
  const trackPageXRef = useRef(0);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const lastTickRef = useRef(Date.now());
  const scrubRatioRef = useRef(0);

  const eq1 = useSharedValue(0.35);
  const eq2 = useSharedValue(0.75);
  const pulseOpacity = useSharedValue(0);
  const pulseScale = useSharedValue(1);

  useEffect(() => {
    setImageLoaded(false);
    setImageFailed(false);
    setIsPaused(false);
    setElapsedMs(0);
    setScrubRatio(null);
    setIsScrubbing(false);
  }, [durationMs, uri]);

  useEffect(() => {
    if (splashReplayKey > 0) {
      setIsPaused(false);
      setElapsedMs(0);
    }
  }, [splashReplayKey]);

  // Simulate real-time playback ticking ONLY when slide is centered/visible and not paused/scrubbing
  useEffect(() => {
    const shouldPlay = isActive && !isPaused && !isScrubbing;
    if (!shouldPlay) {
      cancelAnimation(eq1);
      cancelAnimation(eq2);
      return;
    }

    lastTickRef.current = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      setElapsedMs((prev) => (prev + delta) % durationMs);
    }, 250);

    eq1.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 320, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.28, { duration: 360, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      true,
    );
    eq2.value = withRepeat(
      withSequence(
        withTiming(0.3, { duration: 280, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.95, { duration: 300, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      true,
    );

    return () => {
      clearInterval(timer);
      cancelAnimation(eq1);
      cancelAnimation(eq2);
    };
  }, [durationMs, eq1, eq2, isActive, isPaused, isScrubbing]);

  useEffect(() => {
    return () => {
      onScrubStateChange?.(false);
    };
  }, [onScrubStateChange]);

  // Compute exact natural 16:9 (or custom ratio) dimensions within available bounds
  const { frameWidth, frameHeight } = useMemo(() => {
    const controlsReserve = variant === 'compact' ? 42 : 48;
    const rawW = Math.max(200, maxWidth);
    const rawH = Math.round(rawW / safeRatio);
    if (maxHeight && rawH + controlsReserve > maxHeight) {
      const clampedH = Math.max(118, maxHeight - controlsReserve);
      const clampedW = Math.min(rawW, Math.round(clampedH * safeRatio));
      return {
        frameWidth: clampedW,
        frameHeight: Math.round(clampedW / safeRatio),
      };
    }
    return { frameWidth: rawW, frameHeight: rawH };
  }, [maxHeight, maxWidth, safeRatio, variant]);

  const handleTogglePlayPause = useCallback(
    (bypassSuppression = false) => {
      if (!bypassSuppression && shouldSuppressTap?.()) return;
      triggerLightHaptic();
      setIsPaused((prev) => {
        const nextPaused = !prev;
        pulseScale.value = 0.84;
        pulseScale.value = withSpring(1, { damping: 14, stiffness: 320 });
        pulseOpacity.value = 0.92;
        if (!nextPaused) {
          pulseOpacity.value = withTiming(0, { duration: 420 });
        }
        return nextPaused;
      });
    },
    [pulseOpacity, pulseScale, shouldSuppressTap],
  );

  const handleFramePressIn = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    pressOriginRef.current = { x: pageX, y: pageY };
  };

  const handleFramePress = (e: GestureResponderEvent) => {
    const origin = pressOriginRef.current;
    pressOriginRef.current = null;
    if (origin) {
      const dx = Math.abs(e.nativeEvent.pageX - origin.x);
      const dy = Math.abs(e.nativeEvent.pageY - origin.y);
      if (dx > 8 || dy > 8) return;
    }
    handleTogglePlayPause(false);
  };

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

  const commitRatio = useCallback(
    (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      setElapsedMs(Math.round(clamped * durationMs));
    },
    [durationMs],
  );

  // Native PanResponder handles Android/iOS touch scrubbing safely without triggering parent FlatList swipe
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => Platform.OS !== 'web',
        onStartShouldSetPanResponderCapture: () => Platform.OS !== 'web',
        onMoveShouldSetPanResponder: () => Platform.OS !== 'web',
        onMoveShouldSetPanResponderCapture: () => Platform.OS !== 'web',
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          onScrubStateChange?.(true);
          setIsScrubbing(true);
          trackRef.current?.measureInWindow(
            (x: number, _y: number, measuredW: number) => {
              if (measuredW > 0) {
                trackWidthRef.current = measuredW;
                setTrackWidth(measuredW);
              }
              trackPageXRef.current = x;
              const initial = Math.max(
                0,
                Math.min(
                  1,
                  (evt.nativeEvent.pageX - x) /
                    Math.max(1, measuredW || trackWidthRef.current),
                ),
              );
              scrubRatioRef.current = initial;
              setScrubRatio(initial);
            },
          );
          const fallbackRatio = Math.max(
            0,
            Math.min(1, (evt.nativeEvent.locationX ?? 0) / Math.max(1, trackWidthRef.current)),
          );
          scrubRatioRef.current = fallbackRatio;
          setScrubRatio(fallbackRatio);
        },
        onPanResponderMove: (evt) => {
          const next = computeRatioFromClientX(evt.nativeEvent.pageX);
          scrubRatioRef.current = next;
          setScrubRatio(next);
        },
        onPanResponderRelease: (evt) => {
          const next = computeRatioFromClientX(evt.nativeEvent.pageX);
          commitRatio(next);
          setScrubRatio(null);
          setIsScrubbing(false);
          onScrubStateChange?.(false);
          triggerLightHaptic();
        },
        onPanResponderTerminate: () => {
          commitRatio(scrubRatioRef.current);
          setScrubRatio(null);
          setIsScrubbing(false);
          onScrubStateChange?.(false);
        },
      }),
    [commitRatio, computeRatioFromClientX, onScrubStateChange],
  );

  // Web pointer drag bridge ensures smooth mouse & touch scrubbing without parent swipe conflict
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
      setScrubRatio(initial);
      setIsScrubbing(true);
      onScrubStateChange?.(true);

      const handleMove = (moveEvt: PointerEvent) => {
        moveEvt.stopPropagation();
        const next = computeRatioFromClientX(moveEvt.clientX);
        scrubRatioRef.current = next;
        setScrubRatio(next);
      };

      const finish = (upEvt?: PointerEvent) => {
        if (upEvt) {
          upEvt.stopPropagation();
          const finalRatio = computeRatioFromClientX(upEvt.clientX);
          commitRatio(finalRatio);
        } else {
          commitRatio(scrubRatioRef.current);
        }
        setScrubRatio(null);
        setIsScrubbing(false);
        onScrubStateChange?.(false);
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [commitRatio, computeRatioFromClientX, onScrubStateChange],
  );

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      trackWidthRef.current = w;
      setTrackWidth(w);
    }
  };

  const eqStyle1 = useAnimatedStyle(() => ({
    height: !isActive || isPaused ? 4 : Math.round(4 + eq1.value * 8),
  }));
  const eqStyle2 = useAnimatedStyle(() => ({
    height: !isActive || isPaused ? 7 : Math.round(4 + eq2.value * 8),
  }));
  const centerPulseStyle = useAnimatedStyle(() => ({
    opacity: isPaused ? 0.96 : pulseOpacity.value,
    transform: [{ scale: pulseScale.value }],
  }));

  const currentRatio =
    scrubRatio !== null
      ? scrubRatio
      : Math.max(0, Math.min(1, elapsedMs / durationMs));
  const currentSec = Math.min(
    safeDurationSec,
    Math.floor((currentRatio * durationMs + 250) / 1000),
  );
  const fillWidthPx = Math.max(0, Math.min(trackWidth, currentRatio * trackWidth));
  const isCompact = variant === 'compact';

  return (
    <View style={[styles.container, { width: frameWidth }]} testID={testID}>
      {/* Natural Aspect Ratio Rounded Video Frame */}
      <Pressable
        onPressIn={handleFramePressIn}
        onPress={handleFramePress}
        style={[
          styles.videoFrame,
          {
            width: frameWidth,
            height: frameHeight,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          isPaused
            ? `Resume video, ${formatDurationMMSS(safeDurationSec)}`
            : `Pause video, ${formatDurationMMSS(safeDurationSec)}`
        }
      >
        <LinearGradient colors={backdropGradient} style={StyleSheet.absoluteFill} />

        {uri && !imageFailed ? (
          <Image
            source={{ uri }}
            style={styles.videoPoster}
            resizeMode="cover"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={styles.fallbackStage}>
            <LandscapeVideoIcon size={28} color={COLORS.zincLight} />
          </View>
        )}

        {!imageLoaded && !imageFailed && (
          <View style={styles.loadingVeil} pointerEvents="none" />
        )}

        {/* Top-Left Crisp VIDEO Pill (Clearly distinguishes Video from looping Reel) */}
        <View style={styles.videoTagPill} pointerEvents="none">
          <View style={styles.eqMiniRow}>
            <Animated.View style={[styles.eqMiniBar, eqStyle1]} />
            <Animated.View style={[styles.eqMiniBar, eqStyle2]} />
          </View>
          <Text style={styles.videoTagText}>
            {isPaused ? 'PAUSED' : 'VIDEO'}
          </Text>
        </View>

        {/* Center Play / Pause Indicator */}
        <View style={styles.centerOverlay} pointerEvents="none">
          <Animated.View
            style={[
              styles.centerPlayCircle,
              isCompact && styles.centerPlayCircleCompact,
              centerPulseStyle,
            ]}
          >
            {isPaused ? (
              <PlayBadgeIcon size={isCompact ? 19 : 24} color={COLORS.white} />
            ) : (
              <PauseIcon size={isCompact ? 18 : 22} color={COLORS.white} />
            )}
          </Animated.View>
        </View>
      </Pressable>

      {/* Interactive Controls & Gesture-Safe Seek Bar Directly Below Video */}
      <View
        testID="video-seek-bar"
        style={[
          styles.controlsBar,
          isCompact && styles.controlsBarCompact,
          Platform.OS === 'web' &&
            ({ touchAction: 'none', userSelect: 'none' } as unknown as ViewStyle),
        ]}
      >
        <Pressable
          onPress={() => handleTogglePlayPause(true)}
          hitSlop={6}
          style={({ pressed }) => [
            styles.controlIconBtn,
            pressed && styles.pressedSoft,
          ]}
          accessibilityRole="button"
          accessibilityLabel={isPaused ? 'Play video' : 'Pause video'}
        >
          {isPaused ? (
            <PlayBadgeIcon size={15} color={COLORS.white} />
          ) : (
            <PauseIcon size={14} color={COLORS.white} />
          )}
        </Pressable>

        {/* Horizontal Draggable Seek Bar / Scrubber */}
        <View
          ref={trackRef}
          onLayout={handleTrackLayout}
          {...panResponder.panHandlers}
          {...(Platform.OS === 'web'
            ? ({
                onPointerDown: handleWebPointerDown,
                onMouseDown: (e: { stopPropagation?: () => void }) =>
                  e.stopPropagation?.(),
              } as Record<string, unknown>)
            : {})}
          style={styles.seekHitArea}
          accessibilityRole="adjustable"
          accessibilityLabel="Video timeline scrubber"
          accessibilityValue={{
            min: 0,
            max: safeDurationSec,
            now: currentSec,
          }}
        >
          <View style={styles.seekTrackBg}>
            <View
              style={[
                styles.seekTrackFill,
                { width: `${Math.round(currentRatio * 1000) / 10}%` },
              ]}
            />
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.seekThumb,
              isScrubbing && styles.seekThumbActive,
              { left: Math.max(-7, fillWidthPx - (isScrubbing ? 9 : 7)) },
            ]}
          />
        </View>

        <Text style={[styles.timeReadout, isCompact && styles.timeReadoutCompact]}>
          {formatDurationMMSS(currentSec)} / {formatDurationMMSS(safeDurationSec)}
        </Text>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            onToggleMute();
          }}
          hitSlop={6}
          style={({ pressed }) => [
            styles.controlIconBtn,
            pressed && styles.pressedSoft,
          ]}
          accessibilityRole="button"
          accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
        >
          {isMuted ? (
            <VolumeMutedIcon size={15} color={COLORS.zincLight} />
          ) : (
            <VolumeActiveIcon size={15} color={COLORS.coralGlow} />
          )}
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignSelf: 'center',
  },
  videoFrame: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0E0E12',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    position: 'relative',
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
  videoTagPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(9, 9, 11, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  eqMiniRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 12,
  },
  eqMiniBar: {
    width: 2.2,
    borderRadius: 1.5,
    backgroundColor: COLORS.coral,
  },
  videoTagText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: COLORS.white,
  },
  centerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPlayCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPlayCircleCompact: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  controlsBar: {
    marginTop: 8,
    minHeight: 40,
    borderRadius: 12,
    paddingHorizontal: 6,
    backgroundColor: 'rgba(18, 18, 22, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  controlsBarCompact: {
    marginTop: 6,
    minHeight: 36,
    paddingHorizontal: 4,
    gap: 4,
  },
  controlIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekHitArea: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
    position: 'relative',
    cursor: Platform.OS === 'web' ? ('pointer' as unknown as undefined) : undefined,
  },
  seekTrackBg: {
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.20)',
    overflow: 'hidden',
  },
  seekTrackFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.coral,
  },
  seekThumb: {
    position: 'absolute',
    top: 11,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.white,
    borderWidth: 2,
    borderColor: COLORS.coral,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 4,
  },
  seekThumbActive: {
    top: 9,
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  timeReadout: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.zincLight,
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 2,
  },
  timeReadoutCompact: {
    fontSize: 10.5,
  },
  pressedSoft: {
    opacity: 0.78,
    transform: [{ scale: 0.94 }],
  },
});
