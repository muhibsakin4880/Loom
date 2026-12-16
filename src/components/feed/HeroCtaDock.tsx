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
import { PlusIcon } from '../icons/LoomIcons';

interface HeroCtaDockProps {
  navHeight: number;
  actionLabel: string;
  momentumText: string;
  onPress: () => void;
  /** Optional 1-tap Quick Drop `+` slot (hidden automatically when `isArchive` is true). */
  onQuickDrop?: () => void;
  /** Archived Loom: frosted obsidian glass, still fully tappable to browse. */
  isArchive?: boolean;
}

export const HeroCtaDock: React.FC<HeroCtaDockProps> = React.memo(({
  navHeight,
  actionLabel,
  momentumText,
  onPress,
  onQuickDrop,
  isArchive = false,
}) => {
  const { width } = useViewportDimensions();
  const pressScale = useSharedValue(1);
  const quickDropScale = useSharedValue(1);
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

  const quickDropScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: quickDropScale.value }],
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

  const handleQuickDropPressIn = () => {
    quickDropScale.value = withSpring(0.94, { damping: 16, stiffness: 380 });
  };

  const handleQuickDropPressOut = () => {
    quickDropScale.value = withSpring(1, { damping: 14, stiffness: 280 });
  };

  const showQuickDropSlot = !isArchive && Boolean(onQuickDrop);
  const isCompactWidth = width < 375;
  const isMediumLabel = showQuickDropSlot && width < 430 && actionLabel.length > 24;
  const isLongLabel = actionLabel.length > (showQuickDropSlot && width < 430 ? 30 : 34);
  const isVeryLongLabel = actionLabel.length > (showQuickDropSlot && width < 430 ? 36 : 40);
  const dynamicFontSize = isVeryLongLabel
    ? isCompactWidth
      ? 11
      : 11.5
    : isLongLabel
      ? isCompactWidth
        ? 11.5
        : 12.5
      : isMediumLabel
        ? isCompactWidth
          ? 12
          : 13
        : 14;
  const dynamicLetterSpacing = isVeryLongLabel
    ? 0.12
    : isLongLabel
      ? 0.22
      : isMediumLabel
        ? 0.3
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
        <View style={styles.ctaRow} pointerEvents="box-none">
          <Pressable
            testID="hero-cta-title-btn"
            onPress={onPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={styles.pressableFlex}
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
                  (isMediumLabel || isLongLabel) && styles.pillButtonCompactPad,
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

          {showQuickDropSlot && onQuickDrop && (
            <Pressable
              testID="hero-cta-quick-drop-btn"
              onPress={onQuickDrop}
              onPressIn={handleQuickDropPressIn}
              onPressOut={handleQuickDropPressOut}
              style={({ pressed }) => [
                styles.quickDropPressable,
                pressed && styles.quickDropPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Quick Drop into this Loom"
            >
              <Animated.View style={[styles.quickDropSlot, quickDropScaleStyle]}>
                <PlusIcon size={23} color={COLORS.white} strokeWidth={2.5} />
              </Animated.View>
            </Pressable>
          )}
        </View>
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
  ctaRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pressableFull: {
    width: '100%',
    alignSelf: 'stretch',
  },
  pressableFlex: {
    flex: 1,
    minWidth: 0,
  },
  buttonOuter: {
    width: '100%',
    position: 'relative',
  },
  quickDropPressable: {
    flexShrink: 0,
  },
  quickDropPressed: {
    opacity: 0.88,
  },
  quickDropSlot: {
    width: 52,
    height: 52,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.36,
    shadowRadius: 12,
    elevation: 8,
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
