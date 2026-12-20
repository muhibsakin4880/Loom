import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  FollowCreatorButton,
  TuneInLoomButton,
} from '../components/common/RelationshipControls';
import { SmoothPressable } from '../components/common/SmoothPressable';
import {
  CreatorCatalogueCard,
  LoomCatalogueCard,
} from '../components/discover/DiscoverCards';
import { DiscoverCatalogueModalPayload } from '../components/discover/DiscoverCatalogueModal';
import { HorizontalCatalogueRail } from '../components/discover/HorizontalCatalogueRail';
import {
  ClockIcon,
  CloseIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
} from '../components/icons/LoomIcons';
import {
  buildDiscoverCreatorsDirectory,
  DiscoverCreatorItem,
} from '../data/creatorProfiles';
import { COLORS, FONTS } from '../theme/tokens';
import { CtaCategory, CtaChannel, DiscoverTabFilter } from '../types/loom';
import { CTA_CATEGORIES } from '../utils/ctaMatcher';
import {
  buildForYouEntries,
  findHighlightRange,
  searchDiscoverCatalogue,
} from '../utils/discoverSearch';
import { formatCompactCount } from '../utils/format';
import { triggerLightHaptic } from '../utils/haptics';

interface DiscoverScreenProps {
  insets: EdgeInsets;
  navHeight: number;
  channelsData: CtaChannel[];
  sparkedMap: Record<string, boolean>;
  followedCreators: string[];
  tunedInLoomIds: string[];
  currentUserHandle: string | null;
  recentSearches: string[];
  dismissedDiscoverIds: string[];
  onAddRecentSearch: (term: string) => void;
  onRemoveRecentSearch: (term: string) => void;
  onClearRecentSearches: () => void;
  onDismissDiscoverItem: (dismissKey: string) => void;
  onOpenSeeAll: (payload: DiscoverCatalogueModalPayload) => void;
  onSelectCta: (channel: CtaChannel) => void;
  onOpenCreatorProfile: (handle: string) => void;
  onToggleFollow: (handle: string) => void;
  onToggleTuneIn: (channel: CtaChannel) => void;
  onLaunchFromSearch: (prefillTitle: string) => void;
}

const QUICK_CATEGORIES: ReadonlyArray<'All' | CtaCategory> = [
  'All',
  ...CTA_CATEGORIES,
];

const HighlightedText: React.FC<{
  text: string;
  query: string;
  style: object;
  highlightStyle: object;
}> = ({ text, query, style, highlightStyle }) => {
  const range = findHighlightRange(text, query);
  if (!range) {
    return (
      <Text style={style} numberOfLines={1}>
        {text}
      </Text>
    );
  }
  const before = text.slice(0, range.start);
  const match = text.slice(range.start, range.end);
  const after = text.slice(range.end);
  return (
    <Text style={style} numberOfLines={1}>
      {before}
      <Text style={highlightStyle}>{match}</Text>
      {after}
    </Text>
  );
};

