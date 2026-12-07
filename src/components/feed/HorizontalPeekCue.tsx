import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { COLORS, FONTS } from '../../theme/tokens';
import { GlassSurface } from '../common/GlassSurface';
import { ChevronRightIcon } from '../icons/LoomIcons';

interface HorizontalPeekCueProps {
  visible: boolean;
  navHeight: number;
  currentIndex: number;
  totalDrops: number;
}

/**
 * Unobtrusive animated horizontal swipe discovery cue on first load,
 * complementing the physical right-edge peek nudge without blocking modals.
 */
export const HorizontalPeekCue: React.FC<HorizontalPeekCueProps> = ({
  visible,
  navHeight,
  currentIndex,
  totalDrops,
}) => {
  const nudgeX = useSharedValue(0);
  const fade = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    fade.value = withTiming(visible ? 1 : 0, { duration: 280 });
  }, [fade, visible]);

  useEffect(() => {
    if (!visible) return;
    nudgeX.value = withRepeat(
      withSequence(
        withTiming(-7, { duration: 650, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 650, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [nudgeX, visible]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateX: nudgeX.value }],
  }));

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        { bottom: navHeight + 284 },
        animStyle,
      ]}
      pointerEvents="none"
    >
      <GlassSurface borderRadius={999} style={styles.pill}>
        <Text style={styles.text}>
          Swipe · {currentIndex + 1}/{totalDrops}
        </Text>
        <View style={styles.chevronWrap}>
          <ChevronRightIcon size={13} color={COLORS.coralGlow} />
        </View>
      </GlassSurface>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: 16,
    zIndex: 24,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 10,
    paddingRight: 7,
    paddingVertical: 6,
  },
  text: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.zincLight,
    letterSpacing: 0.2,
  },
  chevronWrap: {
    marginTop: 0.5,
  },
});
