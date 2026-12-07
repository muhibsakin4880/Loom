import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LoomMark } from '../brand/LoomMark';
import { LoomWordmark } from '../brand/LoomWordmark';
import { COLORS } from '../../theme/tokens';

interface SplashOverlayProps {
  onComplete: () => void;
}

const SPLASH_HOLD_END_MS = 2000;
const SPLASH_EXIT_DURATION_MS = 400;
const SPLASH_TOTAL_MS = SPLASH_HOLD_END_MS + SPLASH_EXIT_DURATION_MS;

/**
 * 2.4-second 3-stage obsidian launch splash:
 *  - 0.0s -> 0.6s: Logo weave interlock + scale bloom + wordmark fade-up
 *  - 0.6s -> 2.0s: Clear brand hold with subtle pulsing radial coral glow
 *  - 2.0s -> 2.4s: Graceful fade-out & 1.0 -> 1.04 scale lift, then strictly unmounts
 */
export const SplashOverlay: React.FC<SplashOverlayProps> = ({ onComplete }) => {
  const [unmounted, setUnmounted] = useState(false);
  const completedRef = useRef(false);

  const interlockProgress = useSharedValue(0);
  const lockupScale = useSharedValue(0.86);
  const wordmarkProgress = useSharedValue(0);
  const glowOpacity = useSharedValue(0);
  const overlayOpacity = useSharedValue(1);
  const overlayScale = useSharedValue(1);

  useEffect(() => {
    completedRef.current = false;
    setUnmounted(false);

    const finishOnce = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      setUnmounted(true);
      onComplete();
    };

    // Stage 1 (0.0s - 0.6s): Entrance — weave interlock, scale bloom, wordmark fade-up
    interlockProgress.value = withTiming(1, {
      duration: 540,
      easing: Easing.out(Easing.cubic),
    });

    lockupScale.value = withSequence(
      withTiming(1.04, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      }),
      withTiming(1.0, {
        duration: 180,
        easing: Easing.inOut(Easing.quad),
      }),
    );

    wordmarkProgress.value = withDelay(
      140,
      withTiming(1, {
        duration: 360,
        easing: Easing.out(Easing.cubic),
      }),
    );

    // Stage 1 + Stage 2 (0.0s - 2.0s): Ambient coral radial glow fades in & pulses gently during hold
    glowOpacity.value = withSequence(
      withTiming(0.82, { duration: 540, easing: Easing.out(Easing.quad) }),
      withRepeat(
        withSequence(
          withTiming(0.58, { duration: 680, easing: Easing.inOut(Easing.quad) }),
          withTiming(0.86, { duration: 680, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        true,
      ),
    );

    // Stage 3 (2.0s - 2.4s): Graceful exit fade + subtle 1.0 -> 1.04 lift
    overlayScale.value = withDelay(
      SPLASH_HOLD_END_MS,
      withTiming(1.04, {
        duration: SPLASH_EXIT_DURATION_MS,
        easing: Easing.out(Easing.cubic),
      }),
    );

    overlayOpacity.value = withDelay(
      SPLASH_HOLD_END_MS,
      withTiming(
        0,
        {
          duration: SPLASH_EXIT_DURATION_MS,
          easing: Easing.inOut(Easing.quad),
        },
        (finished) => {
          if (finished) {
            runOnJS(finishOnce)();
          }
        },
      ),
    );

    // Fallback safety timer guarantees strict unmount even under throttled frame clocks
    const fallbackTimer = setTimeout(finishOnce, SPLASH_TOTAL_MS + 90);

    return () => {
      clearTimeout(fallbackTimer);
      cancelAnimation(interlockProgress);
      cancelAnimation(lockupScale);
      cancelAnimation(wordmarkProgress);
      cancelAnimation(glowOpacity);
      cancelAnimation(overlayOpacity);
      cancelAnimation(overlayScale);
    };
  }, [
    glowOpacity,
    interlockProgress,
    lockupScale,
    onComplete,
    overlayOpacity,
    overlayScale,
    wordmarkProgress,
  ]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
    transform: [{ scale: overlayScale.value }],
  }));

  const lockupStyle = useAnimatedStyle(() => ({
    transform: [{ scale: lockupScale.value }],
  }));

  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: wordmarkProgress.value,
    transform: [{ translateY: (1 - wordmarkProgress.value) * 10 }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  if (unmounted) return null;

  return (
    <Animated.View
      style={[styles.container, containerStyle]}
      pointerEvents="auto"
      accessibilityLabel="Loom launch screen"
    >
      <Animated.View style={[styles.ambientGlow, glowStyle]} pointerEvents="none">
        <Svg width={300} height={300} viewBox="0 0 300 300">
          <Defs>
            <RadialGradient id="splash-glow-grad" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={COLORS.coral} stopOpacity="0.38" />
              <Stop offset="48%" stopColor={COLORS.coralGlow} stopOpacity="0.14" />
              <Stop offset="100%" stopColor={COLORS.obsidian} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={150} cy={150} r={150} fill="url(#splash-glow-grad)" />
        </Svg>
      </Animated.View>

      <Animated.View style={[styles.lockup, lockupStyle]} pointerEvents="none">
        <LoomMark
          size={94}
          interlockProgress={interlockProgress}
          idPrefix="splash-mark"
        />
        <Animated.View style={[styles.wordmarkWrap, wordmarkStyle]}>
          <LoomWordmark height={36} idPrefix="splash-wordmark" />
        </Animated.View>
      </Animated.View>

      <View style={styles.bottomAccent} pointerEvents="none" />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  ambientGlow: {
    position: 'absolute',
    width: 300,
    height: 300,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockup: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkWrap: {
    marginTop: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomAccent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'transparent',
  },
});
