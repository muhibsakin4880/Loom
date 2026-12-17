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
import { ShareIcon, SparkIcon, ThreadIcon } from '../icons/LoomIcons';
import { formatCompactCount, formatSparkCount } from '../../utils/format';

interface RightMicroRailProps {
  navHeight: number;
  sparkCount: number;
  isSparked: boolean;
  commentCount: number;
  /** True when this Drop has a comment linked to a live spun Loom. */
  onToggleSpark: () => void;
  onOpenComments: () => void;
  onShareCta: () => void;
}

export const RightMicroRail: React.FC<RightMicroRailProps> = React.memo(({
  navHeight,
  sparkCount,
  isSparked,
  commentCount,
  onToggleSpark,
  onOpenComments,
  onShareCta,
}) => {
  const sparkScale = useSharedValue(1);
  const threadScale = useSharedValue(1);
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

  const handleCommentPress = () => {
    threadScale.value = withSequence(
      withSpring(0.88, { damping: 14, stiffness: 340 }),
      withSpring(1, { damping: 14, stiffness: 260 }),
    );
    onOpenComments();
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

  const threadAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: threadScale.value }],
  }));

  const shareAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shareScale.value }],
  }));

  return (
    <View
      testID="right-micro-rail"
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

      {/* Comment trigger directly below Spark */}
      <View style={styles.actionItem} pointerEvents="box-none">
        <Pressable
          onPress={handleCommentPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Open comments, ${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`}
        >
          <Animated.View style={threadAnimStyle} pointerEvents="none">
            <GlassSurface
              borderRadius={24}
              pointerEvents="none"
              style={styles.circleButton}
            >
              <View style={styles.iconWithDot} pointerEvents="none">
                <ThreadIcon size={20} color={COLORS.white} />
              </View>
            </GlassSurface>
          </Animated.View>
        </Pressable>
        <View pointerEvents="none">
          <Text style={styles.counterText}>
            {commentCount >= 1000 ? formatCompactCount(commentCount) : String(commentCount)}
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
});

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
  iconWithDot: {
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
