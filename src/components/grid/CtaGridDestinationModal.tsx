import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useViewportDimensions } from '../../utils/webLayout';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  CtaChannel,
  DropItem,
  MediaPickerKind,
} from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { DropThumbnailContent } from '../common/DropThumbnailContent';
import { GlassSurface } from '../common/GlassSurface';
import { TuneInLoomButton } from '../common/RelationshipControls';
import { SmoothPressable } from '../common/SmoothPressable';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  LandscapeVideoIcon,
  LockIcon,
  MixedLayersIcon,
  PlayBadgeIcon,
  PlusIcon,
  ShareIcon,
  StoryFramesIcon,
  UsersIcon,
} from '../icons/LoomIcons';
import { copyTextToClipboard } from '../../utils/clipboard';
import {
  formatCompactCount,
  formatDurationMMSS,
  formatSparkCount,
} from '../../utils/format';
import {
  canCurrentUserDrop,
  getChannelDropAccess,
  getDropAccessRestrictionReason,
} from '../../utils/dropAccess';
import { isStoryDrop, resolveDropContent } from '../../utils/dropContent';
import {
  getClosedPillLabel,
  getLoomLimitState,
} from '../../utils/urgency';
import {
  CoolingNudgeCard,
  FlashCountdownPill,
  LivePulsePill,
  WindowClosedPill,
} from '../common/UrgencySurfaces';
import { triggerLightHaptic } from '../../utils/haptics';
import { HorizontalCatalogueRail } from '../discover/HorizontalCatalogueRail';

type FormatFilter =
  | 'all'
  | 'photos'
  | 'videos'
  | 'reels'
  | 'stories'
  | 'text';

const FORMAT_FILTER_OPTIONS: { id: FormatFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'photos', label: 'Photos' },
  { id: 'videos', label: 'Videos' },
  { id: 'reels', label: 'Reels' },
  { id: 'stories', label: 'Stories' },
  { id: 'text', label: 'Text' },
];

const FORMAT_FILTER_META: Record<
  Exclude<FormatFilter, 'all'>,
  { label: string; picker: MediaPickerKind | null }
> = {
  photos: { label: 'Photo', picker: 'photo' },
  videos: { label: 'Video', picker: 'video' },
  reels: { label: 'Reel', picker: 'reel' },
  stories: { label: 'Story', picker: 'story' },
  text: { label: 'Text', picker: null },
};

interface CtaGridDestinationModalProps {
  channel: CtaChannel | null;
  insets: EdgeInsets;
  sparkedMap: Record<string, boolean>;
  isHigherModalOpen: boolean;
  isDetailOpen: boolean;
  newDropPulse: number;
  isTunedIn: boolean;
  followedCreators: string[];
  currentUserHandle: string | null;
  closedLoomIds?: string[];
  onCountdownExpire?: () => void;
  onWindowClosedPress?: (channel: CtaChannel) => void;
  onCoolingDrop?: (channel: CtaChannel) => void;
  onCoolingShare?: (channel: CtaChannel) => void;
  onClose: () => void;
  onShareCta: (channel: CtaChannel) => void;
  onOpenDrop: (
    channel: CtaChannel,
    drop: DropItem,
    orderedDropIds: string[],
  ) => void;
  onRequestSpark: (channel: CtaChannel, dropId: string) => void;
  onRequestUpload: (channel: CtaChannel) => void;
  onRequestUploadWithPicker: (
    channel: CtaChannel,
    picker: MediaPickerKind | null,
  ) => void;
  onToggleTuneIn: (channel: CtaChannel) => void;
  onFollowToDrop: (channel: CtaChannel) => void;
  onOpenAccessInfo: (channel: CtaChannel) => void;
  onOpenCreatorProfile: (handle: string) => void;
  onQuickFollowCreator: (handle: string) => void;
}

const UPLOAD_LABEL_MAP: Record<string, string> = {
  'cta-vibe': '+ DROP YOUR VIBE',
  'cta-city': '+ DROP 10-SEC CITY VIEW',
  'cta-status': '+ DROP YOUR STATUS',
  'cta-workspace': '+ DROP YOUR WORKSPACE',
  'cta-opinion': '+ DROP YOUR OPINION',
};

function formatGridUploadLabel(channel: CtaChannel): string {
  const mapped = UPLOAD_LABEL_MAP[channel.id];
  if (mapped) return mapped;

  const upper = channel.title.trim().toUpperCase();
  if (upper.startsWith('+ ')) return upper;
  if (upper.startsWith('DROP ') || upper.startsWith('SHARE ')) {
    return `+ ${upper}`;
  }
  if (upper.startsWith('SHOW YOUR ')) {
    return `+ DROP YOUR ${upper.slice('SHOW YOUR '.length)}`;
  }
  return `+ DROP YOUR ${upper}`;
}

