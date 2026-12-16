import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
import { CheckIcon, SignalWaveIcon } from '../icons/LoomIcons';
import { triggerLightHaptic } from '../../utils/haptics';

interface FollowCreatorButtonProps {
  isFollowing: boolean;
  size?: 'sm' | 'md';
  followLabel?: string;
  onPress: () => void;
  accessibilityLabel?: string;
}

/**
 * People-centric Follow / Following pill:
 * - Default (`Follow`): solid crisp white pill (#FFFFFF) with Obsidian text (#09090B).
 * - Active (`Following`): subtle translucent dark glass pill with tiny checkmark.
 */
export const FollowCreatorButton: React.FC<FollowCreatorButtonProps> = React.memo(({
  isFollowing,
  size = 'md',
  followLabel = 'Follow',
  onPress,
  accessibilityLabel,
}) => {
  const bounce = useSharedValue(1);

  const handlePress = () => {
    triggerLightHaptic();
    bounce.value = withSequence(
      withSpring(0.9, { damping: 14, stiffness: 360 }),
      withSpring(1, { damping: 14, stiffness: 260 }),
    );
    onPress();
  };

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bounce.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPress={handlePress}
        hitSlop={4}
        style={({ pressed }) => [
          styles.followBase,
          size === 'sm' ? styles.followSm : styles.followMd,
          isFollowing ? styles.followingPill : styles.followPill,
          pressed && styles.pressedSoft,
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          accessibilityLabel ?? (isFollowing ? 'Following creator' : 'Follow creator')
        }
        accessibilityState={{ selected: isFollowing }}
      >
        {isFollowing && (
          <CheckIcon size={size === 'sm' ? 10.5 : 12} color={COLORS.white} />
        )}
        <Text
          style={[
            styles.followTextBase,
            size === 'sm' && styles.followTextSm,
            isFollowing ? styles.followingText : styles.followText,
          ]}
        >
          {isFollowing ? 'Following' : followLabel}
        </Text>
      </Pressable>
    </Animated.View>
  );
});

interface TuneInLoomButtonProps {
  isTunedIn: boolean;
  compact?: boolean;
  countLabel?: string;
  onPress: () => void;
  accessibilityLabel?: string;
}

/**
 * Channel-centric Signal-Wave Tune In / Tuned In pill:
 * - Default (`Tune In`): dark glass with coral border, signal-wave icon & label.
 * - Active (`Tuned In`): glowing coral-tinted glass, live pulsing dot, signal-wave icon & crisp label.
 */
export const TuneInLoomButton: React.FC<TuneInLoomButtonProps> = React.memo(({
  isTunedIn,
  compact = false,
  countLabel,
  onPress,
  accessibilityLabel,
}) => {
  const pulse = useSharedValue(1);
  const dotPulse = useSharedValue(1);

  useEffect(() => {
    if (!isTunedIn) {
      dotPulse.value = 1;
      return;
    }
    dotPulse.value = withRepeat(
      withSequence(
        withTiming(1.4, { duration: 850, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.85, { duration: 850, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [dotPulse, isTunedIn]);

  const handlePress = () => {
    triggerLightHaptic();
    pulse.value = withSequence(
      withSpring(0.92, { damping: 14, stiffness: 360 }),
      withSpring(1.04, { damping: 12, stiffness: 320 }),
      withSpring(1, { damping: 15, stiffness: 260 }),
    );
    onPress();
  };

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const dotAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: dotPulse.value }],
    opacity: dotPulse.value > 1.1 ? 1 : 0.78,
  }));

  return (
    <Animated.View style={scaleStyle}>
      <Pressable
        onPress={handlePress}
        hitSlop={4}
        style={({ pressed }) => [
          styles.tuneBase,
          compact ? styles.tuneCompact : styles.tuneRegular,
          isTunedIn ? styles.tunedInPill : styles.tuneInPill,
          pressed && styles.pressedSoft,
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          accessibilityLabel ?? (isTunedIn ? 'Tuned In to Loom' : 'Tune In to Loom')
        }
        accessibilityState={{ selected: isTunedIn }}
      >
        {isTunedIn && (
          <Animated.View style={[styles.liveDot, dotAnimStyle]} />
        )}
        <SignalWaveIcon
          size={compact ? 11.5 : 13.5}
          color={isTunedIn ? COLORS.white : COLORS.coralGlow}
        />
        <Text
          style={[
            styles.tuneText,
            compact && styles.tuneTextCompact,
            isTunedIn ? styles.tunedInText : styles.tuneInText,
          ]}
        >
          {isTunedIn ? 'Tuned In' : 'Tune In'}
          {countLabel ? ` · ${countLabel}` : ''}
        </Text>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  followBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 999,
  },
  followMd: {
    minHeight: 36,
    paddingHorizontal: 16,
  },
  followSm: {
    minHeight: 30,
    paddingHorizontal: 12,
  },
  followPill: {
    backgroundColor: COLORS.white,
  },
  followingPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
  },
  followTextBase: {
    fontFamily: FONTS.extraBold,
    fontSize: 13,
    letterSpacing: 0.15,
  },
  followTextSm: {
    fontSize: 11.5,
  },
  followText: {
    color: COLORS.obsidian,
  },
  followingText: {
    color: COLORS.white,
  },
  tuneBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  tuneRegular: {
    minHeight: 34,
    paddingHorizontal: 12,
  },
  tuneCompact: {
    minHeight: 28,
    paddingHorizontal: 9.5,
  },
  tuneInPill: {
    backgroundColor: 'rgba(18, 18, 22, 0.80)',
    borderColor: COLORS.coralBorder,
  },
  tunedInPill: {
    backgroundColor: 'rgba(255, 79, 43, 0.18)',
    borderColor: COLORS.coral,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.coralGlow,
  },
  tuneText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    letterSpacing: 0.15,
  },
  tuneTextCompact: {
    fontSize: 11,
  },
  tuneInText: {
    color: COLORS.white,
  },
  tunedInText: {
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.85,
  },
});
