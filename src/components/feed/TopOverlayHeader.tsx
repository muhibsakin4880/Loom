import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { CtaChannel, DropItem, FeedTab } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { LoomMark } from '../brand/LoomMark';
import { GlassSurface } from '../common/GlassSurface';
import { TuneInLoomButton } from '../common/RelationshipControls';
import {
  CameraIcon,
  LandscapeVideoIcon,
  SparkIcon,
  StoryFramesIcon,
  TextCardIcon,
  VerticalReelIcon,
} from '../icons/LoomIcons';
import { ResolvedDropContent, resolveDropContent } from '../../utils/dropContent';
import { triggerLightHaptic } from '../../utils/haptics';
import { FlashCountdownPill } from '../common/UrgencySurfaces';

interface TopOverlayHeaderProps {
  insets: EdgeInsets;
  viewportWidth: number;
  activeTab: FeedTab;
  onSelectTab: (tab: FeedTab) => void;
  channel: CtaChannel | null;
  activeDropIndex: number;
  activeStoryFrameIndex?: number;
  isTunedIn: boolean;
  originBadge?: string | null;
  onSelectDropIndex?: (index: number) => void;
  onToggleTuneIn?: (channel: CtaChannel) => void;
  onOpenCreatorProfile?: (handle: string) => void;
  onCountdownExpire?: () => void;
}

const DROP_FORMAT_META: Record<
  ResolvedDropContent['badgeLabel'],
  { label: string; Icon: React.FC<{ size?: number; color?: string }> }
> = {
  PHOTO: { label: 'PHOTO', Icon: CameraIcon },
  VIDEO: { label: 'VIDEO', Icon: LandscapeVideoIcon },
  REEL: { label: 'REEL', Icon: VerticalReelIcon },
  STORY: { label: 'STORY', Icon: StoryFramesIcon },
  STATUS: { label: 'STATUS', Icon: SparkIcon },
  POST: { label: 'POST', Icon: TextCardIcon },
};

/** Badge reflects the currently visible Drop's format, never the Loom's seed. */
const FormatBadge: React.FC<{ label: ResolvedDropContent['badgeLabel'] }> = ({
  label,
}) => {
  const { Icon } = DROP_FORMAT_META[label] ?? DROP_FORMAT_META.PHOTO;

  return (
    <View style={styles.formatPill}>
      <Icon size={11.5} color={COLORS.coralGlow} />
      <Text style={styles.formatPillText}>{label}</Text>
    </View>
  );
};

interface LoomSegmentedRailProps {
  drops: DropItem[];
  activeDropIndex: number;
  activeStoryFrameIndex: number;
  onSelectDropIndex?: (index: number) => void;
}

