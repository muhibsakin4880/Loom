import React, { useEffect } from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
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
import { COLORS, FONTS } from '../../theme/tokens';
import { resolveCreatorProfile } from '../../data/creatorProfiles';
import { TuneInLoomButton } from '../common/RelationshipControls';
import {
  ChevronRightIcon,
  CloseIcon,
  LockIcon,
  UsersIcon,
} from '../icons/LoomIcons';
import { getChannelDropAccess } from '../../utils/dropAccess';
import { triggerLightHaptic } from '../../utils/haptics';

interface DropAccessInfoSheetProps {
  channel: CtaChannel | null;
  channelsData: CtaChannel[];
  insets: EdgeInsets;
  isTunedIn: boolean;
  followedCreators: string[];
  currentUserHandle: string | null;
  isHigherModalOpen: boolean;
  onClose: () => void;
  onOpenCreatorProfile: (handle: string) => void;
  onToggleTuneIn: (channel: CtaChannel) => void;
  onFollowToDrop: (channel: CtaChannel) => void;
}

export const DropAccessInfoSheet: React.FC<DropAccessInfoSheetProps> = ({
  channel,
  channelsData,
  insets,
  isTunedIn,
  followedCreators,
  currentUserHandle,
  isHigherModalOpen,
  onClose,
  onOpenCreatorProfile,
  onToggleTuneIn,
  onFollowToDrop,
}) => {
  const { height } = useWindowDimensions();
  const translateY = useSharedValue(480);
  const backdropOpacity = useSharedValue(0);

  const visible = channel !== null;

  useEffect(() => {
    if (visible) {
      backdropOpacity.value = withTiming(1, { duration: 190 });
      translateY.value = withSpring(0, {
        damping: 22,
        stiffness: 260,
        mass: 0.82,
      });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 150 });
      translateY.value = withTiming(480, { duration: 170 });
    }
  }, [backdropOpacity, channel?.id, translateY, visible]);

  useEffect(() => {
    if (!visible || isHigherModalOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [isHigherModalOpen, onClose, visible]);

  useEffect(() => {
    if (!visible || isHigherModalOpen || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isHigherModalOpen, onClose, visible]);

  const panGesture = Gesture.Pan()
    .enabled(visible && !isHigherModalOpen)
    .activeOffsetY([6, 6])
    .onUpdate((e) => {
      translateY.value =
        e.translationY > 0 ? e.translationY : e.translationY * 0.12;
    })
    .onEnd((e) => {
      if (e.translationY > 75 || e.velocityY > 540) {
        translateY.value = withTiming(480, { duration: 170 }, (finished) => {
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

  if (!channel) return null;

  const accessMode = getChannelDropAccess(channel);
  const architectProfile = resolveCreatorProfile(
    channel.architectHandle,
    channelsData,
  );
  const allowedHandles = channel.allowedDroppers ?? [];
  const isArchitect =
    Boolean(currentUserHandle) && channel.architectHandle === currentUserHandle;
  const isFollowingArchitect =
    Boolean(currentUserHandle) &&
    followedCreators.includes(channel.architectHandle);

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close drop access details"
        />
      </Animated.View>

      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight: Math.min(height * 0.72, 520),
              paddingBottom: Math.max(insets.bottom, 16) + 10,
            },
            sheetStyle,
          ]}
        >
          <View style={styles.handleBar} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={styles.iconCircle}>
                {accessMode === 'followers' ? (
                  <UsersIcon size={17} color={COLORS.coralGlow} />
                ) : (
                  <LockIcon size={16} color={COLORS.coralGlow} />
                )}
              </View>
              <View style={styles.headerMeta}>
                <Text style={styles.title}>
                  {accessMode === 'followers'
                    ? 'Followers only'
                    : 'Invite-only drops'}
                </Text>
                <Text style={styles.subtitle}>
                  {accessMode === 'followers'
                    ? `Only followers of ${channel.architectHandle} can drop here.`
                    : `Only ${channel.architectHandle} and selected droppers can contribute. Viewing & Tuning In stay open to everyone.`}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onClose();
              }}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close access info sheet"
            >
              <CloseIcon size={18} color={COLORS.zincLight} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Architect Row */}
            <Text style={styles.sectionLabel}>ARCHITECT</Text>
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onOpenCreatorProfile(channel.architectHandle);
              }}
              style={({ pressed }) => [
                styles.personRow,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Open architect profile ${channel.architectHandle}`}
            >
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: architectProfile.avatarColor },
                ]}
              >
                <Text style={styles.avatarText}>
                  {architectProfile.initials}
                </Text>
              </View>

              <View style={styles.personMeta}>
                <Text style={styles.personName} numberOfLines={1}>
                  {architectProfile.displayName}
                </Text>
                <Text style={styles.personHandle} numberOfLines={1}>
                  {channel.architectHandle} · Host
                </Text>
              </View>

              <ChevronRightIcon size={15} color={COLORS.zincMuted} />
            </Pressable>

            {/* Selected Droppers List for Invite-only */}
            {accessMode === 'selected' && (
              <>
                <Text style={styles.sectionLabel}>
                  SELECTED DROPPERS ({allowedHandles.length})
                </Text>
                <View style={styles.peopleList}>
                  {allowedHandles.length === 0 ? (
                    <Text style={styles.emptyText}>
                      Only the Architect is currently dropping here.
                    </Text>
                  ) : (
                    allowedHandles.map((handle) => {
                      const info = resolveCreatorProfile(handle, channelsData);
                      return (
                        <Pressable
                          key={handle}
                          onPress={() => {
                            triggerLightHaptic();
                            onOpenCreatorProfile(handle);
                          }}
                          style={({ pressed }) => [
                            styles.personRow,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Open creator profile ${handle}`}
                        >
                          <View
                            style={[
                              styles.avatar,
                              { backgroundColor: info.avatarColor },
                            ]}
                          >
                            <Text style={styles.avatarText}>{info.initials}</Text>
                          </View>

                          <View style={styles.personMeta}>
                            <Text style={styles.personName} numberOfLines={1}>
                              {info.displayName}
                            </Text>
                            <Text style={styles.personHandle} numberOfLines={1}>
                              {handle}
                            </Text>
                          </View>

                          <ChevronRightIcon size={15} color={COLORS.zincMuted} />
                        </Pressable>
                      );
                    })
                  )}
                </View>
              </>
            )}
          </ScrollView>

          {/* Bottom Audience / Unlock Actions */}
          <View style={styles.footerRow}>
            {accessMode === 'followers' && !isArchitect && !isFollowingArchitect && (
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onClose();
                  onFollowToDrop(channel);
                }}
                style={({ pressed }) => [
                  styles.followToDropBtn,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Follow ${channel.architectHandle} to Drop`}
              >
                <Text style={styles.followToDropText} numberOfLines={1}>
                  Follow {channel.architectHandle} to Drop
                </Text>
              </Pressable>
            )}

            <TuneInLoomButton
              isTunedIn={isTunedIn}
              onPress={() => onToggleTuneIn(channel)}
              accessibilityLabel={
                isTunedIn
                  ? `Tuned in to ${channel.title}`
                  : `Tune in to ${channel.title}`
              }
            />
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
    zIndex: 80,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  sheet: {
    backgroundColor: '#121216',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingTop: 10,
    paddingHorizontal: 18,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 79, 43, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  headerMeta: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    color: COLORS.white,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 17.5,
    color: COLORS.zincMuted,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    flexShrink: 1,
  },
  scrollContent: {
    gap: 8,
    paddingBottom: 12,
  },
  sectionLabel: {
    marginTop: 4,
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 1.05,
    color: COLORS.zincMuted,
  },
  peopleList: {
    gap: 6,
  },
  personRow: {
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: COLORS.white,
  },
  personMeta: {
    flex: 1,
    minWidth: 0,
  },
  personName: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  personHandle: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  emptyText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.zincMuted,
    paddingVertical: 8,
  },
  footerRow: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 10,
  },
  followToDropBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followToDropText: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.obsidian,
  },
  pressedSoft: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
});