export const DiscoverScreen: React.FC<DiscoverScreenProps> = React.memo(({
  insets,
  navHeight,
  channelsData,
  sparkedMap,
  followedCreators,
  tunedInLoomIds,
  currentUserHandle,
  recentSearches,
  dismissedDiscoverIds,
  onAddRecentSearch,
  onRemoveRecentSearch,
  onClearRecentSearches,
  onDismissDiscoverItem,
  onOpenSeeAll,
  onSelectCta,
  onOpenCreatorProfile,
  onToggleFollow,
  onToggleTuneIn,
  onLaunchFromSearch,
}) => {
  const [query, setQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'All' | CtaCategory>(
    'All',
  );
  const [searchFilter, setSearchFilter] = useState<DiscoverTabFilter>('all');
  const [worthSeed, setWorthSeed] = useState(0);
  const refreshAnim = useRef(new Animated.Value(0)).current;

  const dismissedSet = useMemo(
    () => new Set(dismissedDiscoverIds),
    [dismissedDiscoverIds],
  );

  const creatorsDirectory = useMemo(
    () =>
      buildDiscoverCreatorsDirectory(
        channelsData,
        sparkedMap,
        followedCreators,
        currentUserHandle,
      ),
    [channelsData, sparkedMap, followedCreators, currentUserHandle],
  );

  const categoryFilteredChannels = useMemo(() => {
    if (selectedCategory === 'All') return channelsData;
    const filtered = channelsData.filter(
      (ch) => (ch.category || 'Trending') === selectedCategory,
    );
    return filtered.length > 0 ? filtered : channelsData;
  }, [channelsData, selectedCategory]);

  const loomsToTuneInto = useMemo(
    () =>
      [...categoryFilteredChannels]
        .filter((c) => !dismissedSet.has(`loom:${c.id}`))
        .sort((a, b) => a.trendingRank - b.trendingRank),
    [categoryFilteredChannels, dismissedSet],
  );

  const architectsAndCreators = useMemo(
    () =>
      creatorsDirectory.filter(
        (c) => !dismissedSet.has(`creator:${c.handle}`),
      ),
    [creatorsDirectory, dismissedSet],
  );

  const worthExploringEntries = useMemo(
    () =>
      buildForYouEntries(
        categoryFilteredChannels,
        creatorsDirectory,
        dismissedSet,
        worthSeed,
      ),
    [categoryFilteredChannels, creatorsDirectory, dismissedSet, worthSeed],
  );

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  const searchResults = useMemo(
    () =>
      searchDiscoverCatalogue(
        query,
        channelsData,
        creatorsDirectory,
        dismissedSet,
      ),
    [query, channelsData, creatorsDirectory, dismissedSet],
  );

  const showLoomsInResults =
    searchFilter === 'all' || searchFilter === 'looms';
  const showCreatorsInResults =
    searchFilter === 'all' || searchFilter === 'creators';

  const visibleExactLooms = showLoomsInResults
    ? searchResults.exactLooms
    : [];
  const visibleExactCreators = showCreatorsInResults
    ? searchResults.exactCreators
    : [];
  const hasAnyExact =
    visibleExactLooms.length > 0 || visibleExactCreators.length > 0;

  const refreshRotation = refreshAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const handleSelectRecent = (term: string) => {
    triggerLightHaptic();
    setQuery(term);
    onAddRecentSearch(term);
    Keyboard.dismiss();
    setIsSearchFocused(false);
  };

  const handleSubmitSearch = () => {
    if (trimmedQuery) {
      onAddRecentSearch(trimmedQuery);
    }
    Keyboard.dismiss();
    setIsSearchFocused(false);
  };

  const handleOpenLoomFromSearch = (ch: CtaChannel) => {
    if (trimmedQuery) {
      onAddRecentSearch(trimmedQuery);
    }
    onSelectCta(ch);
  };

  const handleOpenCreatorFromSearch = (handle: string) => {
    if (trimmedQuery) {
      onAddRecentSearch(trimmedQuery);
    }
    onOpenCreatorProfile(handle);
  };

  const handleRefreshWorthExploring = () => {
    triggerLightHaptic();
    refreshAnim.setValue(0);
    Animated.timing(refreshAnim, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    setWorthSeed((prev) => prev + 1);
  };

  const renderWorthExploringRow = (
    item: ReturnType<typeof buildForYouEntries>[number],
  ) => {
    if (item.kind === 'loom') {
      const ch = item.channel;
      const seedDrop = ch.drops[0];
      const thumbUri = seedDrop?.mediaUrl || seedDrop?.imageUrl;
      const isTuned = tunedInLoomIds.includes(ch.id);

      return (
        <View key={item.key} style={styles.streamRow}>
          <Pressable
            onPress={() => onSelectCta(ch)}
            style={styles.streamRowMain}
            accessibilityRole="button"
            accessibilityLabel={`Open Loom ${ch.title}`}
          >
            <View style={styles.loomSquareThumb}>
              {thumbUri ? (
                <Image
                  source={{ uri: thumbUri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.loomTextThumb}>
                  <Text style={styles.loomTextThumbChar}>Aa</Text>
                </View>
              )}
            </View>
            <View style={styles.streamRowMeta}>
              <Text style={styles.streamLoomTitle} numberOfLines={1}>
                {ch.title}
              </Text>
              <Text style={styles.streamSubText} numberOfLines={1}>
                Loom · {formatCompactCount(ch.baseDropsCount)} drops ·{' '}
                {formatCompactCount(ch.tunedInCount)} tuned in
              </Text>
            </View>
          </Pressable>

          <TuneInLoomButton
            isTunedIn={isTuned}
            compact
            onPress={() => onToggleTuneIn(ch)}
            accessibilityLabel={
              isTuned ? `Tuned in to ${ch.title}` : `Tune in to ${ch.title}`
            }
          />
        </View>
      );
    }

    const creator = item.creator;
    const isFollowing = followedCreators.includes(creator.handle);
    return (
      <View key={item.key} style={styles.streamRow}>
        <Pressable
          onPress={() => onOpenCreatorProfile(creator.handle)}
          style={styles.streamRowMain}
          accessibilityRole="button"
          accessibilityLabel={`Open creator profile for ${creator.handle}`}
        >
          <View
            style={[
              styles.creatorCircleThumb,
              { backgroundColor: creator.avatarColor },
              creator.isArchitect && styles.creatorCircleArchitectRing,
            ]}
          >
            <Text style={styles.creatorThumbInitials}>{creator.initials}</Text>
            {creator.avatarUrl && (
              <Image
                source={{ uri: creator.avatarUrl }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            )}
          </View>
          <View style={styles.streamRowMeta}>
            <Text style={styles.streamCreatorTitle} numberOfLines={1}>
              {creator.displayName}
            </Text>
            <Text style={styles.streamSubText} numberOfLines={1}>
              {creator.handle} · {formatCompactCount(creator.followersCount)}{' '}
              followers
            </Text>
          </View>
        </Pressable>

        <FollowCreatorButton
          isFollowing={isFollowing}
          size="sm"
          onPress={() => onToggleFollow(creator.handle)}
          accessibilityLabel={
            isFollowing
              ? `Following ${creator.handle}`
              : `Follow ${creator.handle}`
          }
        />
      </View>
    );
  };

  return (
    <View style={styles.root}>
      {/* Sticky Minimal Search Bar + Quick Category / Dual Filter Strip */}
      <View
        style={[
          styles.stickySearchHeader,
          { paddingTop: Math.max(insets.top, 12) + 6 },
        ]}
      >
        <View
          style={[
            styles.searchPill,
            isSearchFocused && styles.searchPillFocused,
          ]}
        >
          <SearchIcon
            size={17}
            color={isSearchFocused ? COLORS.coral : COLORS.zincMuted}
          />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            onSubmitEditing={handleSubmitSearch}
            placeholder="Search Looms, ID, or @creators..."
            placeholderTextColor={COLORS.zincDim}
            style={[
              styles.searchInput,
              Platform.OS === 'web'
                ? ({ outlineStyle: 'none' } as unknown as object)
                : undefined,
            ]}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Search Looms, topics, or creators"
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setQuery('');
              }}
              style={({ pressed }) => [
                styles.clearBtn,
                pressed && styles.pressedSoft,
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search query"
            >
              <CloseIcon size={12.5} color={COLORS.white} />
            </Pressable>
          )}
        </View>

        {!isSearching ? (
          <HorizontalCatalogueRail
            contentContainerStyle={styles.categoryStrip}
            accessibilityLabel="Quick category filter strip"
          >
            {QUICK_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => {
                    triggerLightHaptic();
                    setSelectedCategory(cat);
                  }}
                  style={({ pressed }) => [
                    styles.catChip,
                    active && styles.catChipActive,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Filter by ${cat} Looms`}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      active && styles.catChipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </HorizontalCatalogueRail>
        ) : (
          <View style={styles.filterBar}>
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'looms', label: 'Looms' },
                { key: 'creators', label: 'Creators' },
              ] as const
            ).map((tab) => {
              const active = searchFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => {
                    triggerLightHaptic();
                    setSearchFilter(tab.key);
                  }}
                  style={({ pressed }) => [
                    styles.filterPill,
                    active && styles.filterPillActive,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Filter search by ${tab.label}`}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      active && styles.filterPillTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* Main Scrollable Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: navHeight + insets.bottom + 36 },
        ]}
        nestedScrollEnabled={true}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!isSearching ? (
          <>
            {/* Recent Searches Strip (Compact Removable Chips) */}
            {recentSearches.length > 0 && (
              <View style={styles.recentSection}>
                <View style={styles.recentHeader}>
                  <Text style={styles.recentHeaderLabel}>Recent</Text>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      onClearRecentSearches();
                    }}
                    hitSlop={8}
                    style={({ pressed }) => [pressed && styles.pressedSoft]}
                    accessibilityRole="button"
                    accessibilityLabel="Clear recent searches"
                  >
                    <Text style={styles.clearLinkText}>Clear</Text>
                  </Pressable>
                </View>

                <HorizontalCatalogueRail
                  contentContainerStyle={styles.recentChipsScroll}
                  accessibilityLabel="Recent search terms"
                >
                  {recentSearches.map((term) => (
                    <View key={term} style={styles.recentChip}>
                      <Pressable
                        onPress={() => handleSelectRecent(term)}
                        style={({ pressed }) => [
                          styles.recentChipTap,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Search recent query ${term}`}
                      >
                        <ClockIcon size={12.5} color={COLORS.zincMuted} />
                        <Text style={styles.recentChipText}>{term}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          triggerLightHaptic();
                          onRemoveRecentSearch(term);
                        }}
                        hitSlop={6}
                        style={({ pressed }) => [
                          styles.recentChipClose,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${term} from recent searches`}
                      >
                        <CloseIcon size={10.5} color={COLORS.zincMuted} />
                      </Pressable>
                    </View>
                  ))}
                </HorizontalCatalogueRail>
              </View>
            )}

            {/* Horizontal Rail 1 (HERO POSITION): Looms to Tune Into */}
            {loomsToTuneInto.length > 0 && (
              <View style={styles.sectionBlock}>
                <View
                  style={[styles.sectionHeaderRow, styles.horizontalHeaderPad]}
                >
                  <Text style={styles.sectionTitle}>Looms to Tune Into</Text>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      onOpenSeeAll({
                        kind: 'looms',
                        title: 'Looms to Tune Into',
                        looms: loomsToTuneInto,
                      });
                    }}
                    hitSlop={8}
                    style={({ pressed }) => [pressed && styles.pressedSoft]}
                    accessibilityRole="button"
                    accessibilityLabel="See all Looms to Tune Into"
                  >
                    <Text style={styles.seeAllText}>See all</Text>
                  </Pressable>
                </View>

                <HorizontalCatalogueRail
                  testID="discover-rail-looms"
                  accessibilityLabel="Looms to Tune Into carousel"
                >
                  {loomsToTuneInto.map((item) => (
                    <LoomCatalogueCard
                      key={item.id}
                      channel={item}
                      isTunedIn={tunedInLoomIds.includes(item.id)}
                      cardWidth={212}
                      cardHeight={244}
                      isRail
                      onPressCard={onSelectCta}
                      onToggleTuneIn={onToggleTuneIn}
                      onRemove={(channelId) =>
                        onDismissDiscoverItem(`loom:${channelId}`)
                      }
                    />
                  ))}
                </HorizontalCatalogueRail>
              </View>
            )}

            {/* Horizontal Rail 2 (SECONDARY RHYTHM): Architects & Creators */}
            {architectsAndCreators.length > 0 && (
              <View style={styles.sectionBlock}>
                <View
                  style={[styles.sectionHeaderRow, styles.horizontalHeaderPad]}
                >
                  <Text style={styles.sectionTitle}>Architects & Creators</Text>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      onOpenSeeAll({
                        kind: 'creators',
                        title: 'Architects & Creators',
                        creators: architectsAndCreators,
                      });
                    }}
                    hitSlop={8}
                    style={({ pressed }) => [pressed && styles.pressedSoft]}
                    accessibilityRole="button"
                    accessibilityLabel="See all Architects & Creators"
                  >
                    <Text style={styles.seeAllText}>See all</Text>
                  </Pressable>
                </View>

                <HorizontalCatalogueRail
                  testID="discover-rail-creators"
                  accessibilityLabel="Architects and Creators carousel"
                >
                  {architectsAndCreators.map((item) => (
                    <CreatorCatalogueCard
                      key={item.handle}
                      creator={item}
                      isFollowing={followedCreators.includes(item.handle)}
                      cardWidth={148}
                      isRail
                      onPressCard={onOpenCreatorProfile}
                      onToggleFollow={onToggleFollow}
                      onRemove={(handle) =>
                        onDismissDiscoverItem(`creator:${handle}`)
                      }
                    />
                  ))}
                </HorizontalCatalogueRail>
              </View>
            )}

            {/* Bottom Curated Stream: Worth Exploring */}
            <View style={styles.worthSection}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Worth Exploring</Text>
                <Pressable
                  onPress={handleRefreshWorthExploring}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.refreshBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh Worth Exploring suggestions"
                >
                  <Animated.View
                    style={{ transform: [{ rotate: refreshRotation }] }}
                  >
                    <RefreshIcon size={13.5} color={COLORS.coralGlow} />
                  </Animated.View>
                  <Text style={styles.refreshBtnText}>Refresh</Text>
                </Pressable>
              </View>

              {worthExploringEntries.length > 0 ? (
                <View style={styles.streamList}>
                  {worthExploringEntries.map((entry) =>
                    renderWorthExploringRow(entry),
                  )}
                </View>
              ) : (
                <View style={styles.subtleEmptyCard}>
                  <Text style={styles.subtleEmptyText}>
                    Tap Refresh or try another category above.
                  </Text>
                </View>
              )}
            </View>
          </>
        ) : (
          <>
            {/* Active Search Results: Exact Matches OR Actionable Zero-Dead-End Card */}
            {hasAnyExact ? (
              <View style={styles.exactSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Exact Matches</Text>
                  <Text style={styles.matchCountText}>
                    {visibleExactLooms.length + visibleExactCreators.length} found
                  </Text>
                </View>

                <View style={styles.exactList}>
                  {visibleExactLooms.map((ch) => {
                    const seedDrop = ch.drops[0];
                    const thumbUri = seedDrop?.mediaUrl || seedDrop?.imageUrl;
                    const isTuned = tunedInLoomIds.includes(ch.id);
                    const isNumericLookup =
                      /^\d{2,}$/.test(trimmedQuery) &&
                      Boolean(ch.numericId) &&
                      ch.numericId.includes(trimmedQuery);
                    return (
                      <View
                        key={`ex-l-${ch.id}`}
                        testID={`discover-exact-loom-${ch.id}`}
                        style={styles.exactRow}
                      >
                        <Pressable
                          onPress={() => handleOpenLoomFromSearch(ch)}
                          style={styles.exactRowMain}
                          accessibilityRole="button"
                          accessibilityLabel={`Open matched Loom ${ch.title}`}
                        >
                          <View style={styles.exactLoomThumb}>
                            {thumbUri ? (
                              <Image
                                source={{ uri: thumbUri }}
                                style={StyleSheet.absoluteFill}
                                resizeMode="cover"
                              />
                            ) : (
                              <View style={styles.loomTextThumb}>
                                <Text style={styles.loomTextThumbChar}>Aa</Text>
                              </View>
                            )}
                          </View>
                          <View style={styles.streamRowMeta}>
                            <HighlightedText
                              text={ch.title}
                              query={trimmedQuery}
                              style={styles.exactLoomTitle}
                              highlightStyle={styles.exactHighlightText}
                            />
                            <View style={styles.exactMetaSubRow}>
                              <Text style={styles.exactStatsSub} numberOfLines={1}>
                                by {ch.architectHandle} ·{' '}
                                {formatCompactCount(ch.baseDropsCount)} drops
                              </Text>
                              {isNumericLookup && (
                                <View
                                  testID={`discover-search-id-${ch.id}`}
                                  style={styles.exactNumericIdPill}
                                >
                                  <HighlightedText
                                    text={ch.numericId}
                                    query={trimmedQuery}
                                    style={styles.exactNumericIdText}
                                    highlightStyle={styles.exactNumericIdHighlight}
                                  />
                                </View>
                              )}
                            </View>
                          </View>
                        </Pressable>

                        <TuneInLoomButton
                          isTunedIn={isTuned}
                          compact
                          onPress={() => onToggleTuneIn(ch)}
                        />
                      </View>
                    );
                  })}

                  {visibleExactCreators.map((creator: DiscoverCreatorItem) => {
                    const isFollowing = followedCreators.includes(creator.handle);
                    return (
                      <View
                        key={`ex-c-${creator.handle}`}
                        style={styles.exactRow}
                      >
                        <Pressable
                          onPress={() =>
                            handleOpenCreatorFromSearch(creator.handle)
                          }
                          style={styles.exactRowMain}
                          accessibilityRole="button"
                          accessibilityLabel={`Open matched creator ${creator.handle}`}
                        >
                          <View
                            style={[
                              styles.exactAvatar,
                              { backgroundColor: creator.avatarColor },
                              creator.isArchitect &&
                                styles.creatorCircleArchitectRing,
                            ]}
                          >
                            <Text style={styles.exactAvatarInitials}>
                              {creator.initials}
                            </Text>
                            {creator.avatarUrl && (
                              <Image
                                source={{ uri: creator.avatarUrl }}
                                style={StyleSheet.absoluteFill}
                                resizeMode="cover"
                              />
                            )}
                          </View>
                          <View style={styles.streamRowMeta}>
                            <HighlightedText
                              text={creator.displayName}
                              query={trimmedQuery}
                              style={styles.exactPrimaryText}
                              highlightStyle={styles.exactHighlightText}
                            />
                            <Text style={styles.exactStatsSub} numberOfLines={1}>
                              {creator.handle} ·{' '}
                              {formatCompactCount(creator.followersCount)}{' '}
                              followers
                            </Text>
                          </View>
                        </Pressable>

                        <FollowCreatorButton
                          isFollowing={isFollowing}
                          size="sm"
                          onPress={() => onToggleFollow(creator.handle)}
                        />
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : (
              <View style={styles.zeroExactBanner}>
                <Text style={styles.zeroExactText}>
                  No exact{' '}
                  {searchFilter === 'looms'
                    ? 'Loom'
                    : searchFilter === 'creators'
                      ? '@creator'
                      : 'Loom or @creator'}{' '}
                  found for “{searchResults.query}”
                </Text>
                <SmoothPressable
                  onPress={() => {
                    triggerLightHaptic();
                    onAddRecentSearch(searchResults.query);
                    onLaunchFromSearch(searchResults.query.toUpperCase());
                  }}
                  style={styles.launchShortcutBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`Launch ${searchResults.query} as a Loom`}
                >
                  <PlusIcon size={14} color={COLORS.white} />
                  <Text style={styles.launchShortcutText} numberOfLines={1}>
                    Launch “{searchResults.query.toUpperCase()}” as a Loom
                  </Text>
                </SmoothPressable>
              </View>
            )}

            {/* Similar Looms Horizontal Poster Rail */}
            {showLoomsInResults && searchResults.similarLooms.length > 0 && (
              <View style={styles.sectionBlock}>
                <View
                  style={[styles.sectionHeaderRow, styles.horizontalHeaderPad]}
                >
                  <Text style={styles.sectionTitle}>Similar Looms</Text>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      onOpenSeeAll({
                        kind: 'looms',
                        title: 'Similar Looms',
                        looms: searchResults.similarLooms,
                      });
                    }}
                    hitSlop={8}
                    style={({ pressed }) => [pressed && styles.pressedSoft]}
                    accessibilityRole="button"
                    accessibilityLabel="See all Similar Looms"
                  >
                    <Text style={styles.seeAllText}>See all</Text>
                  </Pressable>
                </View>

                <HorizontalCatalogueRail
                  testID="discover-rail-similar-looms"
                  accessibilityLabel="Similar Looms carousel"
                >
                  {searchResults.similarLooms.map((item) => (
                    <LoomCatalogueCard
                      key={`sim-l-${item.id}`}
                      channel={item}
                      isTunedIn={tunedInLoomIds.includes(item.id)}
                      cardWidth={212}
                      cardHeight={244}
                      isRail
                      onPressCard={handleOpenLoomFromSearch}
                      onToggleTuneIn={onToggleTuneIn}
                      onRemove={(channelId) =>
                        onDismissDiscoverItem(`loom:${channelId}`)
                      }
                    />
                  ))}
                </HorizontalCatalogueRail>
              </View>
            )}

            {/* Similar Creators Horizontal Slim Circular Rail */}
            {showCreatorsInResults &&
              searchResults.similarCreators.length > 0 && (
                <View style={styles.sectionBlock}>
                  <View
                    style={[styles.sectionHeaderRow, styles.horizontalHeaderPad]}
                  >
                    <Text style={styles.sectionTitle}>Similar Creators</Text>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        onOpenSeeAll({
                          kind: 'creators',
                          title: 'Similar Creators',
                          creators: searchResults.similarCreators,
                        });
                      }}
                      hitSlop={8}
                      style={({ pressed }) => [pressed && styles.pressedSoft]}
                      accessibilityRole="button"
                      accessibilityLabel="See all Similar Creators"
                    >
                      <Text style={styles.seeAllText}>See all</Text>
                    </Pressable>
                  </View>

                  <HorizontalCatalogueRail
                    testID="discover-rail-similar-creators"
                    accessibilityLabel="Similar Creators carousel"
                  >
                    {searchResults.similarCreators.map((item) => (
                      <CreatorCatalogueCard
                        key={`sim-c-${item.handle}`}
                        creator={item}
                        isFollowing={followedCreators.includes(item.handle)}
                        cardWidth={148}
                        isRail
                        onPressCard={handleOpenCreatorFromSearch}
                        onToggleFollow={onToggleFollow}
                        onRemove={(handle) =>
                          onDismissDiscoverItem(`creator:${handle}`)
                        }
                      />
                    ))}
                  </HorizontalCatalogueRail>
                </View>
              )}
          </>
        )}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  stickySearchHeader: {
    paddingBottom: 10,
    backgroundColor: 'rgba(9, 9, 11, 0.96)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    zIndex: 10,
  },
  searchPill: {
    marginHorizontal: 16,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(18, 18, 22, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.11)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  searchPillFocused: {
    borderColor: 'rgba(255, 79, 43, 0.55)',
    backgroundColor: 'rgba(22, 22, 27, 0.94)',
  },
  searchInput: {
    flex: 1,
    color: COLORS.white,
    fontFamily: FONTS.medium,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryStrip: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  catChip: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
    flexShrink: 0,
  },
  catChipActive: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.white,
  },
  catChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  catChipTextActive: {
    color: COLORS.obsidian,
    fontFamily: FONTS.bold,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginTop: 10,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  filterPillActive: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.white,
  },
  filterPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    color: COLORS.zincMuted,
  },
  filterPillTextActive: {
    color: COLORS.obsidian,
    fontFamily: FONTS.bold,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 14,
  },
  recentSection: {
    marginBottom: 18,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  recentHeaderLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    color: COLORS.zincMuted,
    letterSpacing: 0.2,
  },
  clearLinkText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.zincDim,
  },
  recentChipsScroll: {
    paddingHorizontal: 16,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    paddingLeft: 10,
    paddingRight: 6,
    gap: 4,
    marginRight: 8,
    flexShrink: 0,
  },
  recentChipTap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  recentChipText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.zincLight,
  },
  recentChipClose: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  horizontalHeaderPad: {
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 17,
    color: COLORS.white,
    letterSpacing: -0.25,
  },
  seeAllText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.coralGlow,
  },
  sectionBlock: {
    marginBottom: 24,
  },
  worthSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  refreshBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.coralGlow,
  },
  streamList: {
    gap: 9,
  },
  streamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 10,
    borderRadius: 15,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  streamRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minWidth: 0,
  },
  loomSquareThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  loomTextThumb: {
    flex: 1,
    backgroundColor: '#141418',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loomTextThumbChar: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.zincLight,
  },
  creatorCircleThumb: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  creatorCircleArchitectRing: {
    borderWidth: 1.5,
    borderColor: COLORS.coral,
  },
  creatorThumbInitials: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.white,
  },
  streamRowMeta: {
    flex: 1,
    minWidth: 0,
  },
  streamLoomTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.white,
    letterSpacing: 0.25,
  },
  streamCreatorTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  streamSubText: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  exactSection: {
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  matchCountText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  exactList: {
    gap: 8,
  },
  exactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 15,
    backgroundColor: 'rgba(18, 18, 22, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  exactRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minWidth: 0,
  },
  exactAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  exactAvatarInitials: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  exactLoomThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  exactPrimaryText: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.white,
  },
  exactLoomTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.white,
    letterSpacing: 0.3,
  },
  exactHighlightText: {
    color: COLORS.coralGlow,
  },
  exactStatsSub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  exactMetaSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 1,
  },
  exactNumericIdPill: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  exactNumericIdText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.zincMuted,
    fontVariant: ['tabular-nums'],
  },
  exactNumericIdHighlight: {
    fontFamily: FONTS.bold,
    color: COLORS.coralGlow,
  },
  zeroExactBanner: {
    marginHorizontal: 16,
    marginBottom: 22,
    padding: 15,
    borderRadius: 18,
    backgroundColor: 'rgba(18, 18, 22, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    alignItems: 'flex-start',
    gap: 11,
  },
  zeroExactText: {
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    color: COLORS.zincMuted,
    lineHeight: 19,
  },
  launchShortcutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9.5,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
    maxWidth: '100%',
  },
  launchShortcutText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.white,
    flexShrink: 1,
  },
  subtleEmptyCard: {
    padding: 18,
    borderRadius: 15,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
  },
  subtleEmptyText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  pressedSoft: {
    opacity: 0.72,
  },
});
