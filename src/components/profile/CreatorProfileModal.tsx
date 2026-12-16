import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useViewportDimensions } from '../../utils/webLayout';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { CtaChannel, DropItem } from '../../types/loom';
import { resolveCreatorProfile } from '../../data/creatorProfiles';
import { StreakFlame } from '../common/UrgencySurfaces';
import { COLORS, FONTS } from '../../theme/tokens';
import { LoomMark } from '../brand/LoomMark';
import { DropThumbnailContent } from '../common/DropThumbnailContent';
import { GlassSurface } from '../common/GlassSurface';
import {
  FollowCreatorButton,
  TuneInLoomButton,
} from '../common/RelationshipControls';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import { DropCanvasCard } from '../feed/DropCanvasCard';
import { RightMicroRail } from '../feed/RightMicroRail';
import {
  ArrowLeftIcon,
  EyeIcon,
  ShareIcon,
  SparkIcon,
} from '../icons/LoomIcons';
import { formatCompactCount } from '../../utils/format';
import {
  computeCreatorInsights,
  computeDropViews,
} from '../../utils/profileMetrics';
import { triggerLightHaptic } from '../../utils/haptics';
import { resolveDropContent } from '../../utils/dropContent';

type CreatorSegment = 'looms' | 'drops';

interface CreatorProfileModalProps {
  creatorHandle: string | null;
  insets: EdgeInsets;
  channelsData: CtaChannel[];
  followedCreators: string[];
  tunedInLoomIds: string[];
  sparkedMap: Record<string, boolean>;
  isHigherModalOpen: boolean;
  zIndex?: number;
  onClose: () => void;
  onToggleFollow: (handle: string) => void;
  onToggleTuneIn: (channel: CtaChannel) => void;
  onOpenLoomGrid: (channel: CtaChannel) => void;
  onOpenInsights: (handle: string) => void;
  onShareCreator: (handle: string) => void;
  onRequestSpark: (channel: CtaChannel, dropId: string) => void;
  onShareCta: (channel: CtaChannel) => void;
  onOpenReadingView?: (channel: CtaChannel, drop: DropItem) => void;
  onOpenMediaPreview?: (drop: DropItem) => void;
  onOpenComments?: (channel: CtaChannel, drop: DropItem) => void;
}

