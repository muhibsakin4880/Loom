import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useViewportDimensions } from '../../utils/webLayout';
import { LinearGradient } from 'expo-linear-gradient';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  CtaChannel,
  DropItem,
  DropKind,
} from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { DropCanvasCard } from '../feed/DropCanvasCard';
import { GlassSurface } from '../common/GlassSurface';
import {
  VideoPlaybackSnapshot,
  VideoSyncSignal,
} from '../common/InteractiveVideoPlayer';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import {
  ArrowLeftIcon,
  CloseIcon,
  LockIcon,
  MixedLayersIcon,
  MoreHorizontalIcon,
  PlusIcon,
  ShareIcon,
  SparkIcon,
  ThreadIcon,
  TrashIcon,
} from '../icons/LoomIcons';
import { formatCompactCount } from '../../utils/format';
import { resolveDropContent } from '../../utils/dropContent';
import { getDropAccessRestrictionReason } from '../../utils/dropAccess';
import {
  getClosedPillLabel,
  getLoomLimitState,
} from '../../utils/urgency';
import { FlashCountdownPill } from '../common/UrgencySurfaces';
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics';

const FORMAT_TAGS: Record<DropKind, string> = {
  photo: 'PHOTO',
  video: 'VIDEO',
  reel: 'REEL',
  story: 'STORY',
  text_status: 'STATUS',
  story_text: 'STORY',
};

export interface CollectionViewerEntry {
  channel: CtaChannel;
  drops: DropItem[];
  initialIndex: number;
}

interface ProfileDropViewerModalProps {
  entry: CollectionViewerEntry | null;
  insets: EdgeInsets;
  sparkedMap: Record<string, boolean>;
  isMuted: boolean;
  followedCreators: string[];
  currentUserHandle: string | null;
  /** Higher-priority sheets/modals (Creator Profile, Quick Drop, auth…) pause Reels. */
  isPlaybackBlocked?: boolean;
  /** When false (Autoplay Off), Video/Reel/Story start paused on frame 1 until tapped. */
  autoplayEnabled?: boolean;
  onToggleMute: () => void;
  onClose: () => void;
  onRequestSpark: (channel: CtaChannel, dropId: string) => void;
  onShareDrop: (channel: CtaChannel, drop: DropItem) => void;
  onOpenCreatorProfile: (handle: string) => void;
  onQuickFollowCreator: (handle: string) => void;
  onOpenParentGrid: (channel: CtaChannel) => void;
  onDeleteDrop: (channel: CtaChannel, drop: DropItem) => void;
  closedLoomIds?: string[];
  onCountdownExpire?: () => void;
  onWindowClosedPress?: (channel: CtaChannel) => void;
  onRequestDrop: (channel: CtaChannel) => void;
  onFollowToDrop: (channel: CtaChannel) => void;
  onOpenAccessInfo: (channel: CtaChannel) => void;
  onOpenReadingView: (channel: CtaChannel, drop: DropItem) => void;
  onOpenMediaPreview: (drop: DropItem) => void;
  onOpenComments?: (channel: CtaChannel, drop: DropItem) => void;
  onOpenFullscreenVideo?: (
    channel: CtaChannel,
    drop: DropItem,
    snapshot: VideoPlaybackSnapshot,
  ) => void;
  videoSyncSignal?: VideoSyncSignal | null;
}

const DOCK_RESERVED_HEIGHT = 96;

export const ProfileDropViewerModal: React.FC<
  ProfileDropViewerModalProps