const LoomSegmentedRail: React.FC<LoomSegmentedRailProps> = React.memo(
  ({ drops, activeDropIndex, activeStoryFrameIndex, onSelectDropIndex }) => {
    return (
      <View
        style={styles.progressRow}
        pointerEvents="box-none"
        testID="loom-segmented-rail"
      >
        {drops.map((dropItem, idx) => {
          const resolved = resolveDropContent(dropItem);
          const isStory =
            resolved.mediaType === 'story' && resolved.storyFrames.length > 0;
          const isCurrent = idx === activeDropIndex;
          const isViewed = idx < activeDropIndex;
          const dotCount = isStory
            ? Math.max(2, Math.min(6, resolved.storyFrames.length))
            : 0;
          const activeDotIdx = isStory
            ? Math.max(0, Math.min(dotCount - 1, activeStoryFrameIndex))
            : 0;

          return (
            <Pressable
              key={dropItem.id}
              testID={`loom-rail-segment-${idx}`}
              onPress={() => onSelectDropIndex?.(idx)}
              hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }}
              style={styles.segmentHitArea}
              accessibilityRole="button"
              accessibilityLabel={
                isStory
                  ? `Jump to story drop ${idx + 1} of ${drops.length} (${resolved.storyFrames.length} frames)`
                  : `Jump to drop ${idx + 1} of ${drops.length}`
              }
            >
              {isStory ? (
                <View
                  style={styles.dottedSegmentRow}
                  testID={`loom-rail-story-dots-${idx}`}
                >
                  {Array.from({ length: dotCount }).map((_, dIdx) => {
                    const isDotCompleted = isCurrent && dIdx < activeDotIdx;
                    const isDotCurrent = isCurrent && dIdx === activeDotIdx;

                    return (
                      <View
                        key={`${dropItem.id}-dot-${dIdx}`}
                        testID={`loom-rail-story-dot-${idx}-${dIdx}`}
                        style={[
                          styles.storyDotBase,
                          !isCurrent &&
                            (isViewed
                              ? styles.storyDotInactiveViewed
                              : styles.storyDotInactiveUpcoming),
                          isCurrent && styles.storyDotActiveBase,
                          isDotCompleted && styles.storyDotActiveCompleted,
                          isDotCurrent && styles.storyDotActiveCurrent,
                        ]}
                      />
                    );
                  })}
                </View>
              ) : (
                <View
                  style={[
                    styles.segmentBar,
                    isViewed && styles.segmentBarViewed,
                    isCurrent && styles.segmentBarActive,
                  ]}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    );
  },
);

export const TopOverlayHeader: React.FC<TopOverlayHeaderProps> = React.memo(({
  insets,
  viewportWidth,
  activeTab,
  onSelectTab,
  channel,
  activeDropIndex,
  activeStoryFrameIndex = 0,
  isTunedIn,
  originBadge,
  onSelectDropIndex,
  onToggleTuneIn,
  onOpenCreatorProfile,
  onCountdownExpire,
}) => {
  const activeDrop = channel?.drops[activeDropIndex];
  const activeBadgeLabel: ResolvedDropContent['badgeLabel'] = activeDrop
    ? resolveDropContent(activeDrop).badgeLabel
    : 'PHOTO';
  const isCompactWidth = viewportWidth < 378;
  const tabWidth = isCompactWidth ? 76 : 82;
  const tabIndex =
    activeTab === 'trending' ? 0 : activeTab === 'fresh' ? 1 : 2;

  const indicatorX = useSharedValue(tabIndex * tabWidth);
  const bannerOpacity = useSharedValue(1);

  useEffect(() => {
    indicatorX.value = withSpring(tabIndex * tabWidth, {
      damping: 20,
      stiffness: 240,
      mass: 0.8,
    });
  }, [indicatorX, tabIndex, tabWidth]);

  // Subtle cross-refresh when switching vertical CTAs
  useEffect(() => {
    bannerOpacity.value = 0.74;
    bannerOpacity.value = withTiming(1, {
      duration: 210,
      easing: Easing.out(Easing.quad),
    });
  }, [bannerOpacity, channel?.id]);

  const slidingIndicatorStyle = useAnimatedStyle(() => ({
    width: tabWidth,
    transform: [{ translateX: indicatorX.value }],
  }));

  const bannerAnimStyle = useAnimatedStyle(() => ({
    opacity: bannerOpacity.value,
  }));

  return (
    <View
      style={[
        styles.wrapper,
        { paddingTop: insets.top + 8 },
      ]}
      pointerEvents="box-none"
    >
      {/* Top-to-transparent dark vignette for effortless typography contrast */}
      <LinearGradient
        colors={[
          'rgba(9, 9, 11, 0.95)',
          'rgba(9, 9, 11, 0.78)',
          'rgba(9, 9, 11, 0.38)',
          'rgba(9, 9, 11, 0)',
        ]}
        locations={[0, 0.48, 0.80, 1]}
        style={[styles.topVignette, { height: insets.top + 224 }]}
        pointerEvents="none"
      />

      {/* Row 1: Compact Loom Mark (Left) + Centered 3-Tab Trending/Fresh/Tuned In Switcher */}
      <View style={styles.topRow} pointerEvents="box-none">
        <View style={styles.brandSlot} pointerEvents="none">
          <LoomMark size={32} idPrefix="header-mark" />
        </View>

        <GlassSurface
          borderRadius={999}
          style={styles.pillSwitcher}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[styles.slidingIndicator, slidingIndicatorStyle]}
            pointerEvents="none"
          />
          <Pressable
            onPress={() => onSelectTab('trending')}
            style={[styles.tabButton, { width: tabWidth }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'trending' }}
          >
            <Text
              style={[
                styles.tabLabel,
                isCompactWidth && styles.tabLabelCompact,
                activeTab === 'trending' && styles.tabLabelActive,
              ]}
            >
              Weave
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onSelectTab('fresh')}
            style={[styles.tabButton, { width: tabWidth }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'fresh' }}
          >
            <Text
              style={[
                styles.tabLabel,
                isCompactWidth && styles.tabLabelCompact,
                activeTab === 'fresh' && styles.tabLabelActive,
              ]}
            >
              Following
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onSelectTab('tuned_in')}
            style={[styles.tabButton, { width: tabWidth }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'tuned_in' }}
          >
            <Text
              style={[
                styles.tabLabel,
                isCompactWidth && styles.tabLabelCompact,
                activeTab === 'tuned_in' && styles.tabLabelActive,
              ]}
            >
              Tuned In
            </Text>
          </Pressable>
        </GlassSurface>

        {/* Symmetric right balance slot */}
        <View style={styles.rightBalanceSlot} pointerEvents="none">
          <View style={styles.liveDot} />
        </View>
      </View>

      {/* Row 2: CTA Context Banner */}
      {channel && (
        <Animated.View
          style={[styles.contextBanner, bannerAnimStyle]}
          pointerEvents="box-none"
        >
          {originBadge && (
            <View style={styles.originPill} pointerEvents="none">
              <View style={styles.originDot} />
              <Text style={styles.originText} numberOfLines={1}>
                {originBadge}
              </Text>
            </View>
          )}


          <View pointerEvents="none">
            <Text
              style={[
                styles.ctaTitle,
                isCompactWidth && styles.ctaTitleCompact,
              ]}
              numberOfLines={2}
            >
              {channel.title}
            </Text>

            {channel.instruction && (
              <Text style={styles.instructionText} numberOfLines={1}>
                {channel.instruction}
              </Text>
            )}
          </View>

          <View style={styles.metaRow} pointerEvents="box-none">
            <View style={styles.metaLeftGroup} pointerEvents="box-none">
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onOpenCreatorProfile?.(channel.architectHandle);
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Open creator profile ${channel.architectHandle}`}
              >
                <Text style={styles.architectText}>
                  by{' '}
                  <Text style={styles.architectHandle}>
                    {channel.architectHandle}
                  </Text>
                </Text>
              </Pressable>

              <FormatBadge label={activeBadgeLabel} />

              <Text style={styles.dropsCountText} numberOfLines={1}>
                {channel.totalDropsLabel}
              </Text>

              {(channel.isFlash || channel.maxDrops != null) && (
                <FlashCountdownPill
                  channel={channel}
                  compact
                  onExpire={onCountdownExpire}
                />
              )}
            </View>

            <TuneInLoomButton
              isTunedIn={isTunedIn}
              compact
              onPress={() => onToggleTuneIn?.(channel)}
              accessibilityLabel={
                isTunedIn
                  ? `Tuned in to ${channel.title}`
                  : `Tune in to ${channel.title}`
              }
            />
          </View>
        </Animated.View>
      )}

      {/* Row 3: Unified Loom Segmented Rail (Solid bars + Dotted Story segments) */}
      {channel && (
        <LoomSegmentedRail
          drops={channel.drops}
          activeDropIndex={activeDropIndex}
          activeStoryFrameIndex={activeStoryFrameIndex}
          onSelectDropIndex={onSelectDropIndex}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    zIndex: 30,
  },
  topVignette: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 40,
  },
  brandSlot: {
    width: 34,
    height: 34,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  pillSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    height: 36,
    position: 'relative',
  },
  slidingIndicator: {
    position: 'absolute',
    left: 3,
    top: 3,
    bottom: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  tabButton: {
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  tabLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    color: COLORS.zincMuted,
    letterSpacing: 0.1,
  },
  tabLabelCompact: {
    fontSize: 11.5,
  },
  tabLabelActive: {
    color: COLORS.white,
  },
  rightBalanceSlot: {
    width: 34,
    height: 34,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.coral,
    opacity: 0.85,
  },
  contextBanner: {
    marginTop: 12,
  },
  originPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginBottom: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 122, 89, 0.36)',
  },
  originDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 2.75,
    backgroundColor: COLORS.coralGlow,
  },
  originText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.zincLight,
    letterSpacing: 0.2,
  },
  ctaTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: 0.45,
    color: COLORS.white,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  ctaTitleCompact: {
    fontSize: 19,
    lineHeight: 24,
  },
  instructionText: {
    marginTop: 3,
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.zincLight,
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  metaLeftGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  architectText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.zincLight,
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  architectHandle: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
    textDecorationLine: 'underline',
  },
  formatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  formatPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
  dropsCountText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincLight,
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
  },
  segmentHitArea: {
    flex: 1,
    minHeight: 12,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  segmentBar: {
    height: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  segmentBarViewed: {
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
  },
  segmentBarActive: {
    backgroundColor: COLORS.white,
    shadowColor: COLORS.coralGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 4,
  },
  dottedSegmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 4,
  },
  storyDotBase: {
    width: 3.5,
    height: 3.5,
    borderRadius: 999,
  },
  storyDotInactiveUpcoming: {
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
  },
  storyDotInactiveViewed: {
    backgroundColor: 'rgba(255, 255, 255, 0.50)',
  },
  storyDotActiveBase: {
    width: 4,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  storyDotActiveCompleted: {
    backgroundColor: COLORS.white,
  },
  storyDotActiveCurrent: {
    width: 7,
    height: 4,
    backgroundColor: COLORS.coral,
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 4,
  },
});