interface GridDropTileProps {
  drop: DropItem;
  channelTitle: string;
  tileWidth: number;
  isSparked: boolean;
  onPress: (drop: DropItem) => void;
}

const GridDropTile: React.FC<GridDropTileProps> = React.memo(
  ({ drop, channelTitle, tileWidth, isSparked, onPress }) => {
    const liveSparks = drop.sparks + (isSparked ? 1 : 0);
    const resolvedDrop = resolveDropContent(drop);
    const isReelTile = resolvedDrop.mediaType === 'reel';
    const isVideoTile = resolvedDrop.mediaType === 'video';
    const isStoryTile =
      isStoryDrop(drop) && resolvedDrop.storyFrames.length > 0;
    const isPhotoTile = resolvedDrop.mediaType === 'photo';
    const formattedDuration = formatDurationMMSS(resolvedDrop.durationSec);

    return (
      <SmoothPressable
        onPress={() => {
          triggerLightHaptic();
          onPress(drop);
        }}
        containerStyle={{ width: tileWidth }}
        style={[styles.gridTile, { width: tileWidth }]}
        accessibilityRole="button"
        accessibilityLabel={`Open drop by ${drop.author.handle}`}
      >
        <DropThumbnailContent
          drop={drop}
          variant="grid"
          reelBadgePosition="none"
          showTextNoteBadge
          fallbackTitle={channelTitle}
        />

        {/* Distinct top-right VIDEO tag on Landscape Video tiles */}
        {isVideoTile && (
          <View style={styles.gridVideoTagPill} pointerEvents="none">
            <LandscapeVideoIcon size={10} color={COLORS.coralGlow} />
            <Text style={styles.gridVideoTagText}>VIDEO</Text>
          </View>
        )}

        {/* Distinct top-right stacked-frames count pill on Story tiles */}
        {isStoryTile && (
          <View style={styles.gridStoryTagPill} pointerEvents="none">
            <StoryFramesIcon size={10.5} color={COLORS.coralGlow} />
            <Text style={styles.gridStoryTagText}>
              {resolvedDrop.storyFrames.length}
            </Text>
          </View>
        )}

        {/* Subtle frosted Play icon overlay on Video / Reel tiles */}
        {(isReelTile || isVideoTile) && (
          <View style={styles.reelPlayCenter} pointerEvents="none">
            <View style={styles.reelPlayCircle}>
              <PlayBadgeIcon size={13} color={COLORS.white} />
            </View>
          </View>
        )}

        {/* Bottom metadata overlay */}
        <View style={styles.tileFooter} pointerEvents="none">
          {isVideoTile && (
            <View style={styles.videoDurationPill}>
              <PlayBadgeIcon size={8.5} color={COLORS.coralGlow} />
              <Text style={styles.reelDurationText}>{formattedDuration}</Text>
            </View>
          )}

          {isReelTile && (
            <View style={styles.reelDurationPill}>
              <PlayBadgeIcon size={8.5} color={COLORS.coralGlow} />
              <Text style={styles.reelDurationText}>{formattedDuration}</Text>
            </View>
          )}

          <View style={styles.tileMetaRow}>
            <View style={styles.tileAuthorCol}>
              <Text style={styles.tileAuthorText} numberOfLines={1}>
                {drop.author.handle}
              </Text>
              {isPhotoTile && (
                <Text style={styles.tileCityText} numberOfLines={1}>
                  {drop.author.city}
                </Text>
              )}
            </View>

            <View style={styles.tileSparkBadge}>
              <Text
                style={[
                  styles.tileSparkBolt,
                  isSparked && styles.tileSparkBoltActive,
                ]}
              >
                ⚡
              </Text>
              <Text
                style={[
                  styles.tileSparkCount,
                  isSparked && styles.tileSparkCountActive,
                ]}
              >
                {formatCompactCount(liveSparks)}
              </Text>
            </View>
          </View>
        </View>
      </SmoothPressable>
    );
  },
);

