import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useViewportDimensions } from '../utils/webLayout';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  CtaChannel,
  DropItem,
  LoomUser,
  UserStreakState,
} from '../types/loom';
import { COLORS, FONTS } from '../theme/tokens';
import { LoomMark } from '../components/brand/LoomMark';
import { DropThumbnailContent } from '../components/common/DropThumbnailContent';
import { GlassSurface } from '../components/common/GlassSurface';
import { TuneInLoomButton } from '../components/common/RelationshipControls';
import {
  EyeIcon,
  MoreHorizontalIcon,
  SettingsGearIcon,
  ShareIcon,
  SparkIcon,
} from '../components/icons/LoomIcons';
import { formatCompactCount } from '../utils/format';
import { formatProfileAccessLabel } from '../utils/dropAccess';
import { isStreakAtRisk } from '../utils/urgency';
import {
  CoolingNudgeCard,
  FlashCountdownPill,
  LivePulsePill,
  StreakFlame,
  StreakWarningBar,
} from '../components/common/UrgencySurfaces';
import {
  computeCreatorInsights,
  computeLoomViews,
} from '../utils/profileMetrics';
import { triggerLightHaptic } from '../utils/haptics';

type ProfileSegment = 'looms' | 'drops' | 'tuned_in';

interface UserDropEntry {
  channel: CtaChannel;
  drop: DropItem;
  dropIndex: number;
  views: number;
  sparks: number;
  isSparked: boolean;
}

