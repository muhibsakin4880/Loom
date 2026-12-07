import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import { DropAccessMode } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { YOU_MOCK_FOLLOWERS } from '../../data/creatorProfiles';
import {
  CheckIcon,
  CloseIcon,
  GlobeIcon,
  LockIcon,
  SearchIcon,
  UsersIcon,
} from '../icons/LoomIcons';
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics';

interface DropAccessSheetProps {
  visible: boolean;
  insets: EdgeInsets;
  initialAccess: DropAccessMode;
  initialAllowedDroppers?: string[];
  contextTitle?: string;
  zIndex?: number;
  onDismiss: () => void;
  onConfirm: (access: DropAccessMode, allowedDroppers: string[]) => void;
}

const ACCESS_OPTIONS: {
  mode: DropAccessMode;
  title: string;
  subtitle: string;
  Icon: React.FC<{ size?: number; color?: string }>;
}[] = [
  {
    mode: 'everyone',
    title: 'Everyone',
    subtitle: 'Anyone on Loom can drop into this collection.',
    Icon: GlobeIcon,
  },
  {
    mode: 'followers',
    title: 'Followers only',
    subtitle: 'Only people who follow you can add drops.',
    Icon: UsersIcon,
  },
  {
    mode: 'selected',
    title: 'Selected followers',
    subtitle: 'Handpick specific followers from your follower list.',
    Icon: LockIcon,
  },
];

