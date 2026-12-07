import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { COLORS, FONTS } from '../../theme/tokens';
import { GlassSurface } from '../common/GlassSurface';
import { ShareIcon, SparkIcon } from '../icons/LoomIcons';
import { formatSparkCount } from '../../utils/format';

interface RightMicroRailProps {
  navHeight: number;
  sparkCount: number;
  isSparked: boolean;
  onToggleSpark: () => void;
  onShareCta: () => void;
}

export const RightMicroRail: React.FC<RightMicroRailProps> = ({
  navHeight,
  sparkCount,
  isSparked,
  onToggleSpark,
  onShareCta,
}) => {
  const sparkScale = useSharedValue(1);
  const shareScale = useSharedValue(1);
  const prevSparkedRef = useRef(isSparked);

  // Trigger crisp spring bounce whenever a Drop transitions into sparked state
  // (covers both direct taps and Just-In-Time Auth auto-handoff)
  useEffect(() => {
    if (isSparked && !prevSparkedRef.current) {
      sparkScale.value = withSequence(
        withSpring(1.3, { damping: 10, stiffness: 360 }),
        withSpring(1, { damping: 14, stiffness: 260 }),
      );
    }
    prevSparkedRef.current = isSparked;
  }, [isSparked, sparkScale]);

  const handleSparkPress = () => {
    if (!isSparked) {
      sparkScale.value = withSequence(
        withSpring(0.9, { damping: 16, stiffness: 360 }),
        withSpring(1, { damping: 14, stiffness: 260 }),
      );
    }
    onToggleSpark();
  };

  const handleSharePress = () => {
    shareScale.value = withSequence(
      withSpring(0.88, { damping: 14, stiffness: 340 }),
      withSpring(1, { damping: 14, stiffness: 260 }),
    );
    onShareCta();
  };

  const sparkAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sparkScale.value }],
  }));

  const shareAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shareScale.value }],
  }));

  return (
    <View
      style={[styles.rail, { bottom: navHeight + 116 }]}
      pointerEvents="box-none"
    >
      {/* Spark (Upvote) Button */}
      <View style={styles.actionItem} pointerEvents="box-none">
        <Pressable
          onPress={handleSparkPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Spark drop, ${sparkCount} sparks`}
          accessibilityState={{ selected: isSparked }}
        >
          <Animated.View style={sparkAnimStyle} pointerEvents="none">
            <GlassSurface
              borderRadius={24}
              pointerEvents="none"
              style={[
                styles.circleButton,
                isSparked && styles.circleButtonSparked,
              ]}
            >
              <SparkIcon
                size={21}
                color={isSparked ? COLORS.coral : COLORS.white}
                filled={isSparked}
              />
            </GlassSurface>
          </Animated.View>
        </Pressable>
        <View pointerEvents="none">
          <Text
            style={[
              styles.counterText,
              isSparked && styles.counterTextActive,
            ]}
          >
            {formatSparkCount(sparkCount)}
          </Text>
        </View>
      </View>

      {/* Share CTA Button */}
      <View style={styles.actionItem} pointerEvents="box-none">
        <Pressable
          onPress={handleSharePress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Share CTA link"
        >
          <Animated.View style={shareAnimStyle} pointerEvents="none">
            <GlassSurface
              borderRadius={24}
              pointerEvents="none"
              style={styles.circleButton}
            >
              <ShareIcon size={20} color={COLORS.white} />
            </GlassSurface>
          </Animated.View>
        </Pressable>
        <View pointerEvents="none">
          <Text style={styles.counterLabel}>Share</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rail: {
    position: 'absolute',
    right: 16,
    alignItems: 'center',
    gap: 16,
    zIndex: 25,
  },
  actionItem: {
    alignItems: 'center',
  },
  circleButton: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleButtonSparked: {
    backgroundColor: 'rgba(255, 79, 43, 0.22)',
    borderColor: COLORS.coralBorder,
  },
  counterText: {
    marginTop: 5,
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.zincLight,
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(0, 0, 0, 0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  counterTextActive: {
    color: COLORS.coralGlow,
  },
  counterLabel: {
    marginTop: 5,
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.zincMuted,
    textShadowColor: 'rgba(0, 0, 0, 0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
