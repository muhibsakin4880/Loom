import React, { useEffect } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useViewportDimensions } from '../../utils/webLayout';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { COLORS, FONTS } from '../../theme/tokens';

interface HeroCtaDockProps {
  navHeight: number;
  actionLabel: string;
  momentumText: string;
  onPress: () => void;
  /** Archived Loom: frosted obsidian glass, still fully tappable to browse. */
  isArchive?: boolean;
}

export const HeroCtaDock: React.FC<HeroCtaDockProps> = React.memo(({
  navHeight,
  actionLabel,
  momentumText,
  onPress,
  isArchive = false,
}) => {
  const { width } = useViewportDimensions();
  const pressScale = useSharedValue(1);
  const haloOpacity = useSharedValue(0.35);
  const haloScale = useSharedValue(1);

  useEffect(() => {
    haloOpacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 1350, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.32, { duration: 1350, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );

    haloScale.value = withRepeat(
      withSequence(
        withTiming(1.015, { duration: 1350, easing: Easing.inOut(Easing.quad) }),
        withTiming(1.0, { duration: 1350, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [haloOpacity, haloScale]);

  const buttonScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const breathingBorderStyle = useAnimatedStyle(() => ({
    opacity: haloOpacity.value,
    transform: [{ scale: haloScale.value }],
  }));

  const handlePressIn = () => {
    pressScale.value = withSpring(0.96, { damping: 16, stiffness: 360 });
  };

  const handlePressOut = () => {
    pressScale.value = withSpring(1, { damping: 14, stiffness: 280 });
  };

  const isCompactWidth = width < 375;
  const isLongLabel = actionLabel.length > 34;
  const isVeryLongLabel = actionLabel.length > 40;
  const dynamicFontSize = isVeryLongLabel
    ? isCompactWidth
      ? 11
      : 11.5
    : isLongLabel
      ? isCompactWidth
        ? 11.5
        : 12.5
      : 14;
  const dynamicLetterSpacing = isVeryLongLabel
    ? 0.12
    : isLongLabel
      ? 0.22
      : 0.45;

  return (
    <View
      style={[styles.dock, { bottom: navHeight + 12 }]}
      pointerEvents="box-none"
    >
      {isArchive ? (
        <Pressable
          testID="hero-cta-archive-btn"
          onPress={onPress}
          style={styles.pressableFull}
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel} — enter the Loom archive`}
        >
          <View style={styles.archivePill}>
            <Text
              style={styles.archivePillLabel}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {actionLabel}
            </Text>
          </View>
        </Pressable>
      ) : (
        <Pressable
          testID="hero-cta-title-btn"
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={styles.pressableFull}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Animated.View style={[styles.buttonOuter, buttonScaleStyle]}>
            {/* Subtle breathing pulse border */}
            <Animated.View
              style={[styles.pulseBorder, breathingBorderStyle]}
              pointerEvents="none"
            />

            <View
              style={[
                styles.pillButton,
                isLongLabel && styles.pillButtonCompactPad,
              ]}
            >
              <Text
                style={[
                  styles.pillLabel,
                  {
                    fontSize: dynamicFontSize,
                    letterSpacing: dynamicLetterSpacing,
                  },
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {actionLabel}
              </Text>
            </View>
          </Animated.View>
        </Pressable>
      )}

      {/* Live Momentum Micro-Line */}
      <View pointerEvents="none">
        <Text style={styles.momentumText} numberOfLines={1}>
          {momentumText}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 25,
    alignItems: 'center',
  },
  pressableFull: {
    width: '100%',
    alignSelf: 'stretch',
  },
  buttonOuter: {
    width: '100%',
    position: 'relative',
  },
  pulseBorder: {
    position: 'absolute',
    top: -2.5,
    left: -2.5,
    right: -2.5,
    bottom: -2.5,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.coralGlow,
  },
  pillButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.38,
    shadowRadius: 14,
    elevation: 8,
  },
  pillButtonCompactPad: {
    paddingHorizontal: 12,
  },
  archivePill: {
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(24, 24, 28, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  archivePillLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    letterSpacing: 0.25,
    color: COLORS.white,
  },
  pillLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    letterSpacing: 0.45,
    color: COLORS.white,
  },
  momentumText: {
    marginTop: 7,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincLight,
    letterSpacing: 0.1,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
