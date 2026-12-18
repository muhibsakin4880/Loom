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
import { CtaChannel, FeedTab } from '../../types/loom';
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
  isTunedIn: boolean;
  originBadge?: string | null;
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

export const TopOverlayHeader: React.FC<TopOverlayHeaderProps> = React.memo(({
  insets,
  viewportWidth,
  activeTab,
  onSelectTab,
  channel,
  activeDropIndex,
  isTunedIn,
  originBadge,
  onToggleTuneIn,
  onOpenCreatorProfile,
  onCountdownExpire,
}) => {
  const totalDrops = channel?.drops.length ?? 0;
  const safeDropIndex =
    totalDrops > 0 ? Math.min(totalDrops - 1, Math.max(0, activeDropIndex)) : 0;
  const activeDrop = channel?.drops[safeDropIndex];
  const resolvedActiveDrop = activeDrop ? resolveDropContent(activeDrop) : null;
  const activeBadgeLabel: ResolvedDropContent['badgeLabel'] =
    resolvedActiveDrop?.badgeLabel ?? 'PHOTO';
  const isActiveStory =
    resolvedActiveDrop?.mediaType === 'story' &&
    resolvedActiveDrop.storyFrames.length > 0;
  const showDropCounter = Boolean(channel && totalDrops > 1);
  const isCompactWidth = viewportWidth < 378;
  const isNarrowMeta = viewportWidth < 430;
  const hasUrgencyPill = Boolean(
    channel && (channel.isFlash || channel.maxDrops != null),
  );
  const compactDropsLabel = channel
    ? isNarrowMeta && hasUrgencyPill
      ? channel.totalDropsLabel.replace(/\s+drops?$/i, '')
      : channel.totalDropsLabel
    : '';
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
      {/* Proportionate top-to-transparent dark vignette matching the slimmer header */}
      <LinearGradient
        colors={[
          'rgba(9, 9, 11, 0.90)',
          'rgba(9, 9, 11, 0.62)',
          'rgba(9, 9, 11, 0.22)',
          'rgba(9, 9, 11, 0)',
        ]}
        locations={[0, 0.45, 0.78, 1]}
        style={[
          styles.topVignette,
          { height: insets.top + (originBadge ? 156 : 132) },
        ]}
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

      {/* Row 2: Compact Single-Line Loom Metadata (Title lives exclusively in bottom Coral CTA) */}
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

          <View
            testID="home-header-meta-row"
            style={styles.metaRow}
            pointerEvents="box-none"
          >
            <View
              style={[
                styles.metaLeftGroup,
                isNarrowMeta && hasUrgencyPill && styles.metaLeftGroupTight,
              ]}
              pointerEvents="box-none"
            >
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onOpenCreatorProfile?.(channel.architectHandle);
                }}
                hitSlop={6}
                style={styles.architectBtn}
                accessibilityRole="button"
                accessibilityLabel={`Open creator profile ${channel.architectHandle}`}
              >
                <Text
                  style={styles.architectText}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  by{' '}
                  <Text style={styles.architectHandle}>
                    {channel.architectHandle}
                  </Text>
                </Text>
              </Pressable>

              <View style={styles.metaNoShrink}>
                <FormatBadge label={activeBadgeLabel} />
              </View>

              <Text
                style={styles.dropsCountText}
                numberOfLines={1}
              >
                {compactDropsLabel}
              </Text>

              {hasUrgencyPill && (
                <View style={styles.metaNoShrink}>
                  <FlashCountdownPill
                    channel={channel}
                    compact
                    onExpire={onCountdownExpire}
                  />
                </View>
              )}
            </View>

            <View style={styles.metaNoShrink}>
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
          </View>

          {showDropCounter && (
            <View
              style={[
                styles.dropCounterRow,
                isActiveStory && styles.dropCounterRowStory,
              ]}
              pointerEvents="none"
            >
              <View
                testID="home-drop-counter-pill"
                pointerEvents="none"
                style={styles.dropCounterPillOuter}
              >
                <GlassSurface
                  borderRadius={999}
                  intensity={24}
                  pointerEvents="none"
                  style={styles.dropCounterPill}
                >
                  <Text
                    testID="home-drop-counter-text"
                    style={styles.dropCounterText}
                  >
                    {safeDropIndex + 1}/{totalDrops}
                  </Text>
                </GlassSurface>
              </View>
            </View>
          )}
        </Animated.View>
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
    marginTop: 8,
  },
  originPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 20,
    paddingHorizontal: 9,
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
    lineHeight: 14,
    color: COLORS.zincLight,
    letterSpacing: 0.2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    height: 28,
  },
  metaLeftGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
    gap: 6.5,
    overflow: 'hidden',
  },
  metaLeftGroupTight: {
    gap: 4.5,
  },
  metaNoShrink: {
    flexShrink: 0,
  },
  architectBtn: {
    flexShrink: 1,
    minWidth: 0,
  },
  architectText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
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
    gap: 3.5,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  formatPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
  dropsCountText: {
    flexShrink: 0,
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.zincLight,
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  dropCounterRow: {
    alignItems: 'flex-end',
    marginTop: 9,
  },
  dropCounterRowStory: {
    // 6px below metaRow + 3px Story segmented line + 9px clearance below line
    marginTop: 18,
  },
  dropCounterPillOuter: {
    alignSelf: 'flex-end',
  },
  dropCounterPill: {
    backgroundColor: 'rgba(9, 9, 11, 0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropCounterText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    lineHeight: 14,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