> = React.memo(({
  entry: propEntry,
  insets,
  sparkedMap,
  isMuted,
  followedCreators,
  currentUserHandle,
  isPlaybackBlocked = false,
  autoplayEnabled = true,
  onToggleMute,
  onClose,
  onRequestSpark,
  onShareDrop,
  onOpenCreatorProfile,
  onQuickFollowCreator,
  onOpenParentGrid,
  onDeleteDrop,
  closedLoomIds,
  onCountdownExpire,
  onWindowClosedPress,
  onRequestDrop,
  onFollowToDrop,
  onOpenAccessInfo,
  onOpenReadingView,
  onOpenMediaPreview,
  onOpenComments,
  onOpenFullscreenVideo,
  videoSyncSignal = null,
}) => {
  const { width: windowWidth, height: windowHeight } = useViewportDimensions();
  const [viewportHeight, setViewportHeight] = useState(windowHeight);
  const [activeIndex, setActiveIndex] = useState(propEntry?.initialIndex ?? 0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isScrubbingVideo, setIsScrubbingVideo] = useState(false);

  const draggingRef = useRef(false);
  const flatListRef = useRef<FlatList<DropItem>>(null);
  const cachedEntryRef = useRef<CollectionViewerEntry | null>(null);
  if (propEntry) {
    cachedEntryRef.current = propEntry;
  }
  const entry = propEntry ?? cachedEntryRef.current;

  const visible = propEntry !== null;

  const viewabilityConfig = useRef({
    viewAreaCoveragePercentThreshold: 80,
  });
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index?: number | null }> }) => {
      const first = viewableItems[0];
      if (first && typeof first.index === 'number') {
        setActiveIndex(first.index);
      }
    },
  );

  useEffect(() => {
    if (visible && propEntry) {
      setActiveIndex(propEntry.initialIndex ?? 0);
      setMenuOpen(false);
      setConfirmDelete(false);
      setIsScrubbingVideo(false);
    }
  }, [
    propEntry,
    propEntry?.channel.id,
    propEntry?.drops[0]?.id,
    propEntry?.initialIndex,
    visible,
  ]);

  const handleBackIntercept = useCallback(() => {
    if (confirmDelete) {
      setConfirmDelete(false);
      return true;
    }
    if (menuOpen) {
      setMenuOpen(false);
      return true;
    }
    return false;
  }, [confirmDelete, menuOpen]);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const measured = e.nativeEvent.layout.height;
    if (measured > 0) setViewportHeight(measured);
  }, []);

  const getItemLayout = useCallback(
    (_data: unknown, index: number) => ({
      length: viewportHeight,
      offset: viewportHeight * index,
      index,
    }),
    [viewportHeight],
  );

  const suppressTap = useCallback(() => draggingRef.current, []);

  const dismissMenu = useCallback(() => {
    setConfirmDelete(false);
    setMenuOpen(false);
  }, []);

  const activeDrop = entry?.drops[activeIndex] ?? entry?.drops[0] ?? null;
  const resolvedActiveDrop = activeDrop ? resolveDropContent(activeDrop) : null;
  const isActiveDropVideo = resolvedActiveDrop?.mediaType === 'video';
  const isActiveDropFeedPost =
    resolvedActiveDrop?.mediaType === 'photo' || isActiveDropVideo;
  const isActiveDropStory =
    resolvedActiveDrop?.mediaType === 'story' &&
    resolvedActiveDrop.storyFrames.length > 0;
  const isOwnDrop = Boolean(
    activeDrop && currentUserHandle && activeDrop.author.handle === currentUserHandle,
  );
  const isFollowingAuthor = Boolean(
    activeDrop && followedCreators.includes(activeDrop.author.handle),
  );
  const liveSparks = activeDrop
    ? activeDrop.sparks + (sparkedMap[activeDrop.id] ? 1 : 0)
    : 0;

  const dockContent = useMemo(() => {
    if (!activeDrop) return null;
    const resolved = resolveDropContent(activeDrop);
    return {
      handle: activeDrop.author.handle,
      city: activeDrop.author.city,
      timeAgo: activeDrop.timeAgo,
      format: resolved.badgeLabel ?? FORMAT_TAGS[activeDrop.kind],
      initials: activeDrop.author.initials,
      avatarColor: activeDrop.author.avatarColor,
    };
  }, [activeDrop]);

  const isCompactWidth = windowWidth < 375;

  return (
    <SmoothTransitionOverlay
      visible={visible}
      variant="push"
      zIndex={78}
      isHigherModalOpen={isPlaybackBlocked}
      onBackIntercept={handleBackIntercept}
      onClose={onClose}
    >
      {({ requestClose, isClosing }) => {
        if (!entry || !activeDrop || !dockContent) return null;
        const { channel, drops } = entry;
        const isWindowClosed =
          getLoomLimitState(channel).isClosed ||
          closedLoomIds?.includes(channel.id) === true;
        const eligibility = getDropAccessRestrictionReason(
          channel,
          currentUserHandle,
          followedCreators,
        );

        return (
          <View style={styles.root} pointerEvents="box-none">
            <View style={styles.fill} pointerEvents="box-none">
              <FlatList<DropItem>
                ref={flatListRef}
                key={`${channel.id}-${entry.drops.length}-${entry.initialIndex}-${Math.round(viewportHeight)}`}
                data={drops}
                keyExtractor={(item) => item.id}
                initialScrollIndex={entry.initialIndex}
                getItemLayout={getItemLayout}
                pagingEnabled
                decelerationRate="fast"
                initialNumToRender={3}
                maxToRenderPerBatch={3}
                windowSize={5}
                removeClippedSubviews={Platform.OS !== 'web'}
                showsVerticalScrollIndicator={false}
                onLayout={handleLayout}
                onViewableItemsChanged={onViewableItemsChanged.current}
                viewabilityConfig={viewabilityConfig.current}
                onScrollBeginDrag={() => {
                  draggingRef.current = true;
                }}
                onScrollEndDrag={() => {
                  requestAnimationFrame(() => {
                    draggingRef.current = false;
                  });
                }}
                onMomentumScrollEnd={() => {
                  draggingRef.current = false;
                }}
                scrollEnabled={!menuOpen && !isScrubbingVideo && !isClosing}
                extraData={{
                  activeIndex,
                  menuOpen,
                  isPlaybackBlocked,
                  autoplayEnabled,
                  isClosing,
                  isScrubbingVideo,
                  sparkedMap,
                  videoSyncSignal,
                }}
                renderItem={({ item, index }) => {
                  const itemSparked = Boolean(sparkedMap[item.id]);
                  const itemSparkCount = item.sparks + (itemSparked ? 1 : 0);
                  const itemMediaType = resolveDropContent(item).mediaType;
                  const isStandardFeedMedia =
                    itemMediaType === 'photo' || itemMediaType === 'video';
                  const slideCardWidth = isStandardFeedMedia
                    ? windowWidth
                    : windowWidth - 12;
                  return (
                    <View style={[styles.slideOuter, { height: viewportHeight }]}>
                      <View
                        testID={
                          isStandardFeedMedia
                            ? 'viewer-slide-frame-flush'
                            : 'viewer-slide-frame'
                        }
                        style={[
                          isStandardFeedMedia
                            ? styles.slideFrameFlush
                            : styles.slideFrame,
                          { width: slideCardWidth, height: viewportHeight },
                        ]}
                      >
                        <DropCanvasCard
                          drop={item}
                          width={slideCardWidth}
                          height={viewportHeight}
                          insets={insets}
                          navHeight={DOCK_RESERVED_HEIGHT}
                          isCollectionViewer
                          isSelectedSlide={index === activeIndex}
                          isActive={
                            index === activeIndex &&
                            !menuOpen &&
                            !isPlaybackBlocked &&
                            !isClosing
                          }
                          autoplayEnabled={autoplayEnabled}
                          isMuted={isMuted}
                          onToggleMute={onToggleMute}
                          shouldSuppressTap={suppressTap}
                          onScrubStateChange={setIsScrubbingVideo}
                          isAuthorFollowing={followedCreators.includes(item.author.handle)}
                          currentUserHandle={currentUserHandle}
                          sparkCount={itemSparkCount}
                          isSparked={itemSparked}
                          onToggleSpark={() => onRequestSpark(channel, item.id)}
                          onOpenDropMenu={() => {
                            triggerLightHaptic();
                            setMenuOpen(true);
                          }}
                          onOpenFullscreenVideo={
                            onOpenFullscreenVideo
                              ? (drop, snap) => onOpenFullscreenVideo(channel, drop, snap)
                              : undefined
                          }
                          videoSyncSignal={videoSyncSignal}
                    onOpenCreatorProfile={onOpenCreatorProfile}
                    onQuickFollowCreator={onQuickFollowCreator}
                    onOpenReadingView={(drop) => onOpenReadingView(channel, drop)}
                    onOpenMediaPreview={onOpenMediaPreview}
                    onOpenComments={
                      onOpenComments ? (drop) => onOpenComments(channel, drop) : undefined
                    }
                  />
                </View>
              </View>
            );
          }}
        />

        {/* Minimal Collection Header — Story segmented line lives inside StoryDropPlayer */}
        <View
          style={[
            styles.topChrome,
            { paddingTop: Math.max(insets.top, 10) + 6 },
          ]}
          pointerEvents="box-none"
        >
          <LinearGradient
            colors={[
              'rgba(9, 9, 11, 0.80)',
              'rgba(9, 9, 11, 0.22)',
              'rgba(9, 9, 11, 0)',
            ]}
            locations={[0, 0.58, 1]}
            style={[styles.topScrim, { height: Math.max(insets.top, 10) + 78 }]}
            pointerEvents="none"
          />

          <View style={styles.topRow} pointerEvents="box-none">
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                requestClose();
              }}
              style={styles.circleBtn}
              accessibilityRole="button"
              accessibilityLabel="Back to Loom collection grid"
            >
              <GlassSurface
                borderRadius={22}
                pointerEvents="none"
                style={styles.circleGlass}
              >
                <ArrowLeftIcon size={18} color={COLORS.white} />
              </GlassSurface>
            </Pressable>

            <GlassSurface
              borderRadius={999}
              style={styles.titlePill}
              pointerEvents="box-none"
            >
              <View style={styles.liveDot} pointerEvents="none" />
              <Text style={styles.titleText} numberOfLines={1}>
                {channel.title}
              </Text>
              <Text style={styles.counterText}>
                {activeIndex + 1} / {drops.length}
              </Text>
            </GlassSurface>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onShareDrop(channel, activeDrop);
              }}
              style={styles.circleBtn}
              accessibilityRole="button"
              accessibilityLabel="Share this Drop"
            >
              <GlassSurface
                borderRadius={22}
                pointerEvents="none"
                style={styles.circleGlass}
              >
                <ShareIcon size={17} color={COLORS.white} />
              </GlassSurface>
            </Pressable>
          </View>

          {(channel.isFlash || channel.maxDrops != null) && (
            <View
              style={[
                styles.viewerCountdownSlot,
                isActiveDropStory && styles.viewerCountdownSlotStory,
              ]}
              pointerEvents="none"
            >
              <FlashCountdownPill
                channel={channel}
                compact
                onExpire={onCountdownExpire}
              />
            </View>
          )}
        </View>

        {/* Compact focused micro-rail (Reels, Stories & text posts; Photos/Videos use inline Insta/FB action bar) */}
        {!isActiveDropFeedPost && (
          <View
            style={[
              styles.rail,
              { bottom: DOCK_RESERVED_HEIGHT + Math.max(insets.bottom, 12) + 22 },
            ]}
            pointerEvents="box-none"
          >
            <Pressable
              onPress={() => onRequestSpark(channel, activeDrop.id)}
              hitSlop={8}
              style={styles.railAction}
              accessibilityRole="button"
              accessibilityLabel={`Spark drop, ${liveSparks} sparks`}
            >
              <GlassSurface
                borderRadius={24}
                pointerEvents="none"
                style={[
                  styles.railGlass,
                  sparkedMap[activeDrop.id] && styles.railGlassActive,
                ]}
              >
                <SparkIcon
                  size={20}
                  color={sparkedMap[activeDrop.id] ? COLORS.coral : COLORS.white}
                  filled={Boolean(sparkedMap[activeDrop.id])}
                />
              </GlassSurface>
              <Text style={styles.railCount}>
                {formatCompactCount(liveSparks)}
              </Text>
            </Pressable>

            {onOpenComments && (
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onOpenComments(channel, activeDrop);
                }}
                hitSlop={8}
                style={styles.railAction}
                accessibilityRole="button"
                accessibilityLabel={`Open comments, ${activeDrop.comments?.length ?? 0} ${(activeDrop.comments?.length ?? 0) === 1 ? 'comment' : 'comments'}`}
              >
                <GlassSurface
                  borderRadius={24}
                  pointerEvents="none"
                  style={styles.railGlass}
                >
                  <View style={styles.railIconWithDot} pointerEvents="none">
                    <ThreadIcon size={19} color={COLORS.white} />
                  </View>
                </GlassSurface>
                <Text style={styles.railCount}>
                  {(activeDrop.comments?.length ?? 0) >= 1000
                    ? formatCompactCount(activeDrop.comments?.length ?? 0)
                    : String(activeDrop.comments?.length ?? 0)}
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setMenuOpen(true);
              }}
              hitSlop={8}
              style={styles.railAction}
              accessibilityRole="button"
              accessibilityLabel="Drop actions menu"
            >
              <GlassSurface
                borderRadius={24}
                pointerEvents="none"
                style={styles.railGlass}
              >
                <MoreHorizontalIcon size={19} color={COLORS.white} />
              </GlassSurface>
            </Pressable>
          </View>
        )}

        {/* Slim focused bottom dock — no Bottom Nav, no big Explore pill */}
        <View
          style={[
            styles.bottomDock,
            { paddingBottom: Math.max(insets.bottom, 12) + 10 },
          ]}
          pointerEvents="box-none"
        >
          <View style={styles.dockBar} pointerEvents="box-none">
            <View style={styles.contributor}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onOpenCreatorProfile(activeDrop.author.handle);
                }}
                style={styles.contributorTap}
                accessibilityRole="button"
                accessibilityLabel={`Open profile ${activeDrop.author.handle}`}
              >
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: dockContent.avatarColor },
                  ]}
                >
                  <Text style={styles.avatarText}>{dockContent.initials}</Text>
                </View>
                <View style={styles.contributorMeta}>
                  <Text style={styles.handleText} numberOfLines={1}>
                    {dockContent.handle}
                  </Text>
                  <Text style={styles.subMetaText} numberOfLines={1}>
                    {dockContent.city} · {dockContent.timeAgo} · {dockContent.format}
                  </Text>
                </View>
              </Pressable>

              {!isFollowingAuthor && (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onQuickFollowCreator(activeDrop.author.handle);
                  }}
                  hitSlop={6}
                  style={styles.followBadge}
                  accessibilityRole="button"
                  accessibilityLabel={`Follow ${activeDrop.author.handle}`}
                >
                  <PlusIcon size={10} color={COLORS.white} />
                </Pressable>
              )}
            </View>

            <View style={styles.dockActions}>
              {isWindowClosed ? (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onWindowClosedPress?.(channel);
                  }}
                  style={({ pressed }) => [
                    styles.addDropBtn,
                    styles.windowClosedDockBtn,
                    isCompactWidth && styles.dockPillCompact,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Window closed — browse the archive"
                >
                  <LockIcon size={12} color={COLORS.zincMuted} />
                  <Text
                    style={[
                      styles.windowClosedDockText,
                      getClosedPillLabel(channel).length > 18 &&
                        styles.windowClosedDockTextCompact,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.86}
                  >
                    {getClosedPillLabel(channel)}
                  </Text>
                </Pressable>
              ) : eligibility === 'eligible' ? (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onRequestDrop(channel);
                  }}
                  style={({ pressed }) => [
                    styles.addDropBtn,
                    isCompactWidth && styles.dockPillCompact,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Drop into ${channel.title}`}
                >
                  <Text style={styles.addDropText}>+ Drop</Text>
                </Pressable>
              ) : eligibility === 'followers_required' ? (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onFollowToDrop(channel);
                  }}
                  style={({ pressed }) => [
                    styles.followToDropBtn,
                    isCompactWidth && styles.dockPillCompact,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Follow ${channel.architectHandle} to Drop`}
                >
                  <Text style={styles.followToDropText} numberOfLines={1}>
                    Follow to Drop
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onOpenAccessInfo(channel);
                  }}
                  style={({ pressed }) => [
                    styles.inviteOnlyBtn,
                    isCompactWidth && styles.dockPillCompact,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Invite-only drops details"
                >
                  <LockIcon size={12} color={COLORS.zincLight} />
                  <Text style={styles.inviteOnlyText} numberOfLines={1}>
                    Invite only
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onOpenParentGrid(channel);
                }}
                style={({ pressed }) => [
                  styles.gridCircleBtn,
                  pressed && styles.pressedSoft,
                ]}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={`Open ${channel.title} Grid`}
              >
                <GlassSurface
                  borderRadius={19}
                  pointerEvents="none"
                  style={styles.gridCircleGlass}
                >
                  <MixedLayersIcon size={16} color={COLORS.white} />
                </GlassSurface>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Context menu */}
        {menuOpen && (
          <View style={styles.menuOverlay} pointerEvents="box-none">
            <Pressable style={styles.menuBackdrop} onPress={dismissMenu} />
            <View
              style={[
                styles.menuSheet,
                { paddingBottom: Math.max(insets.bottom, 16) + 12 },
              ]}
              pointerEvents="auto"
            >
              <View style={styles.menuHandle} />
              <View style={styles.menuHeader}>
                <Text style={styles.menuTitle} numberOfLines={1}>
                  {channel.title}
                </Text>
                <Pressable
                  onPress={dismissMenu}
                  style={styles.menuCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close menu"
                >
                  <CloseIcon size={18} color={COLORS.zincLight} />
                </Pressable>
              </View>

              {confirmDelete ? (
                <View style={styles.confirmCard}>
                  <Text style={styles.confirmTitle}>Delete this Drop?</Text>
                  <Text style={styles.confirmSub}>
                    It will be removed from {channel.title} and live counts will
                    update everywhere.
                  </Text>
                  <View style={styles.confirmActions}>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setConfirmDelete(false);
                      }}
                      style={({ pressed }) => [
                        styles.cancelBtn,
                        pressed && styles.pressedSoft,
                      ]}
                    >
                      <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerMediumHaptic();
                        dismissMenu();
                        onDeleteDrop(channel, activeDrop);
                      }}
                      style={({ pressed }) => [
                        styles.deleteConfirmBtn,
                        pressed && styles.pressedSoft,
                      ]}
                    >
                      <Text style={styles.deleteConfirmText}>Delete Drop</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.menuActions}>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      dismissMenu();
                      onOpenParentGrid(channel);
                    }}
                    style={({ pressed }) => [
                      styles.menuRow,
                      styles.menuRowPrimary,
                      pressed && styles.pressedSoft,
                    ]}
                  >
                    <MixedLayersIcon size={16} color={COLORS.coralGlow} />
                    <Text style={styles.menuRowText}>Open Collection Grid</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      dismissMenu();
                      onShareDrop(channel, activeDrop);
                    }}
                    style={({ pressed }) => [
                      styles.menuRow,
                      pressed && styles.pressedSoft,
                    ]}
                  >
                    <ShareIcon size={16} color={COLORS.zincLight} />
                    <Text style={styles.menuRowText}>Share Drop Link</Text>
                  </Pressable>

                  {isOwnDrop && (
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setConfirmDelete(true);
                      }}
                      style={({ pressed }) => [
                        styles.menuRow,
                        styles.menuRowDanger,
                        pressed && styles.pressedSoft,
                      ]}
                    >
                      <TrashIcon size={16} color="#FF7B7B" />
                      <Text style={styles.menuDangerText}>Delete Drop</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          </View>
        )}
            </View>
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
  fill: {
    flex: 1,
  },
  slideOuter: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.obsidian,
  },
  slideFrame: {
    width: '100%',
    marginHorizontal: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
    backgroundColor: COLORS.obsidian,
  },
  slideFrameFlush: {
    width: '100%',
    marginHorizontal: 0,
    borderRadius: 0,
    borderWidth: 0,
    overflow: 'hidden',
    backgroundColor: COLORS.obsidian,
  },
  topChrome: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    zIndex: 25,
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  circleBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleGlass: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.74)',
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  titlePill: {
    flex: 1,
    maxWidth: 280,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(18, 18, 22, 0.74)',
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  viewerCountdownSlot: {
    alignItems: 'flex-start',
    marginTop: 10,
  },
  viewerCountdownSlotStory: {
    marginTop: 24,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.coral,
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 6,
  },
  titleText: {
    flexShrink: 1,
    fontFamily: FONTS.extraBold,
    fontSize: 11,
    letterSpacing: 0.7,
    color: COLORS.white,
  },
  counterText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.zincMuted,
  },
  rail: {
    position: 'absolute',
    right: 14,
    alignItems: 'center',
    gap: 14,
    zIndex: 26,
  },
  railAction: {
    alignItems: 'center',
    gap: 3,
  },
  railGlass: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.74)',
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  railGlassActive: {
    backgroundColor: 'rgba(255, 79, 43, 0.18)',
    borderColor: COLORS.coralBorder,
  },
  railIconWithDot: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentDot: {
    position: 'absolute',
    top: -1,
    right: -2,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: COLORS.coral,
  },
  railCount: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.white,
  },
  bottomDock: {
    position: 'absolute',
    bottom: 0,
    left: 12,
    right: 12,
    zIndex: 27,
  },
  dockBar: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  contributor: {
    position: 'relative',
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  contributorTap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  avatarText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.white,
  },
  followBadge: {
    position: 'absolute',
    left: 25,
    top: 25,
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.obsidian,
  },
  contributorMeta: {
    flex: 1,
    minWidth: 0,
  },
  handleText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  subMetaText: {
    marginTop: 2,
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.zincMuted,
  },
  dockActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addDropBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  windowClosedDockBtn: {
    flexDirection: 'row',
    gap: 7,
    backgroundColor: COLORS.glassMuted,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  windowClosedDockText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  windowClosedDockTextCompact: {
    fontSize: 10.5,
    letterSpacing: 0.1,
  },
  dockPillCompact: {
    paddingHorizontal: 11,
  },
  addDropText: {
    fontFamily: FONTS.extraBold,
    fontSize: 12.5,
    color: COLORS.white,
  },
  followToDropBtn: {
    height: 38,
    paddingHorizontal: 13,
    borderRadius: 19,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followToDropText: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: COLORS.obsidian,
  },
  inviteOnlyBtn: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  inviteOnlyText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.zincLight,
  },
  gridCircleBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridCircleGlass: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.76)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  menuOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 95,
  },
  menuBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  },
  menuSheet: {
    backgroundColor: 'rgba(18, 18, 22, 0.96)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  menuHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    marginBottom: 12,
  },
  menuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  menuTitle: {
    flex: 1,
    fontFamily: FONTS.extraBold,
    fontSize: 15.5,
    color: COLORS.white,
  },
  menuCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  menuActions: {
    gap: 10,
  },
  menuRow: {
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuRowPrimary: {
    backgroundColor: 'rgba(255, 79, 43, 0.12)',
    borderColor: COLORS.coralBorder,
  },
  menuRowDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.28)',
  },
  menuRowText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  menuDangerText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: '#FF7B7B',
  },
  confirmCard: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.28)',
    gap: 10,
  },
  confirmTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 16,
    color: COLORS.white,
  },
  confirmSub: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.zincMuted,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  deleteConfirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteConfirmText: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
});
