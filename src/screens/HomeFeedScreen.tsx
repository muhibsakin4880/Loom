import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  FlatList,
} from 'react-native';
import { useViewportDimensions } from '../utils/webLayout';
import * as Clipboard from 'expo-clipboard';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { getChannelsForTab } from '../data/mockFeed';
import { AppTab, CtaChannel, DropItem, FeedTab } from '../types/loom';
import { COLORS, FONTS } from '../theme/tokens';
import { DropCanvasCard } from '../components/feed/DropCanvasCard';
import { TopOverlayHeader } from '../components/feed/TopOverlayHeader';
import { RightMicroRail } from '../components/feed/RightMicroRail';
import { HeroCtaDock } from '../components/feed/HeroCtaDock';
import { ToastPayload } from '../components/feed/ToastBanner';
import { GlassSurface } from '../components/common/GlassSurface';
import {
  VideoPlaybackSnapshot,
  VideoSyncSignal,
} from '../components/common/InteractiveVideoPlayer';
import { SignalWaveIcon } from '../components/icons/LoomIcons';
import { canCurrentUserDrop } from '../utils/dropAccess';
import { resolveDropContent } from '../utils/dropContent';
import { triggerLightHaptic, triggerSelectionHaptic } from '../utils/haptics';
import { getLoomLimitState } from '../utils/urgency';

export interface ChannelFocusSignal {
  channelId: string;
  targetTab?: FeedTab;
  targetDropIndex?: number;
  ts: number;
}

interface HomeFeedScreenProps {
  insets: EdgeInsets;
  navHeight: number;
  isFocused: boolean;
  splashFinished: boolean;
  splashReplayKey?: number;
  activeAppTab: AppTab;
  channelsData: CtaChannel[];
  sparkedMap: Record<string, boolean>;
  followedCreators: string[];
  tunedInLoomIds: string[];
  currentUserHandle: string | null;
  closedLoomIds?: string[];
  onCountdownExpire?: () => void;
  isOverlayOpen: boolean;
  /** When false (Autoplay Off), Video/Reel/Story start paused on frame 1 until tapped. */
  autoplayEnabled?: boolean;
  /** Loom IDs hidden/muted by the user — filtered out of the Main Home Feed (`Weave`). */
  hiddenLoomIds?: string[];
  isMuted?: boolean;
  onToggleMute?: () => void;
  videoSyncSignal?: VideoSyncSignal | null;
  channelFocusSignal: ChannelFocusSignal | null;
  onRequestSpark: (channel: CtaChannel, dropId: string) => void;
  onRequestDrop: (channel: CtaChannel) => void;
  onRequestQuickDrop?: (channel: CtaChannel) => void;
  onToggleTuneIn: (channel: CtaChannel) => void;
  onQuickFollowCreator: (creatorHandle: string) => void;
  onOpenCreatorProfile: (creatorHandle: string) => void;
  onOpenReadingView: (channel: CtaChannel, drop: DropItem) => void;
  onOpenMediaPreview: (drop: DropItem) => void;
  onOpenComments: (channel: CtaChannel, drop: DropItem) => void;
  onOpenOwnVideoMenu?: (channel: CtaChannel, drop: DropItem) => void;
  onOpenFullscreenVideo?: (
    channel: CtaChannel,
    drop: DropItem,
    snapshot: VideoPlaybackSnapshot,
  ) => void;
  onShowToast: (toast: ToastPayload) => void;
}

interface VerticalCtaRowProps {
  channel: CtaChannel;
  feedTab: FeedTab;
  feedWidth: number;
  feedHeight: number;
  insets: EdgeInsets;
  isCurrentRow: boolean;
  isRowActive: boolean;
  rememberedDropIdx: number;
  isScrollEnabled: boolean;
  autoplayEnabled: boolean;
  isMuted: boolean;
  splashReplayKey: number;
  peekOffset: { value: number };
  followedCreators: string[];
  sparkedMap: Record<string, boolean>;
  currentUserHandle: string | null;
  videoSyncSignal: VideoSyncSignal | null;
  onToggleMute: () => void;
  onToggleSparkItem: (channel: CtaChannel, dropId: string) => void;
  onShareCta: () => void;
  onOpenOwnVideoMenu?: (channel: CtaChannel, drop: DropItem) => void;
  onOpenFullscreenVideo?: (
    channel: CtaChannel,
    drop: DropItem,
    snapshot: VideoPlaybackSnapshot,
  ) => void;
  onOpenCreatorProfile: (creatorHandle: string) => void;
  onQuickFollowCreator: (creatorHandle: string) => void;
  onOpenReadingView: (channel: CtaChannel, drop: DropItem) => void;
  onOpenMediaPreview: (drop: DropItem) => void;
  onOpenComments: (channel: CtaChannel, drop: DropItem) => void;
  onRegisterHorizontalRef: (
    channelId: string,
    ref: FlatList<DropItem> | null,
  ) => void;
  onHorizontalScrollOffset: (channelId: string, offsetX: number) => void;
  onHorizontalIndexCommit: (
    channelId: string,
    nextIdx: number,
    isUserInteraction: boolean,
  ) => void;
  shouldSuppressTap: () => boolean;
  onScrubStateChange: (isScrubbing: boolean) => void;
  onStoryFrameChange?: (dropId: string, frameIndex: number) => void;
}

function getDomScrollElement(
  list: unknown,
  host?: HTMLElement | null,
  testId?: string,
): HTMLElement | null {
  if (Platform.OS !== 'web') return null;
  if (list) {
    const candidate = list as { getScrollableNode?: () => unknown };
    const node = candidate.getScrollableNode?.();
    if (node && typeof (node as HTMLElement).scrollTop === 'number') {
      return node as HTMLElement;
    }
  }
  if (host && testId) {
    const found = host.querySelector(`[data-testid="${testId}"]`);
    if (found && typeof (found as HTMLElement).scrollTop === 'number') {
      return found as HTMLElement;
    }
  }
  return null;
}