export const DropAccessSheet: React.FC<DropAccessSheetProps> = ({
  visible,
  insets,
  initialAccess,
  initialAllowedDroppers = [],
  contextTitle,
  zIndex = 95,
  onDismiss,
  onConfirm,
}) => {
  const { height } = useWindowDimensions();
  const [draftAccess, setDraftAccess] = useState<DropAccessMode>(initialAccess);
  const [draftAllowed, setDraftAllowed] = useState<string[]>(
    initialAllowedDroppers,
  );
  const [searchQuery, setSearchQuery] = useState('');

  const translateY = useSharedValue(620);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setDraftAccess(initialAccess);
      setDraftAllowed(initialAllowedDroppers);
      setSearchQuery('');
      backdropOpacity.value = withTiming(1, { duration: 190 });
      translateY.value = withSpring(0, {
        damping: 24,
        stiffness: 260,
        mass: 0.84,
      });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 150 });
      translateY.value = withTiming(620, { duration: 170 });
    }
  }, [
    backdropOpacity,
    initialAccess,
    initialAllowedDroppers,
    translateY,
    visible,
  ]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onDismiss();
      return true;
    });
    return () => sub.remove();
  }, [onDismiss, visible]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss, visible]);

  const panGesture = Gesture.Pan()
    .activeOffsetY([6, 6])
    .onUpdate((e) => {
      translateY.value =
        e.translationY > 0 ? e.translationY : e.translationY * 0.12;
    })
    .onEnd((e) => {
      if (e.translationY > 85 || e.velocityY > 560) {
        translateY.value = withTiming(620, { duration: 170 }, (finished) => {
          if (finished) runOnJS(onDismiss)();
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

  const filteredFollowers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return YOU_MOCK_FOLLOWERS;
    return YOU_MOCK_FOLLOWERS.filter(
      (f) =>
        f.handle.toLowerCase().includes(q) ||
        f.displayName.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const toggleFollower = (handle: string) => {
    triggerLightHaptic();
    setDraftAllowed((prev) =>
      prev.includes(handle) ? prev.filter((h) => h !== handle) : [...prev, handle],
    );
  };

  const canConfirm = draftAccess !== 'selected' || draftAllowed.length >= 1;

  const handleDone = () => {
    if (!canConfirm) return;
    triggerMediumHaptic();
    onConfirm(
      draftAccess,
      draftAccess === 'selected' ? draftAllowed : [],
    );
  };

  if (!visible) return null;

  const sheetMaxHeight = Math.min(height * 0.86, 650);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.overlayRoot, { zIndex }]}
      pointerEvents="box-none"
    >
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
          accessibilityLabel="Close Who can drop selector"
        />
      </Animated.View>

      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight: sheetMaxHeight,
              paddingBottom: Math.max(insets.bottom, 14) + 8,
            },
            sheetStyle,
          ]}
        >
          <View style={styles.handleBar} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              {contextTitle && (
                <Text style={styles.contextKicker} numberOfLines={1}>
                  {contextTitle}
                </Text>
              )}
              <Text style={styles.title}>Who can drop</Text>
              <Text style={styles.subtitle}>
                Everyone can view & Tune In. Choose who can add drops.
              </Text>
            </View>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onDismiss();
              }}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close Who can drop sheet"
            >
              <CloseIcon size={18} color={COLORS.zincLight} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* 3 Radio Options */}
            <View style={styles.optionsList}>
              {ACCESS_OPTIONS.map(({ mode, title, subtitle, Icon }) => {
                const isSelected = draftAccess === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => {
                      triggerLightHaptic();
                      setDraftAccess(mode);
                    }}
                    style={({ pressed }) => [
                      styles.optionRow,
                      isSelected && styles.optionRowSelected,
                      pressed && styles.pressedSoft,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${title}. ${subtitle}`}
                  >
                    <View
                      style={[
                        styles.optionIconWrap,
                        isSelected && styles.optionIconWrapSelected,
                      ]}
                    >
                      <Icon
                        size={17}
                        color={isSelected ? COLORS.coralGlow : COLORS.zincLight}
                      />
                    </View>

                    <View style={styles.optionTextCol}>
                      <Text style={styles.optionTitle}>{title}</Text>
                      <Text style={styles.optionSub}>{subtitle}</Text>
                    </View>

                    <View
                      style={[
                        styles.radioOuter,
                        isSelected && styles.radioOuterSelected,
                      ]}
                    >
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Inline Follower Picker when Selected followers is active */}
            {draftAccess === 'selected' && (
              <View style={styles.pickerBox}>
                <View style={styles.pickerHeaderRow}>
                  <Text style={styles.pickerLabel}>YOUR FOLLOWERS</Text>
                  <Text
                    style={[
                      styles.pickerHelper,
                      draftAllowed.length === 0 && styles.pickerHelperWarn,
                    ]}
                  >
                    {draftAllowed.length === 0
                      ? 'Select at least 1 follower'
                      : `${draftAllowed.length} selected`}
                  </Text>
                </View>

                {/* Removable @handle chips for selected collaborators */}
                {draftAllowed.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.chipsRow}
                  >
                    {draftAllowed.map((handle) => (
                      <Pressable
                        key={handle}
                        onPress={() => toggleFollower(handle)}
                        style={({ pressed }) => [
                          styles.selectedChip,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${handle}`}
                      >
                        <Text style={styles.selectedChipText}>{handle}</Text>
                        <CloseIcon size={12} color={COLORS.coralGlow} />
                      </Pressable>
                    ))}
                  </ScrollView>
                )}

                {/* Search Input strictly filtering @you's followers */}
                <View style={styles.searchBar}>
                  <SearchIcon size={15} color={COLORS.zincMuted} />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search your followers..."
                    placeholderTextColor={COLORS.zincDim}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.searchInput,
                      Platform.OS === 'web' &&
                        ({ outlineStyle: 'none' } as unknown as object),
                    ]}
                  />
                  {searchQuery.length > 0 && (
                    <Pressable
                      onPress={() => setSearchQuery('')}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Clear follower search"
                    >
                      <CloseIcon size={14} color={COLORS.zincMuted} />
                    </Pressable>
                  )}
                </View>

                {/* Scrollable Follower Rows */}
                <View style={styles.followerRowsWrap}>
                  {filteredFollowers.length === 0 ? (
                    <Text style={styles.noMatchText}>
                      No followers match "{searchQuery.trim()}"
                    </Text>
                  ) : (
                    filteredFollowers.map((follower) => {
                      const picked = draftAllowed.includes(follower.handle);
                      return (
                        <Pressable
                          key={follower.handle}
                          onPress={() => toggleFollower(follower.handle)}
                          style={({ pressed }) => [
                            styles.followerRow,
                            picked && styles.followerRowPicked,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: picked }}
                          accessibilityLabel={`${follower.displayName} ${follower.handle}`}
                        >
                          <View
                            style={[
                              styles.followerAvatar,
                              { backgroundColor: follower.avatarColor },
                            ]}
                          >
                            <Text style={styles.followerInitials}>
                              {follower.initials}
                            </Text>
                          </View>

                          <View style={styles.followerMeta}>
                            <Text style={styles.followerName} numberOfLines={1}>
                              {follower.displayName}
                            </Text>
                            <Text style={styles.followerHandle} numberOfLines={1}>
                              {follower.handle}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.checkBox,
                              picked && styles.checkBoxPicked,
                            ]}
                          >
                            {picked && (
                              <CheckIcon size={12.5} color={COLORS.white} />
                            )}
                          </View>
                        </Pressable>
                      );
                    })
                  )}
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer Done CTA */}
          <View style={styles.footerRow}>
            <Pressable
              onPress={handleDone}
              disabled={!canConfirm}
              style={({ pressed }) => [
                styles.doneBtn,
                !canConfirm && styles.doneBtnDisabled,
                pressed && canConfirm && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Confirm drop access"
            >
              <Text style={styles.doneText}>
                {draftAccess === 'selected' && draftAllowed.length > 0
                  ? `Done (${draftAllowed.length} selected)`
                  : 'Done'}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </GestureDetector>
    </KeyboardAvoidingView>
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
    gap: 12,
    marginBottom: 14,
  },
  headerTextCol: {
    flex: 1,
    gap: 3,
  },
  contextKicker: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 1.1,
    color: COLORS.coralGlow,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 19,
    color: COLORS.white,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: COLORS.zincMuted,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    flexShrink: 1,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 10,
  },
  optionsList: {
    gap: 9,
  },
  optionRow: {
    minHeight: 62,
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  optionRowSelected: {
    backgroundColor: 'rgba(255, 79, 43, 0.12)',
    borderColor: COLORS.coralBorder,
  },
  optionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconWrapSelected: {
    backgroundColor: 'rgba(255, 79, 43, 0.20)',
  },
  optionTextCol: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.white,
  },
  optionSub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16.5,
    color: COLORS.zincMuted,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.75,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: COLORS.coral,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.coral,
  },
  pickerBox: {
    borderRadius: 16,
    padding: 12,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    gap: 10,
  },
  pickerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pickerLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 1,
    color: COLORS.zincMuted,
  },
  pickerHelper: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.zincLight,
  },
  pickerHelperWarn: {
    color: COLORS.coralGlow,
  },
  chipsRow: {
    gap: 7,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 79, 43, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
  },
  selectedChipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.white,
  },
  searchBar: {
    height: 40,
    borderRadius: 12,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    color: COLORS.white,
    paddingVertical: 6,
  },
  followerRowsWrap: {
    gap: 4,
  },
  followerRow: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  followerRowPicked: {
    backgroundColor: 'rgba(255, 79, 43, 0.09)',
  },
  followerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followerInitials: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: COLORS.white,
  },
  followerMeta: {
    flex: 1,
    minWidth: 0,
  },
  followerName: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  followerHandle: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.26)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxPicked: {
    backgroundColor: COLORS.coral,
    borderColor: COLORS.coral,
  },
  noMatchText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.zincMuted,
    textAlign: 'center',
    paddingVertical: 14,
  },
  footerRow: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.10)',
  },
  doneBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  doneBtnDisabled: {
    opacity: 0.38,
    shadowOpacity: 0,
  },
  doneText: {
    fontFamily: FONTS.extraBold,
    fontSize: 14.5,
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
});