interface ProfileScreenProps {
  insets: EdgeInsets;
  navHeight: number;
  user: LoomUser | null;
  channelsData: CtaChannel[];
  sparkedMap: Record<string, boolean>;
  followedCreators: string[];
  tunedInLoomIds: string[];
  isEmptyPreview: boolean;
  showStreakOnProfile?: boolean;
  currentUserStreak?: UserStreakState | null;
  closedLoomIds?: string[];
  onCountdownExpire?: () => void;
  onStreakExpire?: () => void;
  onStreakDrop?: () => void;
  onCoolingDrop?: (channel: CtaChannel) => void;
  onCoolingShare?: (channel: CtaChannel) => void;
  onRequestSignIn: () => void;
  onShareProfile: () => void;
  onOpenSettings: () => void;
  onOpenFollowingSheet: () => void;
  onOpenInsights: () => void;
  onToggleTuneIn: (channel: CtaChannel) => void;
  onOpenCreatorProfile: (handle: string) => void;
  onShareLoom: (channel: CtaChannel) => void;
  onSelectLoom: (channel: CtaChannel) => void;
  onOpenLoomMenu: (channel: CtaChannel) => void;
  onSelectDrop: (channel: CtaChannel, drop: DropItem) => void;
  onLaunchFirstLoom: () => void;
  onExploreTrending: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = React.memo(({
  insets,
  navHeight,
  user,
  channelsData,
  sparkedMap,
  followedCreators,
  tunedInLoomIds,
  isEmptyPreview,
  showStreakOnProfile = true,
  currentUserStreak = null,
  closedLoomIds,
  onCountdownExpire,
  onStreakExpire,
  onStreakDrop,
  onCoolingDrop,
  onCoolingShare,
  onRequestSignIn,
  onShareProfile,
  onOpenSettings,
  onOpenFollowingSheet,
  onOpenInsights,
  onToggleTuneIn,
  onOpenCreatorProfile,
  onShareLoom,
  onSelectLoom,
  onOpenLoomMenu,
  onSelectDrop,
  onLaunchFirstLoom,
  onExploreTrending,
}) => {
  const { width } = useViewportDimensions();
  const [activeSegment, setActiveSegment] = useState<ProfileSegment>('looms');

  const segmentWidth = Math.floor((width - 32 - 6) / 3);
  const tabIndex =
    activeSegment === 'looms' ? 0 : activeSegment === 'drops' ? 1 : 2;
  const indicatorX = useSharedValue(tabIndex * segmentWidth);
  const liveDotScale = useSharedValue(1);

  useEffect(() => {
    indicatorX.value = withSpring(tabIndex * segmentWidth, {
      damping: 20,
      stiffness: 240,
      mass: 0.8,
    });
  }, [indicatorX, segmentWidth, tabIndex]);

  useEffect(() => {
    liveDotScale.value = withRepeat(
      withSequence(
        withTiming(1.35, { duration: 900, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [liveDotScale]);

  const slidingIndicatorStyle = useAnimatedStyle(() => ({
    width: segmentWidth,
    transform: [{ translateX: indicatorX.value }],
  }));

  const liveDotAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: liveDotScale.value }],
  }));

  const myLooms = useMemo(() => {
    if (!user || isEmptyPreview) return [];
    return channelsData.filter((ch) => ch.architectHandle === user.handle);
  }, [channelsData, isEmptyPreview, user]);

  const myDrops = useMemo<UserDropEntry[]>(() => {
    if (!user || isEmptyPreview) return [];
    const entries: UserDropEntry[] = [];
    for (const channel of channelsData) {
      channel.drops.forEach((drop, dropIndex) => {
        if (drop.author.handle === user.handle) {
          const isSparked = Boolean(sparkedMap[drop.id]);
          const dropViews = (drop.views ?? 1) + (isSparked ? 1 : 0);
          entries.push({
            channel,
            drop,
            dropIndex,
            isSparked,
            sparks: drop.sparks + (isSparked ? 1 : 0),
            views: dropViews,
          });
        }
      });
    }
    return entries;
  }, [channelsData, isEmptyPreview, sparkedMap, user]);

  const tunedInChannels = useMemo(() => {
    if (!user || isEmptyPreview) return [];
    const tunedSet = new Set(tunedInLoomIds);
    return channelsData.filter((ch) => tunedSet.has(ch.id));
  }, [channelsData, isEmptyPreview, tunedInLoomIds, user]);

  const insights = useMemo(
    () =>
      user && !isEmptyPreview
        ? computeCreatorInsights(user.handle, channelsData, sparkedMap)
        : null,
    [channelsData, isEmptyPreview, sparkedMap, user],
  );

  const followersCount =
    !user || isEmptyPreview ? 0 : (user.baseFollowersCount ?? 1200);
  const followedCount = !user || isEmptyPreview ? 0 : followedCreators.length;
  const reachCount = insights ? insights.totalReach : 0;
  const showStreakWarning =
    showStreakOnProfile && !isEmptyPreview && isStreakAtRisk(currentUserStreak);
  const hasNoStreak =
    showStreakOnProfile &&
    !isEmptyPreview &&
    (currentUserStreak?.streakDays ?? 0) === 0;

  const tileWidth = Math.floor((width - 32 - 10) / 2);
  const isCompactWidth = width < 380;

  // A. Guest Mode View
  if (!user) {
    return (
      <View
        style={[
          styles.guestRoot,
          {
            paddingTop: Math.max(insets.top, 10) + 8,
            paddingBottom: navHeight + 24,
          },
        ]}
      >
        <View style={styles.guestTopBar}>
          <View style={styles.topHandleLockup}>
            <LoomMark size={22} idPrefix="profile-guest-top" />
            <Text style={styles.topHandleText}>Loom Profile</Text>
          </View>

          <Pressable
            testID="profile-settings-btn"
            onPress={() => {
              triggerLightHaptic();
              onOpenSettings();
            }}
            style={({ pressed }) => [
              styles.iconActionBtn,
              pressed && { opacity: 0.72 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Profile settings"
          >
            <GlassSurface borderRadius={22} style={styles.iconActionGlass}>
              <SettingsGearIcon size={19} color={COLORS.white} />
            </GlassSurface>
          </Pressable>
        </View>

        <View style={styles.guestCenterWrap}>
          <GlassSurface borderRadius={28} style={styles.guestCard}>
            <View style={styles.guestMarkHalo}>
              <LoomMark size={44} idPrefix="profile-guest-hero" />
            </View>

            <Text style={styles.guestHeadline}>
              Claim Your Architect Identity
            </Text>
            <Text style={styles.guestSubtext}>
              Track live views on your Drops and own every Loom you launch.
            </Text>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onRequestSignIn();
              }}
              style={({ pressed }) => [
                styles.signInBtn,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel="1-Tap Sign In"
            >
              <Text style={styles.signInBtnLabel}>1-Tap Sign In</Text>
            </Pressable>
          </GlassSurface>
        </View>
      </View>
    );
  }

  // B. Signed-In Rich Architect Profile
  return (
    <View style={styles.root}>
      {/* Fixed Top Utility Bar (respecting safe top inset) */}
      <View
        style={[
          styles.topUtilityBar,
          { paddingTop: Math.max(insets.top, 10) + 6 },
        ]}
      >
        <View style={styles.topHandleLockup}>
          <LoomMark size={22} idPrefix="profile-signed-mark" />
          <Text style={styles.topHandleText}>{user.handle}</Text>
        </View>

        <View style={styles.topActions}>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              onShareProfile();
            }}
            style={styles.iconActionBtn}
            accessibilityRole="button"
            accessibilityLabel="Share profile link"
          >
            <GlassSurface borderRadius={22} style={styles.iconActionGlass}>
              <ShareIcon size={18} color={COLORS.white} />
            </GlassSurface>
          </Pressable>

          <Pressable
            testID="profile-settings-btn"
            onPress={() => {
              triggerLightHaptic();
              onOpenSettings();
            }}
            style={({ pressed }) => [
              styles.iconActionBtn,
              pressed && { opacity: 0.72 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Profile settings"
          >
            <GlassSurface borderRadius={22} style={styles.iconActionGlass}>
              <SettingsGearIcon size={19} color={COLORS.white} />
            </GlassSurface>
          </Pressable>
        </View>
      </View>

      {/* B. At-risk Hard Streak — ultra-slim obsidian strip, no left accent */}
      {showStreakWarning && currentUserStreak && (
        <View style={styles.streakWarningWrap}>
          <StreakWarningBar
            streakDays={currentUserStreak.streakDays}
            expiresAt={currentUserStreak.streakExpiresAt}
            onExpire={onStreakExpire}
            onDrop={() => onStreakDrop?.()}
          />
        </View>
      )}

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={{ paddingBottom: navHeight + 36 }}
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
      >
        {/* Child 0: Minimal Editorial Header + Single Inline Metrics Row */}
        <View style={styles.heroBlock}>
          <View style={styles.identityRow}>
            <View style={styles.avatarRing}>
              <View
                style={[
                  styles.avatarInner,
                  { backgroundColor: user.avatarColor },
                ]}
              >
                <Text style={styles.avatarInitials}>{user.initials}</Text>
              </View>
            </View>

            <View style={styles.identityMeta}>
              <View style={styles.nameBadgeRow}>
                <Text
                  testID="profile-display-name"
                  style={styles.displayNameText}
                  numberOfLines={1}
                >
                  {user.displayName ?? 'Arif Hasan'}
                </Text>
                {myLooms.length > 0 && (
                  <View style={styles.architectPill}>
                    <Text style={styles.architectText}>Architect</Text>
                  </View>
                )}
              </View>

              <View style={styles.handleStreakRow}>
                <Text
                  testID="profile-handle-location"
                  style={styles.metaLocationText}
                  numberOfLines={1}
                >
                  {user.handle} · {user.city}
                </Text>
                {showStreakOnProfile && (
                  <StreakFlame days={currentUserStreak?.streakDays ?? 0} />
                )}
              </View>

              <Text
                testID="profile-tagline"
                style={[
                  styles.taglineText,
                  isCompactWidth && styles.taglineTextCompact,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {user.tagline ??
                  'Starting prompts & collecting midnight stories.'}
              </Text>

              {hasNoStreak && (
                <Text style={styles.streakResetText} numberOfLines={1}>
                  Streak reset to 0 · Drop today to start a new run
                </Text>
              )}
            </View>
          </View>

          {/* Clean Single-Line Inline Metrics Row */}
          <View style={styles.inlineMetricsRow}>
            <View style={styles.inlineMetricStatic}>
              <Text style={styles.inlineMetricNum}>
                {formatCompactCount(followersCount)}
              </Text>
              <Text style={styles.inlineMetricLabel}> followers</Text>
            </View>

            <Text style={styles.inlineMiddot}>·</Text>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onOpenFollowingSheet();
              }}
              style={({ pressed }) => [
                styles.inlineMetricBtn,
                pressed && styles.pressedSoft,
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={`Following ${followedCount} creators`}
            >
              <Text style={styles.inlineMetricNum}>
                {formatCompactCount(followedCount)}
              </Text>
              <Text style={styles.inlineMetricLabel}> following</Text>
            </Pressable>

            <Text style={styles.inlineMiddot}>·</Text>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onOpenInsights();
              }}
              style={({ pressed }) => [
                styles.inlineMetricBtn,
                pressed && styles.pressedSoft,
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`View Creator Insights, ${formatCompactCount(reachCount)} reach`}
            >
              <Text style={styles.inlineMetricNum}>
                {formatCompactCount(reachCount)}
              </Text>
              <Text style={styles.inlineMetricLabel}> reach ›</Text>
            </Pressable>
          </View>
        </View>

        {/* Child 1: Sticky Clean 3-Tab Segmented Switcher */}
        <View style={styles.stickySwitcherWrap}>
          <GlassSurface borderRadius={999} style={styles.switcherTrack}>
            <Animated.View
              style={[styles.switcherIndicator, slidingIndicatorStyle]}
              pointerEvents="none"
            />
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setActiveSegment('looms');
              }}
              style={styles.switcherTab}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeSegment === 'looms' }}
            >
              <Text
                style={[
                  styles.switcherLabel,
                  isCompactWidth && styles.switcherLabelCompact,
                  activeSegment === 'looms' && styles.switcherLabelActive,
                ]}
                numberOfLines={1}
              >
                My Looms
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setActiveSegment('drops');
              }}
              style={styles.switcherTab}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeSegment === 'drops' }}
            >
              <Text
                style={[
                  styles.switcherLabel,
                  isCompactWidth && styles.switcherLabelCompact,
                  activeSegment === 'drops' && styles.switcherLabelActive,
                ]}
                numberOfLines={1}
              >
                My Drops
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setActiveSegment('tuned_in');
              }}
              style={styles.switcherTab}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeSegment === 'tuned_in' }}
            >
              <Text
                style={[
                  styles.switcherLabel,
                  isCompactWidth && styles.switcherLabelCompact,
                  activeSegment === 'tuned_in' && styles.switcherLabelActive,
                ]}
                numberOfLines={1}
              >
                Tuned In
              </Text>
            </Pressable>
          </GlassSurface>
        </View>

        {/* Child 2: Active Tab Content */}
        <View style={styles.tabContentWrap}>
          {activeSegment === 'looms' ? (
            <Animated.View
              key="segment-looms"
              entering={FadeIn.duration(180)}
              style={styles.segmentBody}
            >
              {myLooms.length === 0 ? (
                <GlassSurface borderRadius={22} style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>
                    You haven’t architected a Loom yet
                  </Text>
                  <Text style={styles.emptySub}>
                    Launch a prompt and seed Drop #1 to start your collection.
                  </Text>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      onLaunchFirstLoom();
                    }}
                    style={({ pressed }) => [
                      styles.emptyPrimaryBtn,
                      pressed && styles.pressedSoft,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="+ Launch First Loom"
                  >
                    <Text style={styles.emptyPrimaryLabel}>
                      + Launch First Loom
                    </Text>
                  </Pressable>
                </GlassSurface>
              ) : (
                <View style={styles.loomsList}>
                  {myLooms.map((channel) => {
                    const seedDrop = channel.drops[0];
                    const loomViews = computeLoomViews(channel, sparkedMap);
                    const accessLabel = formatProfileAccessLabel(channel);
                    const compactDrops =
                      channel.baseDropsCount >= 1000
                        ? formatCompactCount(channel.baseDropsCount)
                        : String(channel.baseDropsCount);
                    const dropsNoun =
                      channel.baseDropsCount === 1 ? 'Drop' : 'Drops';

                    return (
                      <React.Fragment key={channel.id}>
                      <View style={styles.loomBannerCard}>
                        <DropThumbnailContent
                          drop={seedDrop}
                          variant="banner"
                          fallbackTitle={channel.title}
                        />

                        {/* Sibling surface tap target avoids nested <button> DOM warnings */}
                        <Pressable
                          onPress={() => {
                            triggerLightHaptic();
                            onSelectLoom(channel);
                          }}
                          style={({ pressed }) => [
                            styles.bannerSurfaceTap,
                            pressed && styles.pressedBanner,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Open ${channel.title} Grid`}
                        />

                        {/* Top Row: Format Rule + Live Dot + More Options */}
                        <View
                          style={styles.bannerTopRow}
                          pointerEvents="box-none"
                        >
                          <View
                            style={styles.bannerTopLeft}
                            pointerEvents="none"
                          >
                            <View style={styles.formatPill}>
                              <Text style={styles.formatPillText}>
                                Open Format · 📷 🎬 ✍️
                              </Text>
                            </View>
                            <View style={styles.liveChip}>
                              <Animated.View
                                style={[styles.liveDot, liveDotAnimStyle]}
                              />
                              <Text style={styles.liveChipText}>Live</Text>
                            </View>
                            {(channel.isFlash || channel.maxDrops != null) && (
                              <FlashCountdownPill
                                channel={channel}
                                compact
                                onExpire={onCountdownExpire}
                              />
                            )}
                            <LivePulsePill
                              status={channel.pulseStatus}
                              compact
                            />
                          </View>

                          <Pressable
                            onPress={() => {
                              triggerLightHaptic();
                              onOpenLoomMenu(channel);
                            }}
                            style={styles.bannerMoreBtn}
                            hitSlop={6}
                            accessibilityRole="button"
                            accessibilityLabel={`Options for ${channel.title}`}
                          >
                            <GlassSurface
                              borderRadius={16}
                              pointerEvents="none"
                              style={styles.bannerMoreGlass}
                            >
                              <MoreHorizontalIcon
                                size={16}
                                color={COLORS.zincLight}
                              />
                            </GlassSurface>
                          </Pressable>
                        </View>

                        {/* Center: Uppercase CTA Title & Instruction */}
                        <View style={styles.bannerCenter} pointerEvents="none">
                          <Text style={styles.bannerTitle} numberOfLines={2}>
                            {channel.title}
                          </Text>
                          {channel.instruction && (
                            <Text
                              style={styles.bannerInstruction}
                              numberOfLines={1}
                            >
                              {channel.instruction}
                            </Text>
                          )}
                        </View>

                        {/* Bottom Footer Row: Stats + Share + Open Grid */}
                        <View
                          style={styles.bannerFooterRow}
                          pointerEvents="box-none"
                        >
                          <View style={styles.bannerStatsWrap} pointerEvents="none">
                            <Text
                              style={[
                                styles.bannerStatsText,
                                isCompactWidth && styles.bannerStatsTextCompact,
                              ]}
                              numberOfLines={2}
                            >
                              {compactDrops} {dropsNoun} ·{' '}
                              {formatCompactCount(loomViews)} Views
                              {accessLabel && (
                                <Text style={styles.bannerAccessMuted}>
                                  {' · '}
                                  {accessLabel}
                                </Text>
                              )}
                            </Text>
                          </View>

                          <View
                            style={styles.bannerFooterActions}
                            pointerEvents="box-none"
                          >
                            <Pressable
                              onPress={() => {
                                triggerLightHaptic();
                                onShareLoom(channel);
                              }}
                              style={({ pressed }) => [
                                styles.bannerShareBtn,
                                isCompactWidth && styles.bannerShareBtnCompact,
                                pressed && styles.pressedSoft,
                              ]}
                              hitSlop={4}
                              accessibilityRole="button"
                              accessibilityLabel={`Share ${channel.title}`}
                            >
                              <ShareIcon size={14} color={COLORS.white} />
                            </Pressable>

                            <Pressable
                              onPress={() => {
                                triggerLightHaptic();
                                onSelectLoom(channel);
                              }}
                              style={({ pressed }) => [
                                styles.openGridPill,
                                isCompactWidth && styles.openGridPillCompact,
                                pressed && styles.pressedSoft,
                              ]}
                              accessibilityRole="button"
                              accessibilityLabel={`Open ${channel.title} Grid`}
                            >
                              <Text
                                style={[
                                  styles.openGridText,
                                  isCompactWidth && styles.openGridTextCompact,
                                ]}
                              >
                                Open Grid →
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      </View>

                      {/* Architect-only Cooling-Off Nudge, directly beneath its Loom */}
                      {channel.pulseStatus === 'cooling' && (
                        <CoolingNudgeCard
                          onDropReply={() => onCoolingDrop?.(channel)}
                          onShare={() => onCoolingShare?.(channel)}
                        />
                      )}
                      </React.Fragment>
                    );
                  })}
                </View>
              )}
            </Animated.View>
          ) : activeSegment === 'drops' ? (
            <Animated.View
              key="segment-drops"
              entering={FadeIn.duration(180)}
              style={styles.segmentBody}
            >
              {myDrops.length === 0 ? (
                <GlassSurface borderRadius={22} style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>
                    No Drops yet — jump into a live Loom
                  </Text>
                  <Text style={styles.emptySub}>
                    Pick any active prompt and drop your frame or take.
                  </Text>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      onExploreTrending();
                    }}
                    style={({ pressed }) => [
                      styles.emptySecondaryBtn,
                      pressed && styles.pressedSoft,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Explore Trending"
                  >
                    <Text style={styles.emptySecondaryLabel}>
                      Explore Trending
                    </Text>
                  </Pressable>
                </GlassSurface>
              ) : (
                <View style={styles.dropsGrid}>
                  {myDrops.map((entry) => {
                    const { channel, drop, isSparked, sparks, views } = entry;

                    return (
                      <Pressable
                        key={drop.id}
                        onPress={() => {
                          triggerLightHaptic();
                          onSelectDrop(channel, drop);
                        }}
                        style={({ pressed }) => [
                          styles.dropTile,
                          { width: tileWidth },
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Open drop in ${channel.title}`}
                      >
                        <DropThumbnailContent
                          drop={drop}
                          variant="grid"
                          reelBadgePosition="top-right"
                          showReelCenterPlay
                          showTextNoteBadge
                          fallbackTitle={channel.title}
                        />

                        <View style={styles.dropTileBottom}>
                          <View style={styles.parentCtaPill}>
                            <Text
                              style={styles.parentCtaLabel}
                              numberOfLines={1}
                            >
                              in {channel.title}
                            </Text>
                          </View>

                          <View style={styles.dropStatsRow}>
                            <View style={styles.sparkStat}>
                              <SparkIcon
                                size={12}
                                color={isSparked ? COLORS.coral : COLORS.white}
                                filled={isSparked}
                              />
                              <Text
                                style={[
                                  styles.dropStatText,
                                  isSparked && styles.dropStatSparked,
                                ]}
                              >
                                {sparks}
                              </Text>
                            </View>

                            <View style={styles.viewStat}>
                              <EyeIcon size={12} color={COLORS.zincLight} />
                              <Text style={styles.dropStatMuted}>
                                {formatCompactCount(views)}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Animated.View>
          ) : (
            <Animated.View
              key="segment-tuned-in"
              entering={FadeIn.duration(180)}
              style={styles.segmentBody}
            >
              {tunedInChannels.length === 0 ? (
                <GlassSurface borderRadius={22} style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No Looms tuned in yet</Text>
                  <Text style={styles.emptySub}>
                    Tune into active CTA channels from Home or Discover to keep
                    their live Drops close.
                  </Text>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      onExploreTrending();
                    }}
                    style={({ pressed }) => [
                      styles.emptySecondaryBtn,
                      pressed && styles.pressedSoft,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Explore Trending"
                  >
                    <Text style={styles.emptySecondaryLabel}>
                      Explore Trending
                    </Text>
                  </Pressable>
                </GlassSurface>
              ) : (
                <View style={styles.tunedList}>
                  {tunedInChannels.map((channel) => {
                    const seedDrop = channel.drops[0];

                    return (
                      <View key={channel.id} style={styles.tunedCard}>
                        <DropThumbnailContent
                          drop={seedDrop}
                          variant="banner"
                          fallbackTitle={channel.title}
                        />
                        <Pressable
                          onPress={() => {
                            triggerLightHaptic();
                            onSelectLoom(channel);
                          }}
                          style={({ pressed }) => [
                            styles.bannerSurfaceTap,
                            pressed && styles.pressedBanner,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Open ${channel.title} Grid`}
                        />

                        <View style={styles.tunedRowInner} pointerEvents="box-none">
                          <View style={styles.tunedThumbWrap} pointerEvents="none">
                            <DropThumbnailContent
                              drop={seedDrop}
                              variant="mini"
                              fallbackTitle={channel.title}
                            />
                          </View>

                          <View style={styles.tunedCenterCol} pointerEvents="box-none">
                            <Text
                              style={styles.tunedTitle}
                              numberOfLines={2}
                            >
                              {channel.title}
                            </Text>
                            <View
                              style={styles.tunedMetaRow}
                              pointerEvents="box-none"
                            >
                              <Pressable
                                onPress={() => {
                                  triggerLightHaptic();
                                  onOpenCreatorProfile(channel.architectHandle);
                                }}
                                hitSlop={4}
                                accessibilityRole="button"
                                accessibilityLabel={`Open creator ${channel.architectHandle}`}
                              >
                                <Text style={styles.tunedArchitectText}>
                                  by{' '}
                                  <Text style={styles.tunedArchitectHandle}>
                                    {channel.architectHandle}
                                  </Text>
                                </Text>
                              </Pressable>

                              <Text style={styles.tunedStatsText}>
                                · {formatCompactCount(channel.baseDropsCount)}{' '}
                                {channel.baseDropsCount === 1 ? 'Drop' : 'Drops'}
                              </Text>
                            </View>
                          </View>

                          <View
                            style={styles.tunedRightAction}
                            pointerEvents="box-none"
                          >
                            <TuneInLoomButton
                              isTunedIn
                              compact
                              onPress={() => onToggleTuneIn(channel)}
                              accessibilityLabel={`Untune ${channel.title}`}
                            />
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  topUtilityBar: {
    backgroundColor: 'rgba(9, 9, 11, 0.96)',
    paddingHorizontal: 16,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 12,
  },
  topHandleLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topHandleText: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    color: COLORS.white,
    letterSpacing: -0.2,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActionGlass: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.76)',
  },
  scrollArea: {
    flex: 1,
  },
  heroBlock: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 18,
    gap: 10,
  },
  streakWarningWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  handleStreakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  streakResetText: {
    marginTop: 5,
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincDim,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    padding: 3,
    borderWidth: 2,
    borderColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.42,
    shadowRadius: 12,
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: FONTS.extraBold,
    fontSize: 21,
    color: COLORS.white,
  },
  identityMeta: {
    flex: 1,
    gap: 4,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  displayNameText: {
    fontFamily: FONTS.extraBold,
    fontSize: 21,
    lineHeight: 26,
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  architectPill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 79, 43, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
  },
  architectText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.coralGlow,
    letterSpacing: 0.2,
  },
  metaLocationText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.zincLight,
  },
  taglineText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    letterSpacing: -0.15,
    color: COLORS.zincMuted,
  },
  taglineTextCompact: {
    fontSize: 11.5,
    letterSpacing: -0.2,
  },
  inlineMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  inlineMetricStatic: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingRight: 2,
  },
  inlineMetricBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 2,
  },
  inlineMetricNum: {
    fontFamily: FONTS.semiBold,
    fontSize: 13.5,
    lineHeight: 18,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  inlineMetricLabel: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 18,
    color: COLORS.zincMuted,
  },
  inlineMiddot: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 18,
    color: 'rgba(161, 161, 170, 0.45)',
    marginHorizontal: 5,
  },
  stickySwitcherWrap: {
    backgroundColor: 'rgba(9, 9, 11, 0.96)',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  switcherTrack: {
    height: 44,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    position: 'relative',
  },
  switcherIndicator: {
    position: 'absolute',
    left: 3,
    top: 3,
    bottom: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  switcherTab: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  switcherLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.zincMuted,
  },
  switcherLabelActive: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  tabContentWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  segmentBody: {
    minHeight: 240,
  },
  loomsList: {
    gap: 14,
  },
  loomBannerCard: {
    minHeight: 168,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    backgroundColor: '#121216',
    paddingHorizontal: 15,
    paddingVertical: 14,
    justifyContent: 'space-between',
    gap: 12,
    position: 'relative',
  },
  bannerSurfaceTap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  bannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  bannerTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  formatPill: {
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.80)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  formatPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.zincLight,
  },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.34)',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.liveGreen,
  },
  liveChipText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.white,
  },
  bannerMoreBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -4,
  },
  bannerMoreGlass: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
  },
  bannerCenter: {
    gap: 4,
    zIndex: 2,
  },
  bannerTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: 0.2,
    color: COLORS.white,
  },
  bannerInstruction: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.zincMuted,
  },
  bannerFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  bannerStatsWrap: {
    flex: 1,
    minWidth: 0,
  },
  bannerStatsText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.zincLight,
  },
  bannerStatsTextCompact: {
    fontSize: 10.8,
    letterSpacing: -0.15,
  },
  bannerAccessMuted: {
    fontFamily: FONTS.medium,
    color: COLORS.zincMuted,
  },
  bannerFooterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerShareBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerShareBtnCompact: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  openGridPill: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openGridPillCompact: {
    height: 30,
    paddingHorizontal: 10,
  },
  openGridText: {
    fontFamily: FONTS.extraBold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  openGridTextCompact: {
    fontSize: 11,
  },
  dropsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  dropTile: {
    height: 222,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: 10,
    justifyContent: 'flex-end',
    backgroundColor: '#121216',
  },
  dropTileBottom: {
    gap: 6,
  },
  parentCtaPill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: 7.5,
    paddingVertical: 3.5,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
  },
  parentCtaLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 0.25,
    color: COLORS.white,
  },
  dropStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sparkStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dropStatText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  dropStatSparked: {
    color: COLORS.coralGlow,
  },
  dropStatMuted: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.zincLight,
  },
  guestRoot: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    paddingHorizontal: 16,
  },
  guestTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  guestCenterWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  guestCard: {
    width: '100%',
    maxWidth: 360,
    paddingHorizontal: 24,
    paddingVertical: 30,
    alignItems: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.76)',
  },
  guestMarkHalo: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255, 79, 43, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.36,
    shadowRadius: 18,
  },
  guestHeadline: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    lineHeight: 28,
    color: COLORS.white,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  guestSubtext: {
    marginTop: 8,
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.zincMuted,
    textAlign: 'center',
    maxWidth: 280,
  },
  signInBtn: {
    marginTop: 22,
    height: 50,
    paddingHorizontal: 34,
    borderRadius: 25,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
  },
  signInBtnLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 15,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.76)',
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    color: COLORS.white,
    textAlign: 'center',
  },
  emptySub: {
    marginTop: 6,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.zincMuted,
    textAlign: 'center',
    maxWidth: 270,
  },
  emptyPrimaryBtn: {
    marginTop: 18,
    minHeight: 46,
    paddingHorizontal: 22,
    borderRadius: 23,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPrimaryLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  emptySecondaryBtn: {
    marginTop: 18,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySecondaryLabel: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  pressedBanner: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  pressedSoft: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  switcherLabelCompact: {
    fontSize: 11.2,
  },
  tunedList: {
    gap: 12,
  },
  tunedCard: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    backgroundColor: '#121216',
    padding: 12,
    position: 'relative',
  },
  tunedRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    zIndex: 2,
  },
  tunedThumbWrap: {
    width: 54,
    height: 68,
    borderRadius: 11,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    backgroundColor: '#121216',
  },
  tunedCenterCol: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  tunedTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    lineHeight: 18,
    color: COLORS.white,
  },
  tunedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  tunedArchitectText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincLight,
  },
  tunedArchitectHandle: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
    textDecorationLine: 'underline',
  },
  tunedStatsText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincMuted,
  },
  tunedRightAction: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