export const CtaGridDestinationModal: React.FC<CtaGridDestinationModalProps> =
  React.memo(({
    channel: propChannel,
    insets,
    sparkedMap,
    isHigherModalOpen,
    isDetailOpen,
    newDropPulse,
    isTunedIn,
    followedCreators,
    currentUserHandle,
    closedLoomIds,
    onCountdownExpire,
    onWindowClosedPress,
    onCoolingDrop,
    onCoolingShare,
    onClose,
    onShareCta,
    onOpenDrop,
    onRequestSpark,
    onRequestUpload,
    onRequestUploadWithPicker,
    onToggleTuneIn,
    onFollowToDrop,
    onOpenAccessInfo,
    onOpenCreatorProfile,
    onQuickFollowCreator,
  }) => {
    const { width } = useViewportDimensions();

    const [sortByTop, setSortByTop] = useState(true);
    const [formatFilter, setFormatFilter] = useState<FormatFilter>('all');
    const [nearMeOnly, setNearMeOnly] = useState(false);
    const [measuredGridWidth, setMeasuredGridWidth] = useState(0);
    const [idCopied, setIdCopied] = useState(false);

    const gridScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const prevChannelIdRef = useRef<string | null>(null);
    const prevPulseRef = useRef<number>(newDropPulse);
    const cachedChannelRef = useRef<CtaChannel | null>(null);
    if (propChannel) {
      cachedChannelRef.current = propChannel;
    }
    const channel = propChannel ?? cachedChannelRef.current;

    const edgeSwipeX = useSharedValue(0);
    const gridContentOpacity = useSharedValue(1);

    const visible = propChannel !== null;

    // Reset internal state cleanly when opening a new channel
    useEffect(() => {
      if (copyResetTimerRef.current) {
        clearTimeout(copyResetTimerRef.current);
        copyResetTimerRef.current = null;
      }
      setIdCopied(false);

      if (visible && propChannel) {
        if (prevChannelIdRef.current !== propChannel.id) {
          prevChannelIdRef.current = propChannel.id;
          setSortByTop(true);
          setFormatFilter('all');
          setNearMeOnly(false);
        }
        edgeSwipeX.value = 0;
      } else {
        prevChannelIdRef.current = null;
      }
    }, [edgeSwipeX, propChannel, visible]);

    useEffect(() => {
      return () => {
        if (copyResetTimerRef.current) {
          clearTimeout(copyResetTimerRef.current);
          copyResetTimerRef.current = null;
        }
      };
    }, []);

    // Show the newly published Drop at the top right after publishing inside Grid
    useEffect(() => {
      if (newDropPulse !== prevPulseRef.current) {
        prevPulseRef.current = newDropPulse;
        if (visible) {
          setSortByTop(false);
          setFormatFilter('all');
          setNearMeOnly(false);
          requestAnimationFrame(() => {
            gridScrollRef.current?.scrollTo({ y: 0, animated: true });
          });
        }
      }
    }, [newDropPulse, visible]);

    // Subtle crossfade when filter or sort mode updates
    useEffect(() => {
      if (!visible) return;
      gridContentOpacity.value = 0.6;
      gridContentOpacity.value = withTiming(1, {
        duration: 180,
        easing: Easing.out(Easing.quad),
      });
    }, [formatFilter, gridContentOpacity, nearMeOnly, sortByTop, visible]);

    // iOS left-edge swipe right gesture to dismiss back to Home Feed
    const edgeSwipeGesture = Gesture.Pan()
      .enabled(visible && !isHigherModalOpen && !isDetailOpen)
      .activeOffsetX([12, 12])
      .failOffsetY([-18, 18])
      .onUpdate((e) => {
        if (e.translationX > 0) {
          edgeSwipeX.value = e.translationX;
        }
      })
      .onEnd((e) => {
        if (edgeSwipeX.value > 80 || (edgeSwipeX.value > 20 && e.velocityX > 450)) {
          edgeSwipeX.value = withTiming(width, { duration: 180 }, (finished) => {
            if (finished) runOnJS(onClose)();
          });
        } else {
          edgeSwipeX.value = withSpring(0, { damping: 22, stiffness: 260 });
        }
      });

    const modalAnimStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: edgeSwipeX.value }],
    }));

    const gridFadeStyle = useAnimatedStyle(() => ({
      opacity: gridContentOpacity.value,
    }));

    const displayedDrops = useMemo(() => {
      if (!channel) return [];
      let list = [...channel.drops];

      if (formatFilter !== 'all') {
        list = list.filter((d) => {
          // Story Drops are recognised by media type OR by their frame list, so
          // they can never be silently dropped from the Stories tab.
          if (formatFilter === 'stories') return isStoryDrop(d);
          if (isStoryDrop(d)) return false;
          const res = resolveDropContent(d);
          if (formatFilter === 'photos') return res.mediaType === 'photo';
          if (formatFilter === 'videos') return res.mediaType === 'video';
          if (formatFilter === 'reels') return res.mediaType === 'reel';
          return !res.mediaType || Boolean(res.bodyText);
        });
      }

      if (nearMeOnly) {
        list = list.filter((d) => d.author.city.toLowerCase().includes('dhaka'));
      }

      if (sortByTop) {
        list.sort((a, b) => {
          const sparksA = a.sparks + (sparkedMap[a.id] ? 1 : 0);
          const sparksB = b.sparks + (sparkedMap[b.id] ? 1 : 0);
          return sparksB - sparksA;
        });
      }

      return list;
    }, [channel, formatFilter, nearMeOnly, sortByTop, sparkedMap]);

    const activeFormatMeta =
      formatFilter === 'all' ? null : FORMAT_FILTER_META[formatFilter];

    const isCompactWidth = width < 375;
    const effectiveGridWidth =
      measuredGridWidth > 0 ? measuredGridWidth : Math.max(200, width - 28);
    const tileWidth = Math.max(120, Math.floor((effectiveGridWidth - 10) / 2));

    return (
      <SmoothTransitionOverlay
        visible={visible}
        variant="push"
        zIndex={70}
        isHigherModalOpen={isHigherModalOpen || isDetailOpen}
        onClose={onClose}
      >
        {({ requestClose }) => {
          if (!channel) return null;
          const dropAccess = getChannelDropAccess(channel);
          const eligibility = getDropAccessRestrictionReason(
            channel,
            currentUserHandle,
            followedCreators,
          );
          const limitState = getLoomLimitState(channel);
          const isWindowClosed =
            limitState.isClosed ||
            closedLoomIds?.includes(channel.id) === true;
          const isArchitect = channel.architectHandle === currentUserHandle;
          const canDrop = canCurrentUserDrop({
            channel,
            currentUserHandle,
            followedCreators,
            isClosed: isWindowClosed,
          });
          const dockPaddingBottom = Math.max(insets.bottom, 12) + 8;
          const pinnedDockHeight =
            (eligibility === 'invite_only' ? 76 : 84) + dockPaddingBottom;

          const joinCountLabel =
            channel.baseDropsCount >= 1000
              ? formatCompactCount(channel.baseDropsCount)
              : channel.baseDropsCount.toLocaleString('en-US');

          const uploadLabel = formatGridUploadLabel(channel);

          return (
            <Animated.View
              style={[styles.root, modalAnimStyle]}
              accessibilityLabel={`${channel.title} collection grid`}
            >
              {/* A. Sticky Top Navigation & Metadata Banner */}
              <View
                style={[
                  styles.stickyHeader,
                  { paddingTop: Math.max(insets.top, 10) + 6 },
                ]}
              >
                <View style={styles.navRow}>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      requestClose();
                    }}
                    style={styles.navCircleBtn}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Back to Home feed"
                  >
              <GlassSurface
                borderRadius={22}
                pointerEvents="none"
                style={styles.navCircleGlass}
              >
                <ArrowLeftIcon size={18} color={COLORS.white} />
              </GlassSurface>
            </Pressable>

            <Text style={styles.kickerText}>LOOM COLLECTION</Text>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onShareCta(channel);
              }}
              style={styles.navCircleBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Share CTA link"
            >
              <GlassSurface
                borderRadius={22}
                pointerEvents="none"
                style={styles.navCircleGlass}
              >
                <ShareIcon size={17} color={COLORS.white} />
              </GlassSurface>
            </Pressable>
          </View>

          <View style={styles.metaBanner}>

            <Text
              style={[
                styles.ctaTitle,
                isCompactWidth && styles.ctaTitleCompact,
              ]}
              numberOfLines={2}
            >
              {channel.title}
            </Text>

            {(channel.isFlash || channel.maxDrops != null || isArchitect) && (
              <View style={styles.urgencyPillsRow}>
                {(channel.isFlash || channel.maxDrops != null) && (
                  <FlashCountdownPill
                    channel={channel}
                    onExpire={onCountdownExpire}
                  />
                )}
                {isArchitect && (
                  <LivePulsePill status={channel.pulseStatus} compact />
                )}
              </View>
            )}

            {/* Subtle 2px capacity track — capped Looms only */}
            {channel.maxDrops != null && (
              <View
                style={styles.capacityTrack}
                accessibilityLabel={`${limitState.currentDropsCount} of ${channel.maxDrops} drops claimed`}
              >
                <View
                  style={[
                    styles.capacityFill,
                    {
                      width: `${Math.min(
                        100,
                        Math.max(
                          0,
                          (limitState.currentDropsCount / channel.maxDrops) * 100,
                        ),
                      )}%`,
                    },
                  ]}
                />
              </View>
            )}

            <View style={styles.metaActionRow}>
              <View style={styles.metaStatsRow}>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onOpenCreatorProfile(channel.architectHandle);
                  }}
                  style={({ pressed }) => [
                    styles.creditPill,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Open architect profile ${channel.architectHandle}`}
                >
                  <Text style={styles.creditText}>
                    by{' '}
                    <Text style={styles.creditHandle}>
                      {channel.architectHandle}
                    </Text>
                  </Text>
                </Pressable>

                <View style={styles.formatPill}>
                  <MixedLayersIcon size={11.5} color={COLORS.coralGlow} />
                  <Text style={styles.formatText}>OPEN FORMAT</Text>
                </View>

                {dropAccess !== 'everyone' && (
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      onOpenAccessInfo(channel);
                    }}
                    style={({ pressed }) => [
                      styles.accessContextPill,
                      pressed && styles.pressedSoft,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      dropAccess === 'followers'
                        ? 'Followers only drop access info'
                        : dropAccess === 'following'
                          ? 'People I follow drop access info'
                          : 'Invite only drop access info'
                    }
                  >
                    {dropAccess === 'followers' || dropAccess === 'following' ? (
                      <UsersIcon size={11} color={COLORS.zincLight} />
                    ) : (
                      <LockIcon size={10.5} color={COLORS.zincLight} />
                    )}
                    <Text style={styles.accessContextText}>
                      {dropAccess === 'followers'
                        ? 'Followers only'
                        : dropAccess === 'following'
                          ? 'People I follow'
                          : 'Invite only'}
                    </Text>
                  </Pressable>
                )}

                {channel.numericId ? (
                  <Pressable
                    testID="loom-room-id-pill"
                    onPress={async () => {
                      triggerLightHaptic();
                      await copyTextToClipboard(channel.numericId);
                      if (copyResetTimerRef.current) {
                        clearTimeout(copyResetTimerRef.current);
                      }
                      setIdCopied(true);
                      copyResetTimerRef.current = setTimeout(() => {
                        setIdCopied(false);
                        copyResetTimerRef.current = null;
                      }, 1500);
                    }}
                    style={({ pressed }) => [
                      styles.loomIdPill,
                      idCopied && styles.loomIdPillCopied,
                      pressed && styles.pressedSoft,
                    ]}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={
                      idCopied
                        ? 'Copied Loom ID'
                        : `Copy Loom ID ${channel.numericId}`
                    }
                  >
                    <Text
                      testID="loom-room-id-text"
                      style={[
                        styles.loomIdText,
                        idCopied && styles.loomIdTextCopied,
                      ]}
                      numberOfLines={1}
                    >
                      {idCopied ? 'Copied' : channel.numericId}
                    </Text>
                    {idCopied ? (
                      <CheckIcon size={11} color={COLORS.coralGlow} />
                    ) : (
                      <CopyIcon size={11} color={COLORS.zincMuted} />
                    )}
                  </Pressable>
                ) : null}

                <Text style={styles.countText}>
                  {formatCompactCount(channel.baseDropsCount)}{' '}
                  {channel.baseDropsCount === 1 ? 'Drop' : 'Drops'} ·{' '}
                  {channel.tunedInCount.toLocaleString('en-US')} Tuned In
                </Text>
              </View>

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

            {channel.instruction && (
              <Text style={styles.instructionText} numberOfLines={1}>
                {channel.instruction}
              </Text>
            )}
          </View>

          {/* Architect-only Cooling-Off Nudge — hidden from non-architect viewers */}
          {isArchitect && channel.pulseStatus === 'cooling' && (
            <View style={styles.coolingNudgeWrap}>
              <CoolingNudgeCard
                onDropReply={() => onCoolingDrop?.(channel)}
                onShare={() => onCoolingShare?.(channel)}
              />
            </View>
          )}

          {/* B. Sticky Sort & Filter Pill Bar */}
          <HorizontalCatalogueRail
            testID="collection-filter-rail"
            wheelScrollHorizontal
            contentContainerStyle={styles.filterStrip}
            accessibilityLabel="Filter drops in this Loom"
          >
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setSortByTop((v) => !v);
              }}
              style={({ pressed }) => [
                styles.filterPill,
                sortByTop && styles.filterPillActive,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: sortByTop }}
            >
              <Text
                style={[
                  styles.filterPillText,
                  sortByTop && styles.filterPillTextActive,
                ]}
                numberOfLines={1}
              >
                🔥 Top Sparked
              </Text>
            </Pressable>

            {FORMAT_FILTER_OPTIONS.map((opt) => {
              const isSelected = formatFilter === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    triggerLightHaptic();
                    setFormatFilter(opt.id);
                  }}
                  style={({ pressed }) => [
                    styles.filterPill,
                    isSelected && styles.filterPillActive,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      isSelected && styles.filterPillTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setNearMeOnly((v) => !v);
              }}
              style={({ pressed }) => [
                styles.filterPill,
                nearMeOnly && styles.filterPillActive,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: nearMeOnly }}
            >
              <Text
                style={[
                  styles.filterPillText,
                  nearMeOnly && styles.filterPillTextActive,
                ]}
                numberOfLines={1}
              >
                📍 Near Me / Dhaka
              </Text>
            </Pressable>
          </HorizontalCatalogueRail>
        </View>

        {/* C. 2-Column Responsive Visual Grid */}
        <ScrollView
          ref={gridScrollRef}
          style={styles.gridScroll}
          contentContainerStyle={[
            styles.gridScrollContent,
            { paddingBottom: pinnedDockHeight + 24 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {displayedDrops.length === 0 ? (
            <GlassSurface borderRadius={20} style={styles.emptyFilterCard}>
              <Text style={styles.emptyFilterTitle}>
                {activeFormatMeta
                  ? `No ${activeFormatMeta.label} drops in this Loom yet`
                  : 'No matching drops in this slice yet'}
              </Text>
              <Text style={styles.emptyFilterSub}>
                {activeFormatMeta
                  ? 'Be the first to answer this Loom in that format.'
                  : 'Clear your active filters or be the first to contribute here.'}
              </Text>
              {activeFormatMeta && canDrop && (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onRequestUploadWithPicker(
                      channel,
                      activeFormatMeta.picker,
                    );
                  }}
                  style={({ pressed }) => [
                    styles.resetFilterBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Be the first ${activeFormatMeta.label} drop`}
                >
                  <Text style={styles.resetFilterText}>
                    + Be the first {activeFormatMeta.label} drop
                  </Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setFormatFilter('all');
                  setNearMeOnly(false);
                }}
                style={({ pressed }) => [
                  styles.resetFilterBtn,
                  styles.resetFilterSecondary,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Reset filters"
              >
                <Text style={styles.resetFilterText}>Reset Filters</Text>
              </Pressable>
            </GlassSurface>
          ) : (
            <Animated.View
              testID="collection-drops-grid"
              onLayout={(e) => {
                const measured = Math.floor(e.nativeEvent.layout.width);
                if (measured > 0) {
                  setMeasuredGridWidth((prev) =>
                    prev === measured ? prev : measured,
                  );
                }
              }}
              style={[styles.gridWrap, gridFadeStyle]}
            >
              {displayedDrops.map((drop) => (
                <GridDropTile
                  key={drop.id}
                  drop={drop}
                  channelTitle={channel.title}
                  tileWidth={tileWidth}
                  isSparked={Boolean(sparkedMap[drop.id])}
                  onPress={(targetDrop) =>
                    // Use the live Loom drop order (same as the Home Feed) so the
                    // Collection Viewer opens at this exact Story with full swipe
                    // navigation — never a filtered/stale subset.
                    onOpenDrop(
                      channel,
                      targetDrop,
                      channel.drops.map((item) => item.id),
                    )
                  }
                />
              ))}

              {/* Section 3: Freshly Created 1-Drop Loom Placeholder Card */}
              {canDrop &&
                channel.drops.length === 1 &&
                displayedDrops.length === 1 && (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onRequestUpload(channel);
                  }}
                  style={({ pressed }) => [
                    styles.claimSpotTile,
                    { width: tileWidth },
                    pressed && styles.pressedTile,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Be Dropper #2 Claim your spot"
                >
                  <View style={styles.claimIconRing}>
                    <PlusIcon size={20} color={COLORS.coralGlow} />
                  </View>
                  <Text style={styles.claimTitle}>Be Dropper #2</Text>
                  <Text style={styles.claimSub}>Claim your spot</Text>
                </Pressable>
              )}
            </Animated.View>
          )}
        </ScrollView>

        {/* D. Pinned Bottom Quick Drop Dock */}
        <View style={styles.pinnedDockOuter} pointerEvents="box-none">
          <LinearGradient
            colors={[
              'rgba(9, 9, 11, 0)',
              'rgba(9, 9, 11, 0.86)',
              '#09090B',
            ]}
            locations={[0, 0.42, 1]}
            style={[
              styles.dockScrim,
              { height: pinnedDockHeight + 34 },
            ]}
            pointerEvents="none"
          />

          <View
            style={[styles.dockInner, { paddingBottom: dockPaddingBottom }]}
            pointerEvents="box-none"
          >
            {isWindowClosed ? (
              <WindowClosedPill
                label={getClosedPillLabel(channel)}
                onPress={() => onWindowClosedPress?.(channel)}
              />
            ) : canDrop ? (
              <>
                <SmoothPressable
                  onPress={() => {
                    triggerLightHaptic();
                    onRequestUpload(channel);
                  }}
                  containerStyle={{ width: '100%' }}
                  style={styles.uploadPillBtn}
                  accessibilityRole="button"
                  accessibilityLabel={uploadLabel}
                >
                  <Text
                    style={[
                      styles.uploadPillLabel,
                      isCompactWidth && styles.uploadPillLabelCompact,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                  >
                    {uploadLabel}
                  </Text>
                </SmoothPressable>

                <View pointerEvents="none">
                  <Text style={styles.dockHintText} numberOfLines={1}>
                    Join {joinCountLabel}{' '}
                    {channel.baseDropsCount === 1 ? 'dropper' : 'droppers'} ·
                    Takes 5 seconds
                  </Text>
                </View>
              </>
            ) : eligibility === 'followers_required' ? (
              <>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onFollowToDrop(channel);
                  }}
                  style={({ pressed }) => [
                    styles.followToDropPillBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Follow ${channel.architectHandle} to Drop`}
                >
                  <Text
                    style={[
                      styles.followToDropPillLabel,
                      isCompactWidth && styles.uploadPillLabelCompact,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                  >
                    Follow {channel.architectHandle} to Drop
                  </Text>
                </Pressable>

                <View pointerEvents="none">
                  <Text style={styles.dockHintText} numberOfLines={1}>
                    Followers of {channel.architectHandle} can add drops to this
                    Loom
                  </Text>
                </View>
              </>
            ) : (
              <GlassSurface borderRadius={20} style={styles.inviteDockCard}>
                <Pressable
                  testID="grid-invite-only-dock"
                  onPress={() => {
                    triggerLightHaptic();
                    onOpenAccessInfo(channel);
                  }}
                  style={({ pressed }) => [
                    styles.inviteDockInfoTap,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    dropAccess === 'following'
                      ? 'People architect follows drop access details'
                      : 'Invite-only drops details'
                  }
                >
                  <View style={styles.inviteLockCircle}>
                    <LockIcon size={14} color={COLORS.zincLight} />
                  </View>
                  <View style={styles.inviteTextCol}>
                    <Text style={styles.inviteDockTitle} numberOfLines={1}>
                      {dropAccess === 'following'
                        ? `People ${channel.architectHandle} follows`
                        : 'Invite-only drops'}
                    </Text>
                    <Text style={styles.inviteDockSub} numberOfLines={1}>
                      {dropAccess === 'following'
                        ? 'Restricted dropping · Public to watch'
                        : 'See selected droppers · Public to watch'}
                    </Text>
                  </View>
                </Pressable>

                <TuneInLoomButton
                  isTunedIn={isTunedIn}
                  onPress={() => onToggleTuneIn(channel)}
                  accessibilityLabel={
                    isTunedIn
                      ? `Tuned in to ${channel.title}`
                      : `Tune in to ${channel.title}`
                  }
                />
              </GlassSurface>
            )}
          </View>
        </View>

        {/* iOS Left-Edge Swipe Dismiss Strip (isolated below sticky filter bar) */}
        {Platform.OS !== 'web' && (
          <GestureDetector gesture={edgeSwipeGesture}>
            <View
              style={[
                styles.edgeDismissStrip,
                { top: Math.max(insets.top, 10) + 224 },
              ]}
            />
          </GestureDetector>
        )}
            </Animated.View>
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
  stickyHeader: {
    backgroundColor: 'rgba(9, 9, 11, 0.96)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.glassBorder,
    paddingBottom: 12,
    zIndex: 10,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  navCircleBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCircleGlass: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.glassSurfaceSheet,
  },
  kickerText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.5,
    color: COLORS.zincMuted,
  },
  metaBanner: {
    paddingHorizontal: 16,
    marginTop: 8,
    gap: 7,
  },
  urgencyPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
  },
  capacityTrack: {
    height: 2,
    width: '100%',
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
  },
  capacityFill: {
    height: 2,
    borderRadius: 1,
    backgroundColor: COLORS.coral,
  },
  coolingNudgeWrap: {
    paddingHorizontal: 16,
    marginTop: 6,
  },
  ctaTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: 0.35,
    color: COLORS.white,
  },
  ctaTitleCompact: {
    fontSize: 19,
    lineHeight: 24,
  },
  metaActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaStatsRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  creditPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  creditText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincLight,
  },
  creditHandle: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  formatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  formatText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  accessContextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  accessContextText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.zincLight,
  },
  loomIdPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  loomIdPillCopied: {
    backgroundColor: 'rgba(255, 79, 43, 0.12)',
    borderColor: 'rgba(255, 79, 43, 0.35)',
  },
  loomIdText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincMuted,
    fontVariant: ['tabular-nums'],
  },
  loomIdTextCopied: {
    fontFamily: FONTS.semiBold,
    color: COLORS.coralGlow,
  },
  countText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.zincLight,
  },
  instructionText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.zincMuted,
  },
  filterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    // Extra trailing room keeps the Stories / Text / Near Me pills fully reachable
    // on narrow screens instead of clipping at the scroll view's right edge.
    paddingRight: 24,
    paddingTop: 12,
    gap: 8,
  },
  filterPill: {
    flexShrink: 0,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: COLORS.coral,
    borderColor: COLORS.coral,
  },
  filterPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    color: COLORS.zincLight,
  },
  filterPillTextActive: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  gridScroll: {
    flex: 1,
  },
  gridScrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  gridWrap: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridTile: {
    height: 224,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#141418',
    justifyContent: 'flex-end',
  },
  reelPlayCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reelPlayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  tileFooter: {
    paddingHorizontal: 10,
    paddingBottom: 10,
    gap: 6,
  },
  reelDurationPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  videoDurationPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 43, 0.36)',
  },
  gridVideoTagPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 43, 0.36)',
  },
  gridVideoTagText: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    letterSpacing: 0.45,
    color: COLORS.white,
  },
  gridStoryTagPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  gridStoryTagText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  reelDurationText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  tileMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  tileAuthorCol: {
    flex: 1,
  },
  tileAuthorText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  tileCityText: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.zincLight,
  },
  tileSparkBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  tileSparkBolt: {
    fontSize: 10,
    color: COLORS.zincLight,
  },
  tileSparkBoltActive: {
    color: COLORS.coralGlow,
  },
  tileSparkCount: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  tileSparkCountActive: {
    color: COLORS.coralGlow,
  },
  claimSpotTile: {
    height: 224,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.coralBorder,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
  },
  claimIconRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 79, 43, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 14.5,
    color: COLORS.white,
    textAlign: 'center',
  },
  claimSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  emptyFilterCard: {
    marginTop: 22,
    padding: 22,
    alignItems: 'center',
    backgroundColor: COLORS.glassSurfaceSheet,
    borderColor: COLORS.glassBorder,
  },
  emptyFilterTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 16,
    color: COLORS.white,
    textAlign: 'center',
  },
  emptyFilterSub: {
    marginTop: 6,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  resetFilterBtn: {
    marginTop: 16,
    minHeight: 42,
    paddingHorizontal: 20,
    borderRadius: 21,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetFilterSecondary: {
    marginTop: 8,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  resetFilterText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  pinnedDockOuter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 25,
  },
  dockScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  dockInner: {
    paddingHorizontal: 16,
    paddingTop: 10,
    alignItems: 'center',
  },
  uploadPillBtn: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 8,
  },
  uploadPillLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    letterSpacing: 0.45,
    color: COLORS.white,
  },
  uploadPillLabelCompact: {
    fontSize: 13,
    letterSpacing: 0.3,
  },
  followToDropPillBtn: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  followToDropPillLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 14.5,
    color: COLORS.obsidian,
  },
  inviteDockCard: {
    width: '100%',
    minHeight: 62,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  inviteDockInfoTap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inviteLockCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  inviteDockTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  inviteDockSub: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.zincMuted,
  },
  dockHintText: {
    marginTop: 7,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincLight,
  },
  edgeDismissStrip: {
    position: 'absolute',
    left: 0,
    top: 150,
    bottom: 96,
    width: 24,
    zIndex: 35,
  },
  pressedTile: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
  },
  pressedSoft: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
