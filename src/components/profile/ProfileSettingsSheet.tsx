import React, { useEffect } from 'react';
import {
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../../theme/tokens';
import {
  CameraIcon,
  CloseIcon,
  LinkIcon,
  PlayBadgeIcon,
  ProfileIcon,
} from '../icons/LoomIcons';
import { triggerLightHaptic } from '../../utils/haptics';

interface ProfileSettingsSheetProps {
  visible: boolean;
  insets: EdgeInsets;
  isGuestMode: boolean;
  isEmptyPreview: boolean;
  onClose: () => void;
  onSimulateDeepLink: () => void;
  onReplaySplash: () => void;
  onResetToGuest: () => void;
  onToggleEmptyPreview: () => void;
}

export const ProfileSettingsSheet: React.FC<ProfileSettingsSheetProps> = ({
  visible,
  insets,
  isGuestMode,
  isEmptyPreview,
  onClose,
  onSimulateDeepLink,
  onReplaySplash,
  onResetToGuest,
  onToggleEmptyPreview,
}) => {
  const translateY = useSharedValue(420);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      backdropOpacity.value = withTiming(1, { duration: 200 });
      translateY.value = withSpring(0, {
        damping: 22,
        stiffness: 250,
        mass: 0.82,
      });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 160 });
      translateY.value = withTiming(420, { duration: 180 });
    }
  }, [backdropOpacity, translateY, visible]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose, visible]);

  const panGesture = Gesture.Pan()
    .activeOffsetY([6, 6])
    .onUpdate((e) => {
      if (e.translationY > 0) {
        translateY.value = e.translationY;
      } else {
        translateY.value = e.translationY * 0.14;
      }
    })
    .onEnd((e) => {
      if (e.translationY > 75 || e.velocityY > 520) {
        translateY.value = withTiming(360, { duration: 170 }, (finished) => {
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
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close profile settings"
        />
      </Animated.View>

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
            <Text style={styles.title}>Profile & QA Tools</Text>
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onClose();
              }}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close settings sheet"
            >
              <CloseIcon size={18} color={COLORS.zincLight} />
            </Pressable>
          </View>

          <View style={styles.actionsList}>
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onReplaySplash();
              }}
              style={({ pressed }) => [
                styles.actionCard,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Replay Intro Splash"
            >
              <View style={styles.iconBubbleNeutral}>
                <PlayBadgeIcon size={16} color={COLORS.coralGlow} />
              </View>
              <View style={styles.actionTextCol}>
                <Text style={styles.actionTitle}>Replay Intro Splash</Text>
                <Text style={styles.actionSub}>
                  Preview the 2.4s launch animation & feed reveal
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onSimulateDeepLink();
              }}
              style={({ pressed }) => [
                styles.actionCard,
                styles.deepLinkCard,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Simulate Shared CTA Link"
            >
              <View style={styles.iconBubbleCoral}>
                <LinkIcon size={17} color={COLORS.coralGlow} />
              </View>
              <View style={styles.actionTextCol}>
                <Text style={styles.actionTitle}>
                  Simulate Shared CTA Link
                </Text>
                <Text style={styles.actionSub}>
                  Jump directly into a shared live CTA on Home
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onResetToGuest();
              }}
              style={({ pressed }) => [
                styles.actionCard,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                isGuestMode ? 'Sign Back In as @you' : 'Switch to Guest Mode'
              }
            >
              <View style={styles.iconBubbleNeutral}>
                <ProfileIcon size={17} color={COLORS.zincLight} />
              </View>
              <View style={styles.actionTextCol}>
                <Text style={styles.actionTitle}>
                  {isGuestMode ? 'Sign Back In (@you)' : 'Switch to Guest Mode'}
                </Text>
                <Text style={styles.actionSub}>
                  {isGuestMode
                    ? 'Restore @you profile & seeded Looms'
                    : 'Toggle Guest view & test 1-Tap Auth handoff'}
                </Text>
              </View>
            </Pressable>

            {!isGuestMode && (
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onToggleEmptyPreview();
                }}
                style={({ pressed }) => [
                  styles.actionCard,
                  isEmptyPreview && styles.deepLinkCard,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="switch"
                accessibilityState={{ checked: isEmptyPreview }}
                accessibilityLabel="Preview Empty Profile State"
              >
                <View
                  style={
                    isEmptyPreview
                      ? styles.iconBubbleCoral
                      : styles.iconBubbleNeutral
                  }
                >
                  <CameraIcon
                    size={17}
                    color={isEmptyPreview ? COLORS.coralGlow : COLORS.zincLight}
                  />
                </View>
                <View style={styles.actionTextCol}>
                  <Text style={styles.actionTitle}>
                    Preview Empty Profile State
                  </Text>
                  <Text style={styles.actionSub}>
                    {isEmptyPreview
                      ? 'Showing empty My Looms & My Drops states'
                      : 'Toggle empty states for testing'}
                  </Text>
                </View>
                <View
                  style={[
                    styles.toggleBadge,
                    isEmptyPreview && styles.toggleBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.toggleBadgeText,
                      isEmptyPreview && styles.toggleBadgeTextActive,
                    ]}
                  >
                    {isEmptyPreview ? 'ON' : 'OFF'}
                  </Text>
                </View>
              </Pressable>
            )}
          </View>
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
    zIndex: 88,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
  },
  sheet: {
    backgroundColor: 'rgba(18, 18, 22, 0.96)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handleBar: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    color: COLORS.white,
    letterSpacing: -0.2,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  actionsList: {
    gap: 10,
  },
  actionCard: {
    minHeight: 62,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  deepLinkCard: {
    borderColor: COLORS.coralBorder,
    backgroundColor: 'rgba(255, 79, 43, 0.10)',
  },
  iconBubbleCoral: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 79, 43, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBubbleNeutral: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextCol: {
    flex: 1,
  },
  actionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  actionSub: {
    marginTop: 2,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  toggleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  toggleBadgeActive: {
    backgroundColor: COLORS.coral,
    borderColor: COLORS.coral,
  },
  toggleBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.zincMuted,
  },
  toggleBadgeTextActive: {
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
