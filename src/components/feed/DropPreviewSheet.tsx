import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { CtaChannel } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { LoomMark } from '../brand/LoomMark';
import { CloseIcon } from '../icons/LoomIcons';

interface DropPreviewSheetProps {
  visible: boolean;
  channel: CtaChannel;
  insets: EdgeInsets;
  onClose: () => void;
}

export const DropPreviewSheet: React.FC<DropPreviewSheetProps> = ({
  visible,
  channel,
  insets,
  onClose,
}) => {
  const translateY = useSharedValue(440);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      backdropOpacity.value = withTiming(1, { duration: 220 });
      translateY.value = withSpring(0, {
        damping: 22,
        stiffness: 240,
        mass: 0.85,
      });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 180 });
      translateY.value = withTiming(440, {
        duration: 200,
        easing: Easing.in(Easing.quad),
      });
    }
  }, [backdropOpacity, translateY, visible]);

  const panGesture = Gesture.Pan()
    .activeOffsetY([6, 6])
    .onUpdate((e) => {
      if (e.translationY > 0) {
        translateY.value = e.translationY;
      } else {
        translateY.value = e.translationY * 0.15;
      }
    })
    .onEnd((e) => {
      if (e.translationY > 90 || e.velocityY > 600) {
        translateY.value = withTiming(440, { duration: 180 }, (finished) => {
          if (finished) runOnJS(onClose)();
        });
      } else {
        translateY.value = withSpring(0, { damping: 20, stiffness: 260 });
      }
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!visible) return null;

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      {/* Dark backdrop */}
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      {/* Bottom Sheet */}
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            sheetStyle,
          ]}
        >
          <View style={styles.handleBar} />

          <View style={styles.headerRow}>
            <View style={styles.kickerPill}>
              <LoomMark size={16} idPrefix="sheet-mark" />
              <Text style={styles.kickerText}>QUICK DROP PREVIEW</Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close Quick Drop preview"
            >
              <CloseIcon size={17} color={COLORS.zincLight} />
            </Pressable>
          </View>

          <Text style={styles.sheetTitle}>
            Ready to Drop into {channel.title}
          </Text>

          <Text style={styles.sheetBody}>
            Quick Drop supports all 4 formats — Photo, 10s Reel, Status, and
            Story — with zero caption friction, woven directly into{' '}
            <Text style={styles.highlightText}>{channel.architectHandle}</Text>
            ’s prompt.
          </Text>

          <View style={styles.metaCard}>
            <View style={styles.metaTopRow}>
              <View style={styles.metaChip}>
                <Text style={styles.metaChipText}>Open Format · 📷 🎬 ✍️</Text>
              </View>
              <View style={styles.metaChip}>
                <Text style={styles.metaChipText}>{channel.totalDropsLabel}</Text>
              </View>
            </View>
            <Text style={styles.metaMomentum}>{channel.momentumText}</Text>
          </View>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.confirmBtn,
              pressed && styles.confirmBtnPressed,
            ]}
            accessibilityRole="button"
          >
            <Text style={styles.confirmBtnLabel}>Got it — Keep Exploring</Text>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 60,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.64)',
  },
  sheet: {
    backgroundColor: '#121216',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handleBar: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  kickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 79, 43, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 122, 89, 0.35)',
  },
  kickerText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    color: COLORS.coralGlow,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 20,
    lineHeight: 27,
    color: COLORS.white,
    letterSpacing: -0.2,
  },
  sheetBody: {
    marginTop: 8,
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    lineHeight: 21,
    color: COLORS.zincMuted,
  },
  highlightText: {
    fontFamily: FONTS.semiBold,
    color: COLORS.white,
  },
  metaCard: {
    marginTop: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    gap: 10,
  },
  metaTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  metaChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.zincLight,
  },
  metaMomentum: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.zincMuted,
  },
  confirmBtn: {
    marginTop: 20,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  confirmBtnLabel: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
});
