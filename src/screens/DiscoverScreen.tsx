import React, { useEffect, useMemo, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { CtaCategory, CtaChannel } from '../types/loom';
import { COLORS, FONTS } from '../theme/tokens';
import { LoomMark } from '../components/brand/LoomMark';
import { DropThumbnailContent } from '../components/common/DropThumbnailContent';
import { GlassSurface } from '../components/common/GlassSurface';
import { TuneInLoomButton } from '../components/common/RelationshipControls';
import {
  CloseIcon,
  MixedLayersIcon,
  PlayBadgeIcon,
  SearchIcon,
  SignalWaveIcon,
} from '../components/icons/LoomIcons';
import { triggerLightHaptic } from '../utils/haptics';

type DiscoverFilter = 'All' | CtaCategory;

const DISCOVER_FILTERS: DiscoverFilter[] = [
  'All',
  'Trending',
  'Fun',
  'Lifestyle',
  'Opinion',
  'City',
];

interface DiscoverScreenProps {
  insets: EdgeInsets;
  navHeight: number;
  channelsData: CtaChannel[];
  tunedInLoomIds: string[];
  onSelectCta: (channel: CtaChannel) => void;
  onToggleTuneIn: (channel: CtaChannel) => void;
  onLaunchFromSearch: (prefillTitle: string) => void;
}

/** Every Loom accepts all four formats — badges must never claim a lock. */
const OpenFormatChip: React.FC = () => (
  <View style={styles.cardFormatBadge}>
    <MixedLayersIcon size={11} color={COLORS.coralGlow} />
    <Text style={styles.cardFormatText}>OPEN FORMAT · 📷 🎬 ✍️</Text>
  </View>
);

export const DiscoverScreen: React.FC<DiscoverScreenProps> = ({
  insets,
  navHeight,
  channelsData,
  tunedInLoomIds,
  onSelectCta,
  onToggleTuneIn,
  onLaunchFromSearch,
}) => {
  const { width } = useWindowDimensions();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<DiscoverFilter>('All');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const pulseScale = useSharedValue(1);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.35, { duration: 850, easing: Easing.inOut(Easing.quad) }),
        withTiming(1.0, { duration: 850, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [pulseScale]);

  const pulseDotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredChannels = useMemo(() => {
    const byCategory = channelsData.filter((ch) => {
      if (selectedFilter === 'All') return true;
      if (selectedFilter === 'Trending') {
        return ch.category === 'Trending' || ch.trendingRank <= 3;
      }
      return ch.category === selectedFilter;
    });

    const bySearch = normalizedQuery
      ? byCategory.filter((ch) => {
          const haystack = [
            ch.title,
            ch.instruction ?? '',
            ch.category ?? '',
            ch.architectHandle,
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(normalizedQuery);
        })
      : byCategory;

    // Prioritize newly launched Looms right after #1 trending spotlight
    return [...bySearch].sort((a, b) => {
      if (a.freshRank < 1 && b.freshRank >= 1) return -1;
      if (b.freshRank < 1 && a.freshRank >= 1) return 1;
      return a.trendingRank - b.trendingRank;
    });
  }, [channelsData, normalizedQuery, selectedFilter]);

  const showSpotlight =
    normalizedQuery === '' &&
    (selectedFilter === 'All' || selectedFilter === 'Trending') &&
    filteredChannels.length > 0;

  // #1 hottest CTA (lowest trendingRank)
  const spotlightChannel = useMemo(() => {
    if (!showSpotlight) return null;
    return [...filteredChannels].sort(
      (a, b) => a.trendingRank - b.trendingRank,
    )[0];
  }, [filteredChannels, showSpotlight]);

  const gridChannels = useMemo(() => {
    if (!spotlightChannel) return filteredChannels;
    return filteredChannels.filter((ch) => ch.id !== spotlightChannel.id);
  }, [filteredChannels, spotlightChannel]);

  const cardWidth = Math.floor((width - 32 - 12) / 2);
  const upperQuery = searchQuery.trim().toUpperCase();

  const handleCardPress = (channel: CtaChannel) => {
    triggerLightHaptic();
    Keyboard.dismiss();
    onSelectCta(channel);
  };

  const spotlightTopDrop = spotlightChannel?.drops[0];

  return (
    <View style={styles.root}>
      {/* A. Sticky Search & Category Header */}
      <View
        style={[
          styles.stickyHeader,
          { paddingTop: Math.max(insets.top, 10) + 8 },
        ]}
      >
        <View style={styles.titleRow}>
          <View style={styles.titleBrandLockup}>
            <LoomMark size={24} idPrefix="discover-mark" />
            <Text style={styles.screenTitle}>Discover</Text>
          </View>
          <View style={styles.liveCountPill}>
            <View style={styles.liveCountDot} />
            <Text style={styles.liveCountText}>
              {channelsData.length} live Looms
            </Text>
          </View>
        </View>

        {/* Glassmorphic Live Search Bar */}
        <View
          style={[
            styles.searchBarShell,
            isSearchFocused && styles.searchBarFocused,
          ]}
        >
          <SearchIcon
            size={17}
            color={isSearchFocused ? COLORS.white : COLORS.zincMuted}
          />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            placeholder="Search Looms, topics, or @architects..."
            placeholderTextColor={COLORS.zincDim}
            returnKeyType="search"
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
              onPress={() => {
                triggerLightHaptic();
                setSearchQuery('');
              }}
              style={styles.clearBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <CloseIcon size={15} color={COLORS.zincLight} />
            </Pressable>
          )}
        </View>

        {/* Horizontal Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.categoryStrip}
        >
          {DISCOVER_FILTERS.map((filter) => {
            const isActive = selectedFilter === filter;
            return (
              <Pressable
                key={filter}
                onPress={() => {
                  triggerLightHaptic();
                  setSelectedFilter(filter);
                }}
                style={({ pressed }) => [
                  styles.categoryPill,
                  isActive && styles.categoryPillActive,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <Text
                  style={[
                    styles.categoryLabel,
                    isActive && styles.categoryLabelActive,
                  ]}
                >
                  {filter}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Scrollable Discovery Body */}
      <ScrollView
        style={styles.scrollBody}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: navHeight + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* D. Smart Empty Search State (Discovery-to-Creation Funnel) */}
        {filteredChannels.length === 0 ? (
          <GlassSurface borderRadius={22} style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <LoomMark size={28} idPrefix="discover-empty-mark" />
            </View>
            <Text style={styles.emptyTitle}>
              {upperQuery
                ? `No live Loom for "${upperQuery}" yet`
                : `No live Looms in ${selectedFilter} yet`}
            </Text>
            <Text style={styles.emptySubtext}>
              Start it now and be the Architect.
            </Text>
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                Keyboard.dismiss();
                onLaunchFromSearch(upperQuery || '');
              }}
              style={({ pressed }) => [
                styles.emptyLaunchBtn,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                upperQuery
                  ? `Launch ${upperQuery}`
                  : `Launch a ${selectedFilter} Loom`
              }
            >
              <Text style={styles.emptyLaunchLabel} numberOfLines={1}>
                {upperQuery
                  ? `Launch "${upperQuery}"`
                  : `Launch ${selectedFilter} Loom`}
              </Text>
            </Pressable>
          </GlassSurface>
        ) : (
          <>
            {/* B. "Buzzing Right Now" Spotlight Card */}
            {spotlightChannel && spotlightTopDrop && (
              <View style={styles.spotlightCard}>
                <DropThumbnailContent
                  drop={spotlightTopDrop}
                  variant="spotlight"
                  fallbackTitle={spotlightChannel.title}
                />

                {/* Sibling surface tap target avoids nested <button> DOM warnings */}
                <Pressable
                  onPress={() => handleCardPress(spotlightChannel)}
                  style={({ pressed }) => [
                    styles.cardSurfaceTap,
                    pressed && styles.pressedCard,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Buzzing now: ${spotlightChannel.title}`}
                />

                {/* Top Spotlight Row */}
                <View style={styles.spotlightTopRow} pointerEvents="box-none">
                  <View style={styles.buzzingBadge} pointerEvents="none">
                    <Animated.View style={[styles.buzzDot, pulseDotStyle]} />
                    <Text style={styles.buzzText}>BUZZING NOW</Text>
                  </View>
                  <View
                    style={styles.spotlightTopBadges}
                    pointerEvents="box-none"
                  >
                    <TuneInLoomButton
                      isTunedIn={tunedInLoomIds.includes(spotlightChannel.id)}
                      compact
                      onPress={() => onToggleTuneIn(spotlightChannel)}
                      accessibilityLabel={
                        tunedInLoomIds.includes(spotlightChannel.id)
                          ? `Tuned in to ${spotlightChannel.title}`
                          : `Tune in to ${spotlightChannel.title}`
                      }
                    />
                    <OpenFormatChip />
                  </View>
                </View>

                {/* Center CTA Title & Architect */}
                <View style={styles.spotlightCenter} pointerEvents="none">
                  <Text style={styles.spotlightTitle} numberOfLines={2}>
                    {spotlightChannel.title}
                  </Text>
                  <Text style={styles.spotlightArchitect}>
                    by{' '}
                    <Text style={styles.spotlightHandle}>
                      {spotlightChannel.architectHandle}
                    </Text>{' '}
                    · {spotlightChannel.totalDropsLabel}
                  </Text>
                </View>

                {/* Bottom Row: Overlapping Mini Avatars + Momentum + Tap In */}
                <View
                  style={styles.spotlightBottomRow}
                  pointerEvents="none"
                >
                  <View style={styles.spotlightSocialProof}>
                    <View style={styles.avatarStack}>
                      {spotlightChannel.drops.slice(0, 3).map((d, idx) => (
                        <View
                          key={d.id}
                          style={[
                            styles.miniStackAvatar,
                            {
                              backgroundColor: d.author.avatarColor,
                              marginLeft: idx === 0 ? 0 : -8,
                              zIndex: 3 - idx,
                            },
                          ]}
                        >
                          <Text style={styles.miniStackInitials}>
                            {d.author.initials}
                          </Text>
                        </View>
                      ))}
                    </View>
                    <Text style={styles.spotlightMomentum} numberOfLines={1}>
                      {spotlightChannel.momentumText.replace(
                        'people dropped in the last ',
                        'dropped in ',
                      )}
                    </Text>
                  </View>

                  <View style={styles.tapInPill}>
                    <Text style={styles.tapInLabel}>Tap In →</Text>
                  </View>
                </View>
              </View>
            )}

            {/* C. 2-Column Visual CTA Collection Grid */}
            {gridChannels.length > 0 && (
              <View style={styles.gridSection}>
                <View style={styles.gridSectionHeader}>
                  <Text style={styles.gridSectionTitle}>
                    {normalizedQuery
                      ? `Matching Looms (${gridChannels.length})`
                      : selectedFilter === 'All'
                        ? 'Live Collections'
                        : `${selectedFilter} Looms`}
                  </Text>
                </View>

                <View style={styles.gridContainer}>
                  {gridChannels.map((channel) => {
                    const topDrop = channel.drops[0];
                    const isChannelTunedIn = tunedInLoomIds.includes(
                      channel.id,
                    );

                    return (
                      <Pressable
                        key={channel.id}
                        onPress={() => handleCardPress(channel)}
                        style={({ pressed }) => [
                          styles.gridCard,
                          { width: cardWidth },
                          pressed && styles.pressedCard,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`${channel.title}, ${channel.totalDropsLabel}`}
                      >
                        <DropThumbnailContent
                          drop={topDrop}
                          variant="grid"
                          reelBadgePosition="none"
                          fallbackTitle={channel.title}
                        />

                        {/* Top-left Format Badge + Top-right Glowing Tuned In Signal Badge */}
                        <View style={styles.gridCardTop}>
                          <OpenFormatChip />

                          {isChannelTunedIn && (
                            <View style={styles.gridTunedSignalBadge}>
                              <SignalWaveIcon
                                size={11}
                                color={COLORS.coralGlow}
                              />
                              <View style={styles.gridTunedDot} />
                            </View>
                          )}
                        </View>

                        {/* Bottom Overlay: Title, Count, Architect */}
                        <View style={styles.gridCardBottom}>
                          <Text style={styles.gridCardTitle} numberOfLines={2}>
                            {channel.title}
                          </Text>
                          <View style={styles.gridCardMeta}>
                            <Text style={styles.gridCardDrops} numberOfLines={1}>
                              {channel.totalDropsLabel}
                            </Text>
                            <Text style={styles.gridCardDot}>·</Text>
                            <Text style={styles.gridCardArchitect} numberOfLines={1}>
                              by {channel.architectHandle}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  stickyHeader: {
    backgroundColor: COLORS.obsidian,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    zIndex: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleBrandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  screenTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  liveCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  liveCountDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.coral,
  },
  liveCountText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.zincLight,
  },
  searchBarShell: {
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingLeft: 14,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  searchBarFocused: {
    borderColor: COLORS.coral,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.white,
    paddingVertical: 8,
  },
  clearBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryStrip: {
    gap: 8,
    paddingTop: 12,
  },
  categoryPill: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryPillActive: {
    backgroundColor: COLORS.coral,
    borderColor: COLORS.coralGlow,
  },
  categoryLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.zincLight,
  },
  categoryLabelActive: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 18,
  },
  spotlightCard: {
    borderRadius: 22,
    minHeight: 186,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    padding: 16,
    justifyContent: 'space-between',
    backgroundColor: '#121216',
    position: 'relative',
  },
  cardSurfaceTap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  spotlightTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  spotlightTopBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  buzzingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 79, 43, 0.20)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
  },
  buzzDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.coral,
  },
  buzzText: {
    fontFamily: FONTS.extraBold,
    fontSize: 10.5,
    letterSpacing: 0.75,
    color: COLORS.coralGlow,
  },
  spotlightCenter: {
    marginVertical: 14,
    zIndex: 2,
  },
  spotlightTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: 0.3,
    color: COLORS.white,
  },
  spotlightArchitect: {
    marginTop: 5,
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.zincLight,
  },
  spotlightHandle: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  spotlightBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 2,
  },
  spotlightSocialProof: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniStackAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStackInitials: {
    fontFamily: FONTS.bold,
    fontSize: 8.5,
    color: COLORS.white,
  },
  spotlightMomentum: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincLight,
  },
  tapInPill: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapInLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 12.5,
    color: COLORS.white,
  },
  gridSection: {
    gap: 12,
  },
  gridSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gridSectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.zincLight,
    letterSpacing: 0.1,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridCard: {
    height: 214,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: 12,
    justifyContent: 'space-between',
    backgroundColor: '#121216',
  },
  gridCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  gridTunedSignalBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 79, 43, 0.22)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  gridTunedDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.coral,
    borderWidth: 1,
    borderColor: COLORS.obsidian,
  },
  cardFormatBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  cardFormatText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
    color: COLORS.white,
  },
  gridCardBottom: {
    gap: 4,
  },
  gridCardTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.25,
    color: COLORS.white,
  },
  gridCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gridCardDrops: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.zincLight,
    flexShrink: 0,
  },
  gridCardDot: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.zincMuted,
  },
  gridCardArchitect: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.zincMuted,
    flexShrink: 1,
  },
  emptyCard: {
    marginTop: 20,
    padding: 24,
    alignItems: 'center',
    backgroundColor: COLORS.glassSurfaceSheet,
    borderColor: COLORS.glassBorder,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 79, 43, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    lineHeight: 24,
    color: COLORS.white,
    textAlign: 'center',
  },
  emptySubtext: {
    marginTop: 6,
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  emptyLaunchBtn: {
    marginTop: 18,
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: 24,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
  },
  emptyLaunchLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.white,
    letterSpacing: 0.3,
  },
  pressedCard: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  pressedSoft: {
    opacity: 0.84,
    transform: [{ scale: 0.96 }],
  },
});
