import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../../theme/tokens';
import { GlassSurface } from '../common/GlassSurface';
import { CheckIcon, ShareIcon } from '../icons/LoomIcons';

export interface ToastPayload {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastBannerProps {
  toast: ToastPayload | null;
  insets: EdgeInsets;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toast, insets }) => {
  const translateY = useSharedValue(-60);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (toast) {
      opacity.value = withTiming(1, { duration: 180 });
      translateY.value = withSpring(0, { damping: 18, stiffness: 260 });
    } else {
      opacity.value = withTiming(0, { duration: 180 });
      translateY.value = withTiming(-40, {
        duration: 180,
        easing: Easing.in(Easing.quad),
      });
    }
  }, [opacity, toast, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!toast) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        { top: Math.max(insets.top, 6) + 8 },
        animStyle,
      ]}
      pointerEvents="box-none"
    >
      <GlassSurface
        borderRadius={22}
        style={styles.toastPill}
        pointerEvents="box-none"
      >
        <View style={styles.checkBadge} pointerEvents="none">
          <CheckIcon size={12} color={COLORS.white} />
        </View>
        <View style={styles.toastTextWrap} pointerEvents="none">
          <Text style={styles.toastText} numberOfLines={2}>
            {toast.message}
          </Text>
        </View>
        {toast.actionLabel && toast.onAction && (
          <Pressable
            onPress={toast.onAction}
            hitSlop={8}
            style={({ pressed }) => [
              styles.actionChip,
              pressed && styles.actionChipPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={toast.actionLabel}
          >
            <ShareIcon size={12} color={COLORS.white} />
            <Text style={styles.actionChipText}>{toast.actionLabel}</Text>
          </Pressable>
        )}
      </GlassSurface>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 10,
    right: 10,
    alignItems: 'center',
    zIndex: 96,
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 8,
    paddingRight: 8,
    paddingVertical: 7,
    maxWidth: '100%',
    backgroundColor: 'rgba(14, 14, 18, 0.97)',
    borderColor: 'rgba(255, 122, 89, 0.42)',
  },
  checkBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastTextWrap: {
    flexShrink: 1,
  },
  toastText: {
    flexShrink: 1,
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.white,
    letterSpacing: 0.05,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
    marginLeft: 2,
  },
  actionChipPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  actionChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
  },
});