export const CreatorProfileModal: React.FC<CreatorProfileModalProps> =
  React.memo(({
    creatorHandle: propHandle,
    insets,
    channelsData,
    followedCreators,
    tunedInLoomIds,
    sparkedMap,
    isHigherModalOpen,
    zIndex = 82,
    onClose,
    onToggleFollow,
    onToggleTuneIn,
    onOpenLoomGrid,
    onOpenInsights,
    onShareCreator,
    onRequestSpark,
    onShareCta,
    onOpenReadingView,
    onOpenMediaPreview,
    onOpenComments,
  }) => {
    const { width, height } = useViewportDimensions();
    const [activeSegment, setActiveSegment] = useState<CreatorSegment>('looms');
    const [viewerTarget, setViewerTarget] = useState<{
      channelId: string;
      dropId: string;
    } | null>(null);
    const [isViewerMuted, setIsViewerMuted] = useState(true);

    const cachedHandleRef = useRef<string | null>(null);
    if (propHandle) {
      cachedHandleRef.current = propHandle;
    }
    const creatorHandle = propHandle ?? cachedHandleRef.current;

    const visible = propHandle !== null;

    useEffect(() => {
      if (visible) {
        setViewerTarget(null);
        setActiveSegment('looms');
      }
    }, [propHandle, visible]);

    const segmentWidth = Math.floor((width - 32 - 6) / 2);
    const indicatorX = useSharedValue(activeSegment === 'looms' ? 0 : segmentWidth);

    useEffect(() => {
      indicatorX.value = withSpring(
        activeSegment === 'looms' ? 0 : segmentWidth,
        {
          damping: 20,
          stiffness: 240,
          mass: 0.8,
        },
      );
    }, [activeSegment, indicatorX, segmentWidth]);

    const handleBackIntercept = useCallback(() => {
      if (viewerTarget) {
        setViewerTarget(null);
        return true;
      }
      return false;
    }, [viewerTarget]);

    const slidingIndicatorStyle = useAnimatedStyle(() => ({
      width: segmentWidth,
      transform: [{ translateX: indicatorX.value }],
    }));

    const profile = useMemo(
      () =>
        creatorHandle ? resolveCreatorProfile(creatorHandle, channelsData) : null,
      [channelsData, creatorHandle],
    );

    const creatorLooms = useMemo(
      () =>
        creatorHandle
          ? channelsData.filter((ch) => ch.architectHandle === creatorHandle)
          : [],
      [channelsData, creatorHandle],
    );

    const creatorDrops = useMemo(() => {
      if (!creatorHandle) return [];
      const results: Array<{
        channel: CtaChannel;
        drop: DropItem;
        views: number;
        sparks: number;
        isSparked: boolean;
      }> = [];

      for (const ch of channelsData) {
        for (const drop of ch.drops) {
          if (drop.author.handle === creatorHandle) {
            const isSparked = Boolean(sparkedMap[drop.id]);
            results.push({
              channel: ch,
              drop,
              isSparked,
              sparks: drop.sparks + (isSparked ? 1 : 0),
              views: computeDropViews(drop, isSparked),
            });
          }
        }
      }
      return results;
    }, [channelsData, creatorHandle, sparkedMap]);

    // If creator only contributed Drops and has 0 Looms yet, default cleanly to Drops
    useEffect(() => {
      if (visible && propHandle && creatorLooms.length === 0 && creatorDrops.length > 0) {
        setActiveSegment('drops');
      }
    }, [creatorDrops.length, creatorLooms.length, propHandle, visible]);

    const creatorInsights = useMemo(
      () =>
        creatorHandle
          ? computeCreatorInsights(creatorHandle, channelsData, sparkedMap)
          : null,
      [channelsData, creatorHandle, sparkedMap],
    );

    const viewerEntry = useMemo(() => {
      if (!viewerTarget) return null;
      const ch = channelsData.find((c) => c.id === viewerTarget.channelId);
      if (!ch) return null;
      const drop = ch.drops.find((d) => d.id === viewerTarget.dropId);
      if (!drop) return null;
      return { channel: ch, drop };
    }, [channelsData, viewerTarget]);

    const tileWidth = Math.floor((width - 32 - 10) / 2);

    return (
      <SmoothTransitionOverlay
        visible={visible}
        variant="push"
        zIndex={zIndex}
        isHigherModalOpen={isHigherModalOpen}
        onBackIntercept={handleBackIntercept}
        onBeginClose={() => setViewerTarget(null)}
        onClose={onClose}
      >
        {({ requestClose }) => {
          if (!creatorHandle || !profile || !creatorInsights) return null;
          const isFollowing = followedCreators.includes(creatorHandle);
          const followersCount = profile.baseFollowersCount + (isFollowing ? 1 : 0);
          const followersDisplay = formatCompactCount(followersCount);
          const reachDisplay = formatCompactCount(creatorInsights.totalReach);

          return (
            <View style={styles.root}>
              {/* Sticky Top Navigation Bar (← Back, @handle, Share) */}
              <View
                style={[
                  styles.topBar,
                  { paddingTop: Math.max(insets.top, 10) + 6 },
                ]}
              >
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    requestClose();
                  }}
                  style={styles.iconBtn}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Close creator profile"
                >
          <GlassSurface
            borderRadius={22}
            pointerEvents="none"
            style={styles.iconGlass}
          >
            <ArrowLeftIcon size={18} color={COLORS.white} />
          </GlassSurface>
        </Pressable>

        <View style={styles.topCenterHandle}>
          <LoomMark size={18} idPrefix="creator-top-mark" />
          <Text style={styles.topKicker} numberOfLines={1}>
            {profile.handle}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            onShareCreator(profile.handle);
          }}
          style={styles.iconBtn}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Share ${profile.handle} profile`}
        >
          <GlassSurface
            borderRadius={22}
            pointerEvents="none"
            style={styles.iconGlass}
          >
            <ShareIcon size={17} color={COLORS.white} />
          </GlassSurface>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 16) + 28,
        }}
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
      >
        {/* Child 0: Editorial Creator Header + Rule-of-2 Inline Metrics Row */}
        <View style={styles.heroBlock}>
          <View style={styles.identityRow}>
            <View
              style={[
                styles.avatarRing,
                { borderColor: profile.avatarColor || COLORS.coral },
              ]}
            >
              <View
                style={[
                  styles.avatarInner,
                  { backgroundColor: profile.avatarColor },
                ]}
              >
                <Text style={styles.avatarInitials}>{profile.initials}</Text>
              </View>
            </View>

            <View style={styles.identityMeta}>
              <View style={styles.nameFollowRow}>
                <View style={styles.nameBlock}>
                  <View style={styles.displayRow}>
                    <Text style={styles.displayName} numberOfLines={1}>
                      {profile.displayName}
                    </Text>
                    {creatorLooms.length > 0 && (
                      <View style={styles.architectBadge}>
                        <Text style={styles.architectText}>Architect</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.handleStreakRow}>
                    <Text style={styles.handleLocation} numberOfLines={1}>
                      {profile.handle} · {profile.city}
                    </Text>
                    <StreakFlame days={profile.streakDays ?? 0} compact />
                  </View>
                </View>

                <FollowCreatorButton
                  isFollowing={isFollowing}
                  onPress={() => onToggleFollow(creatorHandle)}
                  accessibilityLabel={
                    isFollowing
                      ? `Following ${profile.handle}`
                      : `Follow ${profile.handle}`
                  }
                />
              </View>

              <Text style={styles.tagline} numberOfLines={1}>
                {profile.tagline}
              </Text>
            </View>
          </View>

          {/* Clean Rule-of-2 Single Inline Metrics Row (Public View) */}
          <View style={styles.inlineMetricsRow}>
            <View style={styles.inlineMetricStatic}>
              <Text style={styles.inlineMetricNum}>{followersDisplay}</Text>
              <Text style={styles.inlineMetricLabel}> followers</Text>
            </View>

            <Text style={styles.inlineMiddot}>·</Text>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onOpenInsights(creatorHandle);
              }}
              style={({ pressed }) => [
                styles.inlineMetricBtn,
                pressed && styles.pressedSoft,
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`View ${profile.handle} Insights, ${reachDisplay} reach`}
            >
              <Text style={styles.inlineMetricNum}>{reachDisplay}</Text>
              <Text style={styles.inlineMetricLabel}> reach ›</Text>
            </Pressable>
          </View>
        </View>

        {/* Child 1: Sticky 2-Tab Switcher (Looms | Drops) */}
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
                  activeSegment === 'looms' && styles.switcherLabelActive,
                ]}
              >
                Looms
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
                  activeSegment === 'drops' && styles.switcherLabelActive,
                ]}
              >
                Drops
              </Text>
            </Pressable>
          </GlassSurface>
        </View>

        {/* Child 2: Looms or Drops Content */}
        <View style={styles.bodyWrap}>
          {activeSegment === 'looms' ? (
            <Animated.View key="creator-looms" entering={FadeIn.duration(170)}>
              {creatorLooms.length === 0 ? (
                <GlassSurface borderRadius={20} style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>
                    No Architected Looms yet
                  </Text>
                  <Text style={styles.emptySub}>
                    {profile.handle} contributes Drops to live community Looms.
                  </Text>
                </GlassSurface>
              ) : (
                <View style={styles.loomsList}>
                  {creatorLooms.map((ch) => {
                    const isTunedIn = tunedInLoomIds.includes(ch.id);
                    const seedDrop = ch.drops[0];

                    return (
                      <View key={ch.id} style={styles.loomCard}>
                        <DropThumbnailContent
                          drop={seedDrop}
                          variant="banner"
                          fallbackTitle={ch.title}
                        />
                        <Pressable
                          onPress={() => {
                            triggerLightHaptic();
                            onOpenLoomGrid(ch);
                          }}
                          style={({ pressed }) => [
                            styles.cardSurfaceTap,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Open ${ch.title} Grid`}
                        />

                        <View
                          style={styles.loomCardTopRow}
                          pointerEvents="box-none"
                        >
                          <View style={styles.formatBadge} pointerEvents="none">
                            <Text style={styles.formatBadgeText}>
                              OPEN FORMAT
                            </Text>
                          </View>

                          <TuneInLoomButton
                            isTunedIn={isTunedIn}
                            compact
                            onPress={() => onToggleTuneIn(ch)}
                            accessibilityLabel={
                              isTunedIn
                                ? `Tuned in to ${ch.title}`
                                : `Tune in to ${ch.title}`
                            }
                          />
                        </View>

                        <View style={styles.loomCardCenter} pointerEvents="none">
                          <Text style={styles.loomTitle} numberOfLines={2}>
                            {ch.title}
                          </Text>
                          {ch.instruction && (
                            <Text style={styles.loomInstruction} numberOfLines={1}>
                              {ch.instruction}
                            </Text>
                          )}
                        </View>

                        <View
                          style={styles.loomCardFooter}
                          pointerEvents="none"
                        >
                          <Text style={styles.loomStats}>
                            {formatCompactCount(ch.baseDropsCount)} Drops ·{' '}
                            {formatCompactCount(ch.tunedInCount)} Tuned In
                          </Text>
                          <Text style={styles.openGridLink}>Open Grid →</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </Animated.View>
          ) : (
            <Animated.View key="creator-drops" entering={FadeIn.duration(170)}>
              {creatorDrops.length === 0 ? (
                <GlassSurface borderRadius={20} style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No Drops contributed yet</Text>
                </GlassSurface>
              ) : (
                <View style={styles.dropsGrid}>
                  {creatorDrops.map((entry) => {
                    const { channel, drop, isSparked, sparks, views } = entry;
                    return (
                      <Pressable
                        key={drop.id}
                        onPress={() => {
                          triggerLightHaptic();
                          setViewerTarget({
                            channelId: channel.id,
                            dropId: drop.id,
                          });
                        }}
                        style={({ pressed }) => [
                          styles.dropTile,
                          { width: tileWidth },
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`View drop in ${channel.title}`}
                      >
                        <DropThumbnailContent
                          drop={drop}
                          variant="grid"
                          reelBadgePosition="top-right"
                          showReelCenterPlay
                          showTextNoteBadge
                          fallbackTitle={channel.title}
                        />

                        <View style={styles.dropTileFooter}>
                          <View style={styles.parentCtaPill}>
                            <Text
                              style={styles.parentCtaLabel}
                              numberOfLines={1}
                            >
                              in {channel.title}
                            </Text>
                          </View>

                          <View style={styles.dropStatsRow}>
                            <View style={styles.statPair}>
                              <SparkIcon
                                size={11.5}
                                color={isSparked ? COLORS.coral : COLORS.white}
                                filled={isSparked}
                              />
                              <Text
                                style={[
                                  styles.statNum,
                                  isSparked && styles.statNumSparked,
                                ]}
                              >
                                {sparks}
                              </Text>
                            </View>
                            <View style={styles.statPair}>
                              <EyeIcon size={11.5} color={COLORS.zincLight} />
                              <Text style={styles.statMuted}>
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
          )}
        </View>
      </ScrollView>

      {/* Internal Full-Screen Drop Viewer inside Creator Profile */}
      {viewerEntry && (
        <View style={styles.viewerOverlay}>
          <DropCanvasCard
            drop={viewerEntry.drop}
            width={width}
            height={height}
            insets={insets}
            navHeight={Math.max(insets.bottom, 14) + 12}
            isActive={!isHigherModalOpen}
            isMuted={isViewerMuted}
            onToggleMute={() => setIsViewerMuted((m) => !m)}
            onOpenReadingView={(drop) =>
              onOpenReadingView?.(viewerEntry.channel, drop)
            }
            onOpenMediaPreview={onOpenMediaPreview}
            onOpenComments={
              onOpenComments
                ? (drop) => onOpenComments(viewerEntry.channel, drop)
                : undefined
            }
          />

          <View
            style={[
              styles.viewerTopBar,
              { paddingTop: Math.max(insets.top, 10) + 6 },
            ]}
            pointerEvents="box-none"
          >
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setViewerTarget(null);
              }}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Back to creator profile"
            >
              <GlassSurface
                borderRadius={22}
                pointerEvents="none"
                style={styles.iconGlass}
              >
                <ArrowLeftIcon size={18} color={COLORS.white} />
              </GlassSurface>
            </Pressable>

            <View style={styles.viewerCenterText} pointerEvents="none">
              <Text style={styles.viewerKicker}>
                in {viewerEntry.channel.title}
              </Text>
            </View>

            <View style={styles.iconBtn} pointerEvents="none" />
          </View>

          {resolveDropContent(viewerEntry.drop).mediaType !== 'video' && (
          <RightMicroRail
            navHeight={Math.max(insets.bottom, 14) + 12}
            sparkCount={
              viewerEntry.drop.sparks +
              (sparkedMap[viewerEntry.drop.id] ? 1 : 0)
            }
            isSparked={Boolean(sparkedMap[viewerEntry.drop.id])}
            commentCount={viewerEntry.drop.comments?.length ?? 0}
            onToggleSpark={() =>
              onRequestSpark(viewerEntry.channel, viewerEntry.drop.id)
            }
            onOpenComments={() =>
              onOpenComments?.(viewerEntry.channel, viewerEntry.drop)
            }
            onShareCta={() => onShareCta(viewerEntry.channel)}
          />
          )}

          <View
            style={[
              styles.viewerBottomDock,
              { paddingBottom: Math.max(insets.bottom, 14) + 12 },
            ]}
            pointerEvents="box-none"
          >
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                const ch = viewerEntry.channel;
                setViewerTarget(null);
                onOpenLoomGrid(ch);
              }}
              style={({ pressed }) => [
                styles.viewerGridBtn,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Open ${viewerEntry.channel.title} Grid`}
            >
              <Text style={styles.viewerGridText} numberOfLines={1}>
                Open {viewerEntry.channel.title} Grid →
              </Text>
            </Pressable>
          </View>
        </View>
      )}
            </View>
          );
        }}
      </SmoothTransitionOverlay>
    );
  });

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.obsidian,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 8,
    backgroundColor: 'rgba(9, 9, 11, 0.96)',
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlass: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.76)',
  },
  topCenterHandle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  topKicker: {
    fontFamily: FONTS.extraBold,
    fontSize: 15,
    color: COLORS.white,
  },
  scrollArea: {
    flex: 1,
  },
  heroBlock: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 18,
    gap: 10,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  avatarRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    padding: 3,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 20,
    color: COLORS.white,
  },
  identityMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  nameFollowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  nameBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  displayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  displayName: {
    fontFamily: FONTS.extraBold,
    fontSize: 19,
    color: COLORS.white,
    letterSpacing: -0.2,
  },
  handleLocation: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.zincMuted,
  },
  handleStreakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
  },
  architectBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 79, 43, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
  },
  architectText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.coralGlow,
    letterSpacing: 0.15,
  },
  tagline: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.zincLight,
  },
  inlineMetricsRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  inlineMetricStatic: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  inlineMetricBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inlineMetricNum: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  inlineMetricLabel: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    letterSpacing: -0.1,
    color: COLORS.zincMuted,
  },
  inlineMiddot: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: 'rgba(161, 161, 170, 0.45)',
    marginHorizontal: 2,
  },
  stickySwitcherWrap: {
    backgroundColor: 'rgba(9, 9, 11, 0.96)',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  switcherTrack: {
    height: 42,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.82)',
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
    fontSize: 12.5,
    color: COLORS.zincMuted,
  },
  switcherLabelActive: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  bodyWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  emptyCard: {
    padding: 22,
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(18, 18, 22, 0.76)',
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
  },
  loomsList: {
    gap: 12,
  },
  loomCard: {
    minHeight: 150,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    backgroundColor: '#121216',
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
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
  loomCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  formatBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  formatBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.zincLight,
  },
  loomCardCenter: {
    gap: 3,
    zIndex: 2,
  },
  loomTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 17,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
  loomInstruction: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.zincMuted,
  },
  loomCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  loomStats: {
    flex: 1,
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.zincLight,
  },
  openGridLink: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: COLORS.coralGlow,
  },
  dropsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  dropTile: {
    height: 214,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    padding: 10,
    justifyContent: 'flex-end',
    backgroundColor: '#121216',
  },
  dropTileFooter: {
    gap: 5,
  },
  parentCtaPill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
  },
  parentCtaLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.white,
  },
  dropStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statNum: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  statNumSparked: {
    color: COLORS.coralGlow,
  },
  statMuted: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.zincLight,
  },
  viewerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.obsidian,
    zIndex: 25,
  },
  viewerTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    zIndex: 26,
  },
  viewerCenterText: {
    flex: 1,
    alignItems: 'center',
  },
  viewerKicker: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
  },
  viewerBottomDock: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
    zIndex: 25,
  },
  viewerGridBtn: {
    height: 50,
    borderRadius: 25,
    paddingHorizontal: 20,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerGridText: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.85,
  },
});