function isInteractiveFeedControl(
  target: EventTarget | null,
  boundary?: HTMLElement | null,
): boolean {
  let node = target as HTMLElement | null;
  while (node && node !== boundary) {
    const testId = node.getAttribute?.('data-testid');
    if (
      testId === 'reel-tap-surface' ||
      testId === 'video-tap-surface' ||
      testId === 'story-tap-stage'
    ) {
      node = node.parentElement;
      continue;
    }
    if (testId === 'video-seek-bar') {
      return true;
    }
    const tag = node.tagName;
    if (
      tag === 'BUTTON' ||
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      tag === 'A'
    ) {
      return true;
    }
    const role = node.getAttribute?.('role');
    if (role === 'tab' || role === 'button' || role === 'slider' || role === 'adjustable') {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

const WEB_HIDE_SCROLLBAR_STYLE =
  Platform.OS === 'web'
    ? ({
        scrollbarWidth: 'none',
        msOverflowStyle: 'none',
      } as unknown as ViewStyle)
    : undefined;

const WEB_SNAP_ITEM_STYLE =
  Platform.OS === 'web'
    ? ({
        scrollSnapAlign: 'start',
        scrollSnapStop: 'always',
      } as unknown as ViewStyle)
    : undefined;

const VerticalCtaRow: React.FC<VerticalCtaRowProps> = React.memo(
  ({
    channel,
    feedTab,
    feedWidth,
    feedHeight,
    insets,
    isCurrentRow,
    isRowActive,
    rememberedDropIdx,
    isScrollEnabled,
    autoplayEnabled,
    isMuted,
    splashReplayKey,
    peekOffset,
    followedCreators,
    sparkedMap,
    currentUserHandle,
    videoSyncSignal,
    onToggleMute,
    onToggleSparkItem,
    onShareCta,
    onOpenOwnVideoMenu,
    onOpenFullscreenVideo,
    onOpenCreatorProfile,
    onQuickFollowCreator,
    onOpenReadingView,
    onOpenMediaPreview,
    onOpenComments,
    onRegisterHorizontalRef,
    onHorizontalScrollOffset,
    onHorizontalIndexCommit,
    shouldSuppressTap,
    onScrubStateChange,
    onStoryFrameChange,
  }) => {
    const listRef = useRef<FlatList<DropItem> | null>(null);
    const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const localDropIdxRef = useRef(rememberedDropIdx);

    localDropIdxRef.current = rememberedDropIdx;

    useEffect(() => {
      onRegisterHorizontalRef(channel.id, listRef.current);
      return () => {
        onRegisterHorizontalRef(channel.id, null);
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      };
    }, [channel.id, onRegisterHorizontalRef]);

    // Re-sync DOM scrollLeft cleanly whenever feedTab reorders channels or row activates
    useEffect(() => {
      const raf = requestAnimationFrame(() => {
        const clamped = Math.max(
          0,
          Math.min(channel.drops.length - 1, localDropIdxRef.current),
        );
        const targetOffset = clamped * feedWidth;
        listRef.current?.scrollToOffset({
          offset: targetOffset,
          animated: false,
        });
        onHorizontalScrollOffset(channel.id, targetOffset);
      });
      return () => cancelAnimationFrame(raf);
    }, [
      channel.drops.length,
      channel.id,
      feedTab,
      feedWidth,
      isCurrentRow,
      onHorizontalScrollOffset,
    ]);

    const peekStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: isCurrentRow ? peekOffset.value : 0 }],
    }));

    const isCurrentRowRef = useRef(isCurrentRow);
    isCurrentRowRef.current = isCurrentRow;

    const handleScroll = useCallback(
      (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (!isCurrentRowRef.current) return;
        const offsetX = e.nativeEvent.contentOffset.x;
        onHorizontalScrollOffset(channel.id, offsetX);

        const safeW = Math.max(1, feedWidth);
        const maxIdx = Math.max(0, channel.drops.length - 1);
        const nextIdx = Math.max(0, Math.min(maxIdx, Math.round(offsetX / safeW)));

        if (nextIdx !== localDropIdxRef.current) {
          onHorizontalIndexCommit(channel.id, nextIdx, true);
        }

        if (Platform.OS === 'web') {
          if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
          settleTimerRef.current = setTimeout(() => {
            if (!isCurrentRowRef.current) return;
            const finalIdx = Math.max(
              0,
              Math.min(maxIdx, Math.round(offsetX / safeW)),
            );
            onHorizontalIndexCommit(channel.id, finalIdx, finalIdx !== 0);
          }, 110);
        }
      },
      [
        channel.drops.length,
        channel.id,
        feedWidth,
        onHorizontalIndexCommit,
        onHorizontalScrollOffset,
      ],
    );

    const handleMomentumEnd = useCallback(
      (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (!isCurrentRowRef.current) return;
        const safeW = Math.max(1, feedWidth);
        const maxIdx = Math.max(0, channel.drops.length - 1);
        const idx = Math.max(
          0,
          Math.min(maxIdx, Math.round(e.nativeEvent.contentOffset.x / safeW)),
        );
        onHorizontalIndexCommit(channel.id, idx, idx !== localDropIdxRef.current);
      },
      [channel.drops.length, channel.id, feedWidth, onHorizontalIndexCommit],
    );

    const safeInitialIdx = Math.max(
      0,
      Math.min(channel.drops.length - 1, rememberedDropIdx),
    );

    return (
      <Animated.View
        style={[
          styles.ctaRowPage,
          { width: feedWidth, height: feedHeight },
          WEB_SNAP_ITEM_STYLE,
          peekStyle,
        ]}
      >
        <FlatList
          ref={listRef}
          testID={`horizontal-feed-scroller-${channel.id}`}
          data={channel.drops}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          snapToInterval={feedWidth}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          nestedScrollEnabled
          directionalLockEnabled
          scrollEnabled={isScrollEnabled}
          showsHorizontalScrollIndicator={false}
          bounces
          overScrollMode="never"
          scrollEventThrottle={16}
          initialScrollIndex={safeInitialIdx}
          initialNumToRender={12}
          windowSize={11}
          maxToRenderPerBatch={12}
          removeClippedSubviews={false}
          style={[{ width: feedWidth, height: feedHeight }, WEB_HIDE_SCROLLBAR_STYLE]}
          getItemLayout={(_, index) => ({
            length: feedWidth,
            offset: feedWidth * index,
            index,
          })}
          onScroll={handleScroll}
          onMomentumScrollEnd={handleMomentumEnd}
          onScrollEndDrag={handleMomentumEnd}
          extraData={{
            feedTab,
            rememberedDropIdx,
            isRowActive,
            isScrollEnabled,
            autoplayEnabled,
            isMuted,
            sparkedMap,
            videoSyncSignal,
          }}
          renderItem={({ item, index }) => {
            const isItemSparked = Boolean(sparkedMap[item.id]);
            const itemSparkCount = item.sparks + (isItemSparked ? 1 : 0);

            return (
              <View
                style={[
                  styles.dropCellPage,
                  { width: feedWidth, height: feedHeight },
                  WEB_SNAP_ITEM_STYLE,
                ]}
              >
                <DropCanvasCard
                  drop={item}
                  width={feedWidth}
                  height={feedHeight}
                  insets={insets}
                  navHeight={0}
                  hasOriginBadge={feedTab === 'tuned_in'}
                  isSelectedSlide={isCurrentRow && index === rememberedDropIdx}
                  isActive={isRowActive && index === rememberedDropIdx}
                  autoplayEnabled={autoplayEnabled}
                  isMuted={isMuted}
                  onToggleMute={onToggleMute}
                  shouldSuppressTap={shouldSuppressTap}
                  onScrubStateChange={onScrubStateChange}
                  splashReplayKey={splashReplayKey}
                  isAuthorFollowing={followedCreators.includes(item.author.handle)}
                  currentUserHandle={currentUserHandle}
                  sparkCount={itemSparkCount}
                  isSparked={isItemSparked}
                  onToggleSpark={() => onToggleSparkItem(channel, item.id)}
                  onShareDropOrCta={onShareCta}
                  onOpenDropMenu={
                    onOpenOwnVideoMenu
                      ? () => onOpenOwnVideoMenu(channel, item)
                      : undefined
                  }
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
                  onOpenComments={(drop) => onOpenComments(channel, drop)}
                  onStoryFrameChange={onStoryFrameChange}
                />
              </View>
            );
          }}
        />
      </Animated.View>
    );
  },
);

