import React, { useEffect } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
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
import { CtaChannel } from '../../types/loom';
import { resolveCreatorProfile } from '../../data/creatorProfiles';
import { COLORS, FONTS } from '../../theme/tokens';
import { FollowCreatorButton } from '../common/RelationshipControls';
import { CloseIcon } from '../icons/LoomIcons';
import { triggerLightHaptic } from '../../utils/haptics';

interface FollowingCreatorsSheetProps {
  visible: boolean;
  insets: EdgeInsets;
  followedCreators: string[];
  channelsData: CtaChannel[];
  onClose: () => void;
  onToggleFollow: (handle: string) => void;
  onOpenCreatorProfile: (handle: string) => void;
}

export const FollowingCreatorsSheet: React.FC<FollowingCreatorsSheetProps> = ({
  visible,
  insets,
  followedCreators,
  channelsData,
  onClose,
  onToggleFollow,
  onOpenCreatorProfile,
}) => {
  const translateY = useSharedValue(440);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      backdropOpacity.value = withTiming(1, { duration: 190 });
      translateY.value = withSpring(0, {
        damping: 22,
        stiffness: 255,
        mass: 0.82,
      });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 150 });
      translateY.value = withTiming(440, { duration: 170 });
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
      translateY.value =
        e.translationY > 0 ? e.translationY : e.translationY * 0.14;
    })
    .onEnd((e) => {
      if (e.translationY > 75 || e.velocityY > 520) {
        translateY.value = withTiming(440, { duration: 170 }, (finished) => {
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
          accessibilityLabel="Close following creators"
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
            <View>
              <Text style={styles.title}>
                Following ({followedCreators.length})
              </Text>
              <Text style={styles.subtitle}>
                Creators you follow across Loom
              </Text>
            </View>
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onClose();
              }}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close following list"
            >
              <CloseIcon size={18} color={COLORS.zincLight} />
            </Pressable>
          </View>

          {followedCreators.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>Not following anyone yet</Text>
              <Text style={styles.emptySub}>
                Tap + on any Drop avatar or Follow inside a Creator Profile.
              </Text>
            </View>
          ) : (
            <ScrollView
              style={styles.listScroll}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {followedCreators.map((handle) => {
                const profile = resolveCreatorProfile(handle, channelsData);
                const architectedCount = channelsData.filter(
                  (c) => c.architectHandle === handle,
                ).length;

                return (
                  <View key={handle} style={styles.creatorRow}>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        onClose();
                        onOpenCreatorProfile(handle);
                      }}
                      style={({ pressed }) => [
                        styles.creatorMain,
                        pressed && styles.pressedSoft,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Open profile ${handle}`}
                    >
                      <View
                        style={[
                          styles.avatarCircle,
                          { backgroundColor: profile.avatarColor },
                        ]}
                      >
                        <Text style={styles.avatarInitials}>
                          {profile.initials}
                        </Text>
                      </View>
                      <View style={styles.creatorMeta}>
                        <Text style={styles.displayName} numberOfLines={1}>
                          {profile.displayName}
                        </Text>
                        <Text style={styles.handleSub} numberOfLines={1}>
                          {profile.handle} ·{' '}
                          {architectedCount > 0
                            ? `${architectedCount} ${architectedCount === 1 ? 'Loom' : 'Looms'}`
                            : `📍 ${profile.city}`}
                        </Text>
                      </View>
                    </Pressable>

                    <FollowCreatorButton
                      isFollowing
                      size="sm"
                      onPress={() => onToggleFollow(handle)}
                      accessibilityLabel={`Unfollow ${handle}`}
                    />
                  </View>
                );
              })}
            </ScrollView>
          )}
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
    zIndex: 89,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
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
    maxHeight: '72%',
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
  subtitle: {
    marginTop: 2,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  listScroll: {
    maxHeight: 340,
  },
  listContent: {
    gap: 10,
    paddingBottom: 6,
  },
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  creatorMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  avatarInitials: {
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    color: COLORS.white,
  },
  creatorMeta: {
    flex: 1,
    minWidth: 0,
  },
  displayName: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.white,
  },
  handleSub: {
    marginTop: 1,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  emptyBox: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.white,
  },
  emptySub: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.zincMuted,
    textAlign: 'center',
    maxWidth: 260,
  },
  pressedSoft: {
    opacity: 0.85,
  },
});