export const HomeFeedScreen: React.FC<HomeFeedScreenProps> = React.memo(({
  insets,
  navHeight,
  isFocused,
  splashFinished,
  splashReplayKey = 0,
  channelsData,
  sparkedMap,
  followedCreators,
  tunedInLoomIds,
  currentUserHandle,
  closedLoomIds,
  onCountdownExpire,
  isOverlayOpen,
  autoplayEnabled = true,
  hiddenLoomIds = [],
  isMuted: controlledMuted,
  onToggleMute: onToggleControlledMute,
  videoSyncSignal = null,
  channelFocusSignal,
  onRequestSpark,
  onRequestDrop,
  onRequestQuickDrop,
  onToggleTuneIn,
  onQuickFollowCreator,
  onOpenCreatorProfile,
  onOpenReadingView,
  onOpenMediaPreview,
  onOpenComments,
  onOpenOwnVideoMenu,
  onOpenFullscreenVideo,
  onShowToast,
}) => {
  const { width: winWidth, height: winHeight } = useViewportDimensions();
  const [measuredViewport, setMeasuredViewport] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const feedWidth = measuredViewport?.width ?? winWidth;
  const feedHeight =
    measuredViewport?.height ?? Math.max(320, winHeight - navHeight);

  const [feedTab, setFeedTab] = useState<FeedTab>('trending');
  const channels = useMemo(() => {
    const base = getChannelsForTab(
      feedTab,
      channelsData,
      tunedInLoomIds,
      followedCreators,
    );
    if (feedTab === 'trending' && hiddenLoomIds.length > 0) {
      const hiddenSet = new Set(hiddenLoomIds);
      const visible = base.filter((ch) => !hiddenSet.has(ch.id));
      return visible;
    }
    return base;
  }, [channelsData, feedTab, followedCreators, hiddenLoomIds, tunedInLoomIds]);

  const [activeCtaIdx, setActiveCtaIdx] = useState(0);

  useEffect(() => {
    if (channels.length === 0) {
      if (activeCtaIdx !== 0) setActiveCtaIdx(0);
    } else if (activeCtaIdx >= channels.length) {
      setActiveCtaIdx(channels.length - 1);
    }
  }, [activeCtaIdx, channels.length]);
  const [dropIndicesByCta, setDropIndicesByCta] = useState<Record<string, number>>(
    {},
  );
  const [internalMuted, setInternalMuted] = useState(true);
  const isMuted =
    controlledMuted !== undefined ? controlledMuted : internalMuted;
  const [isScrubbingVideo, setIsScrubbingVideo] = useState(false);
  const [activeStoryFrame, setActiveStoryFrame] = useState<{
    dropId: string;
    frameIndex: number;
  } | null>(null);

  const handleStoryFrameChange = useCallback(
    (dropId: string, frameIndex: number) => {
      setActiveStoryFrame((prev) =>
        prev && prev.dropId === dropId && prev.frameIndex === frameIndex
          ? prev
          : { dropId, frameIndex },
      );
    },
    [],
  );

  const isFeedInteractive =
    isFocused && splashFinished && !isOverlayOpen && channels.length > 0;

  const activeChannel: CtaChannel | null =
    channels[activeCtaIdx] ?? channels[0] ?? null;
  const activeDropIdx = activeChannel
    ? dropIndicesByCta[activeChannel.id] ?? 0
    : 0;
  const activeDrop: DropItem | null = activeChannel
    ? activeChannel.drops[activeDropIdx] ?? activeChannel.drops[0] ?? null
    : null;

  const viewportRef = useRef<React.ComponentRef<typeof View>>(null);
  const verticalListRef = useRef<FlatList<CtaChannel>>(null);
  const horizontalListRefs = useRef<Record<string, FlatList<DropItem> | null>>({});
  const horizontalScrollXRef = useRef<Record<string, number>>({});
  const verticalScrollYRef = useRef(0);

  const activeCtaIdxRef = useRef(activeCtaIdx);
  const activeDropIdxRef = useRef(activeDropIdx);
  const activeChannelRef = useRef(activeChannel);
  const channelsRef = useRef(channels);
  const feedWidthRef = useRef(feedWidth);
  const feedHeightRef = useRef(feedHeight);
  const isFeedInteractiveRef = useRef(isFeedInteractive);

  activeCtaIdxRef.current = activeCtaIdx;
  activeDropIdxRef.current = activeDropIdx;
  activeChannelRef.current = activeChannel;
  channelsRef.current = channels;
  feedWidthRef.current = feedWidth;
  feedHeightRef.current = feedHeight;
  isFeedInteractiveRef.current = isFeedInteractive;

  const hasRunPeekRef = useRef(false);
  const lastDragAtRef = useRef(0);
  const wheelLockUntilRef = useRef(0);
  const verticalSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapRestoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFocusRef = useRef<ChannelFocusSignal | null>(null);

  const feedFade = useSharedValue(1);
  const peekOffset = useSharedValue(0);

  const shouldSuppressTap = useCallback(
    () => Date.now() - lastDragAtRef.current < 280,
    [],
  );

  const handleViewportLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    const h = Math.round(e.nativeEvent.layout.height);
    if (w > 0 && h > 0) {
      setMeasuredViewport((prev) =>
        prev?.width === w && prev?.height === h ? prev : { width: w, height: h },
      );
    }
  }, []);

  const temporarilyPauseWebSnap = useCallback((el: HTMLElement | null, ms = 360) => {
    if (!el || Platform.OS !== 'web') return;
    el.style.scrollSnapType = 'none';
    if (snapRestoreTimerRef.current) clearTimeout(snapRestoreTimerRef.current);
    snapRestoreTimerRef.current = setTimeout(() => {
      el.style.scrollSnapType = '';
    }, ms);
  }, []);

  const scrollToChannelIndex = useCallback(
    (targetIdx: number, animated: boolean) => {
      const clamped = Math.max(
        0,
        Math.min(channelsRef.current.length - 1, targetIdx),
      );
      const offset = clamped * feedHeightRef.current;

      if (Platform.OS === 'web' && animated) {
        const domHost = viewportRef.current as unknown as HTMLElement | null;
        temporarilyPauseWebSnap(
          getDomScrollElement(
            verticalListRef.current,
            domHost,
            'vertical-feed-scroller',
          ),
          360,
        );
      }

      verticalListRef.current?.scrollToOffset({ offset, animated });
      verticalScrollYRef.current = offset;

      if (clamped !== activeCtaIdxRef.current) {
        activeCtaIdxRef.current = clamped;
        setActiveCtaIdx(clamped);
        triggerSelectionHaptic();
      }
    },
    [temporarilyPauseWebSnap],
  );

  const scrollToDropIndex = useCallback(
    (channelId: string, targetIdx: number, maxLen: number, animated: boolean) => {
      const clamped = Math.max(0, Math.min(maxLen - 1, targetIdx));
      const offset = clamped * feedWidthRef.current;
      const hList = horizontalListRefs.current[channelId];

      if (Platform.OS === 'web' && animated) {
        const domHost = viewportRef.current as unknown as HTMLElement | null;
        temporarilyPauseWebSnap(
          getDomScrollElement(
            hList,
            domHost,
            `horizontal-feed-scroller-${channelId}`,
          ),
          320,
        );
      }

      hList?.scrollToOffset({ offset, animated });
      horizontalScrollXRef.current[channelId] = offset;

      setDropIndicesByCta((prev) => {
        if ((prev[channelId] ?? 0) === clamped) return prev;
        return { ...prev, [channelId]: clamped };
      });
      triggerSelectionHaptic();
    },
    [temporarilyPauseWebSnap],
  );

  // Keep scroll positions cleanly aligned whenever measured viewport size changes
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const targetY = activeCtaIdxRef.current * feedHeight;
      verticalListRef.current?.scrollToOffset({ offset: targetY, animated: false });
      verticalScrollYRef.current = targetY;

      const curChannel = activeChannelRef.current;
      if (curChannel) {
        const curDrop = dropIndicesByCta[curChannel.id] ?? 0;
        const targetX = curDrop * feedWidth;
        horizontalListRefs.current[curChannel.id]?.scrollToOffset({
          offset: targetX,
          animated: false,
        });
        horizontalScrollXRef.current[curChannel.id] = targetX;
      }
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedWidth, feedHeight]);

  // Execute external focus jump (Discover / Profile / Quick Drop / Create Loom / Deep-Link)
  const executeFocusJump = useCallback(
    (signal: ChannelFocusSignal, availableChannels: CtaChannel[]) => {
      const idx = availableChannels.findIndex((c) => c.id === signal.channelId);
      if (idx < 0) return false;

      if (signal.targetDropIndex !== undefined) {
        setDropIndicesByCta((prev) => ({
          ...prev,
          [signal.channelId]: signal.targetDropIndex ?? 0,
        }));
      }

      activeCtaIdxRef.current = idx;
      setActiveCtaIdx(idx);

      requestAnimationFrame(() => {
        const targetY = idx * feedHeightRef.current;
        verticalListRef.current?.scrollToOffset({ offset: targetY, animated: false });
        verticalScrollYRef.current = targetY;

        if (signal.targetDropIndex !== undefined) {
          const targetX = signal.targetDropIndex * feedWidthRef.current;
          horizontalListRefs.current[signal.channelId]?.scrollToOffset({
            offset: targetX,
            animated: false,
          });
          horizontalScrollXRef.current[signal.channelId] = targetX;
        }
      });

      feedFade.value = 0.78;
      feedFade.value = withTiming(1, { duration: 220 });
      return true;
    },
    [feedFade],
  );

  useEffect(() => {
    if (!channelFocusSignal) return;
    const targetTab = channelFocusSignal.targetTab ?? feedTab;
    if (targetTab !== feedTab) {
      pendingFocusRef.current = channelFocusSignal;
      setFeedTab(targetTab);
      return;
    }
    executeFocusJump(channelFocusSignal, channels);
    pendingFocusRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelFocusSignal]);

  useEffect(() => {
    if (!pendingFocusRef.current) return;
    const pending = pendingFocusRef.current;
    if ((pending.targetTab ?? feedTab) === feedTab) {
      if (executeFocusJump(pending, channels)) {
        pendingFocusRef.current = null;
      }
    }
  }, [channels, executeFocusJump, feedTab]);

  // Reset discovery peek cue whenever developer replays intro splash
  useEffect(() => {
    if (splashReplayKey > 0) {
      hasRunPeekRef.current = false;
    }
  }, [splashReplayKey]);

  // First-load subtle horizontal discovery nudge after splash completes
  useEffect(() => {
    if (!splashFinished || hasRunPeekRef.current || activeDropIdx !== 0) return;
    hasRunPeekRef.current = true;

    peekOffset.value = withDelay(
      140,
      withSequence(
        withTiming(-24, {
          duration: 300,
          easing: Easing.out(Easing.cubic),
        }),
        withDelay(
          120,
          withTiming(0, {
            duration: 340,
            easing: Easing.inOut(Easing.cubic),
          }),
        ),
      ),
    );
  }, [activeDropIdx, peekOffset, splashFinished]);

  useEffect(() => {
    return () => {
      if (verticalSettleTimerRef.current) clearTimeout(verticalSettleTimerRef.current);
      if (snapRestoreTimerRef.current) clearTimeout(snapRestoreTimerRef.current);
    };
  }, []);

  const handleRegisterHorizontalRef = useCallback(
    (channelId: string, ref: FlatList<DropItem> | null) => {
      horizontalListRefs.current[channelId] = ref;
    },
    [],
  );

  const handleHorizontalScrollOffset = useCallback(
    (channelId: string, offsetX: number) => {
      horizontalScrollXRef.current[channelId] = offsetX;
    },
    [],
  );

  const handleHorizontalIndexCommit = useCallback(
    (channelId: string, nextIdx: number, isUserInteraction: boolean) => {
      setDropIndicesByCta((prev) => {
        if ((prev[channelId] ?? 0) === nextIdx) return prev;
        if (isUserInteraction) {
          triggerSelectionHaptic();
        }
        return { ...prev, [channelId]: nextIdx };
      });
    },
    [],
  );

  const handleVerticalScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      verticalScrollYRef.current = offsetY;

      const safeH = Math.max(1, feedHeightRef.current);
      const maxIdx = Math.max(0, channelsRef.current.length - 1);
      const nextIdx = Math.max(0, Math.min(maxIdx, Math.round(offsetY / safeH)));

      if (nextIdx !== activeCtaIdxRef.current) {
        activeCtaIdxRef.current = nextIdx;
        setActiveCtaIdx(nextIdx);
        triggerSelectionHaptic();
      }

      if (Platform.OS === 'web') {
        if (verticalSettleTimerRef.current) {
          clearTimeout(verticalSettleTimerRef.current);
        }
        verticalSettleTimerRef.current = setTimeout(() => {
          const settledIdx = Math.max(
            0,
            Math.min(maxIdx, Math.round(verticalScrollYRef.current / safeH)),
          );
          if (settledIdx !== activeCtaIdxRef.current) {
            activeCtaIdxRef.current = settledIdx;
            setActiveCtaIdx(settledIdx);
          }
        }, 120);
      }
    },
    [],
  );

  const handleVerticalMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const safeH = Math.max(1, feedHeightRef.current);
      const maxIdx = Math.max(0, channelsRef.current.length - 1);
      const settledIdx = Math.max(
        0,
        Math.min(maxIdx, Math.round(e.nativeEvent.contentOffset.y / safeH)),
      );
      verticalScrollYRef.current = e.nativeEvent.contentOffset.y;

      if (settledIdx !== activeCtaIdxRef.current) {
        activeCtaIdxRef.current = settledIdx;
        setActiveCtaIdx(settledIdx);
        triggerSelectionHaptic();
      }
    },
    [],
  );

  // Web desktop interaction bridge: wheel + mouse click-and-drag cleanly drive FlatList offsets
  // while leaving touch scrolling 100% native to the browser & mobile scroll views.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const host = viewportRef.current as unknown as HTMLElement | null;
    if (!host || typeof host.getBoundingClientRect !== 'function') return;

    const isInsideViewport = (clientX: number, clientY: number) => {
      const rect = host.getBoundingClientRect();
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      );
    };

    let wheelAccumX = 0;
    let wheelAccumY = 0;
    let wheelResetTimer: ReturnType<typeof setTimeout> | null = null;

    const handleWheel = (e: WheelEvent) => {
      if (!isFeedInteractiveRef.current) return;
      if (!isInsideViewport(e.clientX, e.clientY)) return;
      e.preventDefault();

      if (wheelResetTimer) clearTimeout(wheelResetTimer);
      wheelResetTimer = setTimeout(() => {
        wheelAccumX = 0;
        wheelAccumY = 0;
      }, 160);

      wheelAccumX += e.deltaX;
      wheelAccumY += e.deltaY;

      const now = Date.now();
      if (now < wheelLockUntilRef.current) return;

      if (
        Math.abs(wheelAccumY) >= Math.abs(wheelAccumX) &&
        Math.abs(wheelAccumY) >= 24
      ) {
        const step = wheelAccumY > 0 ? 1 : -1;
        wheelAccumX = 0;
        wheelAccumY = 0;
        wheelLockUntilRef.current = now + 340;
        scrollToChannelIndex(activeCtaIdxRef.current + step, true);
      } else if (Math.abs(wheelAccumX) >= 24) {
        const step = wheelAccumX > 0 ? 1 : -1;
        wheelAccumX = 0;
        wheelAccumY = 0;
        wheelLockUntilRef.current = now + 300;
        const curChannel = activeChannelRef.current;
        if (curChannel) {
          scrollToDropIndex(
            curChannel.id,
            activeDropIdxRef.current + step,
            curChannel.drops.length,
            true,
          );
        }
      }
    };

    let dragSessionActive = false;

    const startMouseDrag = (
      startX: number,
      startY: number,
      target: EventTarget | null,
      button: number,
    ) => {
      if (dragSessionActive) return;
      if (button !== 0) return;
      if (!isFeedInteractiveRef.current) return;
      if (!isInsideViewport(startX, startY)) return;
      if (isInteractiveFeedControl(target, host)) return;

      dragSessionActive = true;
      const startTime = performance.now();
      const dragStartCtaIdx = activeCtaIdxRef.current;
      const dragStartDropIdx = activeDropIdxRef.current;
      let axis: 'none' | 'x' | 'y' = 'none';
      let activeScrollEl: HTMLElement | null = null;
      let startScrollOffset = 0;
      let prevSnapType = '';
      const prevUserSelect = host.style.userSelect;
      let lastDx = 0;
      let lastDy = 0;

      const onMove = (moveEvt: { clientX: number; clientY: number }) => {
        const dx = moveEvt.clientX - startX;
        const dy = moveEvt.clientY - startY;
        lastDx = dx;
        lastDy = dy;

        if (axis === 'none') {
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;

          axis = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x';
          lastDragAtRef.current = Date.now();
          host.style.userSelect = 'none';
          try {
            window.getSelection()?.removeAllRanges();
          } catch {
            // Ignore selection clearing errors
          }

          if (axis === 'y') {
            activeScrollEl = getDomScrollElement(
              verticalListRef.current,
              host,
              'vertical-feed-scroller',
            );
            startScrollOffset = activeScrollEl
              ? activeScrollEl.scrollTop
              : verticalScrollYRef.current;
          } else {
            const curChannel = activeChannelRef.current;
            const hList = curChannel
              ? horizontalListRefs.current[curChannel.id]
              : null;
            activeScrollEl = getDomScrollElement(
              hList,
              host,
              curChannel ? `horizontal-feed-scroller-${curChannel.id}` : undefined,
            );
            startScrollOffset = activeScrollEl
              ? activeScrollEl.scrollLeft
              : curChannel
                ? (horizontalScrollXRef.current[curChannel.id] ?? 0)
                : 0;
          }

          if (activeScrollEl) {
            prevSnapType = activeScrollEl.style.scrollSnapType;
            activeScrollEl.style.scrollSnapType = 'none';
          }
        }

        lastDragAtRef.current = Date.now();
        if (!activeScrollEl) return;

        if (axis === 'y') {
          const maxScroll = Math.max(
            0,
            (channelsRef.current.length - 1) * feedHeightRef.current,
          );
          const nextTop = Math.max(
            0,
            Math.min(maxScroll, startScrollOffset - dy),
          );
          activeScrollEl.scrollTop = nextTop;
        } else {
          const curChannel = activeChannelRef.current;
          const maxDrops = curChannel ? curChannel.drops.length - 1 : 0;
          const maxScroll = Math.max(0, maxDrops * feedWidthRef.current);
          const nextLeft = Math.max(
            0,
            Math.min(maxScroll, startScrollOffset - dx),
          );
          activeScrollEl.scrollLeft = nextLeft;
        }
      };

      const cleanup = () => {
        dragSessionActive = false;
        host.style.userSelect = prevUserSelect;
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
        window.removeEventListener('mouseup', onUp, true);
      };

      const onUp = () => {
        cleanup();
        if (axis === 'none') return;

        lastDragAtRef.current = Date.now();
        const elapsed = Math.max(16, performance.now() - startTime);

        if (axis === 'y') {
          const h = Math.max(1, feedHeightRef.current);
          const curIdx = dragStartCtaIdx;
          const maxIdx = Math.max(0, channelsRef.current.length - 1);
          const vy = (lastDy / elapsed) * 1000;
          let nextIdx = curIdx;

          if ((lastDy < -h * 0.14 || vy < -360) && curIdx < maxIdx) {
            nextIdx = curIdx + 1;
          } else if ((lastDy > h * 0.14 || vy > 360) && curIdx > 0) {
            nextIdx = curIdx - 1;
          } else if (activeScrollEl) {
            nextIdx = Math.max(
              0,
              Math.min(maxIdx, Math.round(activeScrollEl.scrollTop / h)),
            );
          }

          scrollToChannelIndex(nextIdx, true);
        } else {
          const curChannel = activeChannelRef.current;
          if (curChannel) {
            const w = Math.max(1, feedWidthRef.current);
            const curDropIdx = dragStartDropIdx;
            const maxDropIdx = Math.max(0, curChannel.drops.length - 1);
            const vx = (lastDx / elapsed) * 1000;
            let nextDropIdx = curDropIdx;

            if ((lastDx < -w * 0.14 || vx < -360) && curDropIdx < maxDropIdx) {
              nextDropIdx = curDropIdx + 1;
            } else if ((lastDx > w * 0.14 || vx > 360) && curDropIdx > 0) {
              nextDropIdx = curDropIdx - 1;
            } else if (activeScrollEl) {
              nextDropIdx = Math.max(
                0,
                Math.min(maxDropIdx, Math.round(activeScrollEl.scrollLeft / w)),
              );
            }

            scrollToDropIndex(
              curChannel.id,
              nextDropIdx,
              curChannel.drops.length,
              true,
            );
          }
        }

        if (activeScrollEl) {
          const restoredEl = activeScrollEl;
          const restoredSnap = prevSnapType;
          setTimeout(() => {
            restoredEl.style.scrollSnapType = restoredSnap;
          }, 360);
        }
      };

      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('mouseup', onUp, true);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      startMouseDrag(e.clientX, e.clientY, e.target, e.button);
    };

    const handleMouseDown = (e: MouseEvent) => {
      startMouseDrag(e.clientX, e.clientY, e.target, e.button);
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('mousedown', handleMouseDown, true);

    return () => {
      if (wheelResetTimer) clearTimeout(wheelResetTimer);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('mousedown', handleMouseDown, true);
    };
  }, [scrollToChannelIndex, scrollToDropIndex]);

  // Keyboard navigation fallback on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || !isFocused || isOverlayOpen || !activeChannel) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        scrollToDropIndex(
          activeChannel.id,
          activeDropIdx + 1,
          activeChannel.drops.length,
          true,
        );
      } else if (e.key === 'ArrowLeft') {
        scrollToDropIndex(
          activeChannel.id,
          activeDropIdx - 1,
          activeChannel.drops.length,
          true,
        );
      } else if (e.key === 'ArrowDown') {
        scrollToChannelIndex(activeCtaIdx + 1, true);
      } else if (e.key === 'ArrowUp') {
        scrollToChannelIndex(activeCtaIdx - 1, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeChannel,
    activeCtaIdx,
    activeDropIdx,
    isFocused,
    isOverlayOpen,
    scrollToChannelIndex,
    scrollToDropIndex,
  ]);

  const handleSelectFeedTab = useCallback(
    (nextTab: FeedTab) => {
      if (nextTab === feedTab) return;
      triggerLightHaptic();
      feedFade.value = 0.68;
      feedFade.value = withTiming(1, { duration: 220 });
      activeCtaIdxRef.current = 0;
      setFeedTab(nextTab);
      setActiveCtaIdx(0);
      requestAnimationFrame(() => {
        verticalListRef.current?.scrollToOffset({ offset: 0, animated: false });
        verticalScrollYRef.current = 0;
      });
    },
    [feedFade, feedTab],
  );

  const handleJumpToDrop = useCallback(
    (targetIdx: number) => {
      if (!activeChannel) return;
      scrollToDropIndex(
        activeChannel.id,
        targetIdx,
        activeChannel.drops.length,
        true,
      );
    },
    [activeChannel, scrollToDropIndex],
  );

  const handleToggleSpark = useCallback(() => {
    if (!activeChannel || !activeDrop) return;
    triggerLightHaptic();
    onRequestSpark(activeChannel, activeDrop.id);
  }, [activeChannel, activeDrop, onRequestSpark]);

  const handleOpenActiveComments = useCallback(() => {
    if (!activeChannel || !activeDrop) return;
    triggerLightHaptic();
    onOpenComments(activeChannel, activeDrop);
  }, [activeChannel, activeDrop, onOpenComments]);

  const handleShareCta = useCallback(async () => {
    if (!activeChannel) return;
    triggerLightHaptic();
    try {
      await Clipboard.setStringAsync(`https://loom.social/cta/${activeChannel.id}`);
    } catch {
      // Clipboard fallback ignored cleanly in restricted environments
    }

    onShowToast({ message: 'Loom CTA link copied — ready to share' });
  }, [activeChannel, onShowToast]);

  // The primary CTA ALWAYS navigates into the Loom — even closed/full ones are
  // fully browseable read-only archives. `onRequestDrop` here is the App's
  // `handleOpenCtaGrid`, so no Drop submission happens from this bar.
  const handleOpenHeroAction = useCallback(() => {
    if (!activeChannel) return;
    triggerLightHaptic();
    onRequestDrop(activeChannel);
  }, [activeChannel, onRequestDrop]);

  const handleToggleMute = useCallback(() => {
    if (onToggleControlledMute) {
      onToggleControlledMute();
    } else {
      setInternalMuted((m) => !m);
    }
  }, [onToggleControlledMute]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: feedFade.value,
  }));

  const isCurrentSparked = activeDrop ? Boolean(sparkedMap[activeDrop.id]) : false;
  const displaySparkCount = activeDrop
    ? activeDrop.sparks + (isCurrentSparked ? 1 : 0)
    : 0;
  const activeCommentCount = activeDrop?.comments?.length ?? 0;
  const isActiveDropVideo = activeDrop
    ? resolveDropContent(activeDrop).mediaType === 'video'
    : false;
  const isCurrentChannelTuned = activeChannel
    ? tunedInLoomIds.includes(activeChannel.id)
    : false;
  const originBadge =
    feedTab === 'tuned_in' && activeChannel
      ? isCurrentChannelTuned
        ? 'Tuned In'
        : `Following ${activeChannel.architectHandle}`
      : null;
  const activeLimitState = activeChannel
    ? getLoomLimitState(activeChannel)
    : null;
  const isActiveWindowClosed =
    activeLimitState?.isClosed === true ||
    (activeChannel ? closedLoomIds?.includes(activeChannel.id) === true : false);
  const canDropIntoActiveLoom = activeChannel
    ? canCurrentUserDrop({
        channel: activeChannel,
        currentUserHandle,
        followedCreators,
        isClosed: isActiveWindowClosed,
      })
    : false;

  const handleQuickDropHeroAction = useCallback(() => {
    if (!activeChannel || !canDropIntoActiveLoom) return;
    triggerLightHaptic();
    onRequestQuickDrop?.(activeChannel);
  }, [activeChannel, canDropIntoActiveLoom, onRequestQuickDrop]);

  // Pure Loom title only — no counts or status text inside the primary CTA.
  const heroActionLabel = activeChannel?.title ?? '';
  const heroMomentumText = activeLimitState?.isTimeExpired
    ? 'Window closed · Browse all drops inside'
    : activeLimitState?.isCapReached
      ? 'Loom full · Browse all drops inside'
      : activeChannel?.momentumText ?? '';

  return (
    <View style={styles.root}>
      {/* Bounded Home Feed Viewport above Bottom Navigation Bar (measured via onLayout) */}
      <View
        ref={viewportRef}
        onLayout={handleViewportLayout}
        style={[styles.feedViewport, { marginBottom: navHeight }]}
        pointerEvents="box-none"
      >
        {/* Zone B: Bounded 2D Nested Scrollable Feed or Clean Empty Tuned In State */}
        {channels.length === 0 || !activeChannel || !activeDrop ? (
          <View style={styles.emptyTunedWrap}>
            <GlassSurface borderRadius={26} style={styles.emptyTunedCard}>
              <View style={styles.emptyTunedIconRing}>
                <SignalWaveIcon size={28} color={COLORS.coralGlow} />
              </View>
              <Text style={styles.emptyTunedTitle}>
                Your Tuned In stream is quiet
              </Text>
              <Text style={styles.emptyTunedSub}>
                Tune into Loom collections or follow creators to gather their
                live drops here.
              </Text>
              <Pressable
                onPress={() => handleSelectFeedTab('trending')}
                style={({ pressed }) => [
                  styles.browseTrendingBtn,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Browse Trending"
              >
                <Text style={styles.browseTrendingText}>Browse Trending</Text>
              </Pressable>
            </GlassSurface>
          </View>
        ) : (
          <Animated.View style={[styles.feedStage, fadeStyle]}>
            <FlatList
              ref={verticalListRef}
              testID="vertical-feed-scroller"
              data={channels}
              keyExtractor={(item) => item.id}
              scrollEnabled={isFeedInteractive && !isScrubbingVideo}
              pagingEnabled
              snapToInterval={feedHeight}
              snapToAlignment="start"
              decelerationRate="fast"
              disableIntervalMomentum
              nestedScrollEnabled
              directionalLockEnabled
              showsVerticalScrollIndicator={false}
              bounces
              overScrollMode="never"
              scrollEventThrottle={16}
              initialNumToRender={channels.length}
              windowSize={9}
              maxToRenderPerBatch={10}
              removeClippedSubviews={false}
              extraData={{
                feedTab,
                activeCtaIdx,
                dropIndicesByCta,
                feedHeight,
                feedWidth,
                isFeedInteractive,
                isScrubbingVideo,
                autoplayEnabled,
                isMuted,
                sparkedMap,
                videoSyncSignal,
                splashReplayKey,
                followedCreators,
                tunedInLoomIds,
              }}
              style={[{ width: feedWidth, height: feedHeight }, WEB_HIDE_SCROLLBAR_STYLE]}
              getItemLayout={(_, index) => ({
                length: feedHeight,
                offset: feedHeight * index,
                index,
              })}
              onScroll={handleVerticalScroll}
              onMomentumScrollEnd={handleVerticalMomentumEnd}
              onScrollEndDrag={handleVerticalMomentumEnd}
              renderItem={({ item, index }) => {
                const isCurrentRow = index === activeCtaIdx;
                const rememberedDrop = dropIndicesByCta[item.id] ?? 0;

                return (
                  <VerticalCtaRow
                    channel={item}
                    feedTab={feedTab}
                    feedWidth={feedWidth}
                    feedHeight={feedHeight}
                    insets={insets}
                    isCurrentRow={isCurrentRow}
                    isRowActive={isCurrentRow && isFeedInteractive}
                    rememberedDropIdx={rememberedDrop}
                    isScrollEnabled={isFeedInteractive && !isScrubbingVideo}
                    autoplayEnabled={autoplayEnabled}
                    isMuted={isMuted}
                    splashReplayKey={splashReplayKey}
                    peekOffset={peekOffset}
                    followedCreators={followedCreators}
                    sparkedMap={sparkedMap}
                    currentUserHandle={currentUserHandle}
                    videoSyncSignal={videoSyncSignal}
                    onToggleMute={handleToggleMute}
                    onToggleSparkItem={onRequestSpark}
                    onShareCta={handleShareCta}
                    onOpenOwnVideoMenu={onOpenOwnVideoMenu}
                    onOpenFullscreenVideo={onOpenFullscreenVideo}
                    onOpenCreatorProfile={onOpenCreatorProfile}
                    onQuickFollowCreator={onQuickFollowCreator}
                    onOpenReadingView={onOpenReadingView}
                    onOpenMediaPreview={onOpenMediaPreview}
                    onOpenComments={onOpenComments}
                    onRegisterHorizontalRef={handleRegisterHorizontalRef}
                    onHorizontalScrollOffset={handleHorizontalScrollOffset}
                    onHorizontalIndexCommit={handleHorizontalIndexCommit}
                    shouldSuppressTap={shouldSuppressTap}
                    onScrubStateChange={setIsScrubbingVideo}
                    onStoryFrameChange={handleStoryFrameChange}
                  />
                );
              }}
            />
          </Animated.View>
        )}

        {/* Zone A: Top Overlay Header (always keeps Trending | Fresh | Tuned In accessible) */}
        <TopOverlayHeader
          insets={insets}
          viewportWidth={feedWidth}
          activeTab={feedTab}
          onSelectTab={handleSelectFeedTab}
          channel={activeChannel}
          activeDropIndex={activeDropIdx}
          activeStoryFrameIndex={
            activeDrop && activeStoryFrame?.dropId === activeDrop.id
              ? activeStoryFrame.frameIndex
              : 0
          }
          isTunedIn={isCurrentChannelTuned}
          originBadge={originBadge}
          onSelectDropIndex={handleJumpToDrop}
          onToggleTuneIn={onToggleTuneIn}
          onOpenCreatorProfile={onOpenCreatorProfile}
          onCountdownExpire={onCountdownExpire}
        />

        {/* Zone C: Right Micro-Rail (hidden on Video Drops, preserved for Reels/Photos/Text) */}
        {activeChannel && activeDrop && !isActiveDropVideo && (
          <RightMicroRail
            navHeight={0}
            sparkCount={displaySparkCount}
            isSparked={isCurrentSparked}
            commentCount={activeCommentCount}
            onToggleSpark={handleToggleSpark}
            onOpenComments={handleOpenActiveComments}
            onShareCta={handleShareCta}
          />
        )}

        {/* Zone D: Floating Hero CTA Dock — always opens the Loom, even as an archive */}
        {activeChannel && (
          <HeroCtaDock
            navHeight={0}
            actionLabel={heroActionLabel}
            momentumText={heroMomentumText}
            onPress={handleOpenHeroAction}
            onQuickDrop={
              onRequestQuickDrop && canDropIntoActiveLoom
                ? handleQuickDropHeroAction
                : undefined
            }
            isArchive={isActiveWindowClosed}
          />
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
    backgroundColor: COLORS.obsidian,
  },
  feedViewport: {
    flex: 1,
    minHeight: 0,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: COLORS.obsidian,
  },
  feedStage: {
    flex: 1,
    minHeight: 0,
  },
  ctaRowPage: {
    overflow: 'hidden',
  },
  dropCellPage: {
    overflow: 'hidden',
  },
  emptyTunedWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 64,
  },
  emptyTunedCard: {
    width: '100%',
    maxWidth: 340,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.76)',
  },
  emptyTunedIconRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 79, 43, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTunedTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 19,
    color: COLORS.white,
    textAlign: 'center',
  },
  emptyTunedSub: {
    marginTop: 8,
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  browseTrendingBtn: {
    marginTop: 22,
    height: 46,
    paddingHorizontal: 24,
    borderRadius: 23,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  browseTrendingText: {
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
