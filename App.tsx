import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { COLORS } from './src/theme/tokens';
import { MOBILE_SHELL_MAX_WIDTH } from './src/utils/webLayout';
import {
  CTA_CHANNELS,
  DEFAULT_SIGNED_IN_USER,
  INITIAL_FOLLOWED_CREATORS,
  INITIAL_TUNED_IN_LOOMS,
} from './src/data/mockFeed';
import {
  AppTab,
  CtaChannel,
  CommentDraft,
  DEFAULT_USER_SETTINGS,
  DropAccessMode,
  DropItem,
  DropComment,
  LoomUser,
  MediaPickerKind,
  PendingAuthAction,
  PulseNotification,
  UserSettings,
  UserStreakState,
} from './src/types/loom';
import { SplashOverlay } from './src/components/splash/SplashOverlay';
import {
  ChannelFocusSignal,
  HomeFeedScreen,
} from './src/screens/HomeFeedScreen';
import { DiscoverScreen } from './src/screens/DiscoverScreen';
import {
  DiscoverCatalogueModal,
  DiscoverCatalogueModalPayload,
} from './src/components/discover/DiscoverCatalogueModal';
import { INITIAL_DISCOVER_RECENT_SEARCHES } from './src/data/creatorProfiles';
import { INITIAL_PULSE_NOTIFICATIONS } from './src/data/mockPulse';
import { PulseScreen } from './src/screens/PulseScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import {
  BottomNavBar,
  getBottomNavHeight,
} from './src/components/nav/BottomNavBar';
import { AuthBottomSheet } from './src/components/auth/AuthBottomSheet';
import { QuickDropModal } from './src/components/drop/QuickDropModal';
import { CreateLoomModal } from './src/components/create/CreateLoomModal';
import { DropAccessSheet } from './src/components/common/DropAccessSheet';
import { ShareLoomSheet } from './src/components/common/ShareLoomSheet';
import {
  FullscreenVideoModal,
  FullscreenVideoSession,
} from './src/components/common/FullscreenVideoModal';
import {
  VideoPlaybackSnapshot,
  VideoSyncSignal,
} from './src/components/common/InteractiveVideoPlayer';
import { CtaGridDestinationModal } from './src/components/grid/CtaGridDestinationModal';
import { DropAccessInfoSheet } from './src/components/grid/DropAccessInfoSheet';
import { CreatorInsightsSheet } from './src/components/profile/CreatorInsightsSheet';
import { CreatorProfileModal } from './src/components/profile/CreatorProfileModal';
import { FollowingCreatorsSheet } from './src/components/profile/FollowingCreatorsSheet';
import { LoomCardActionSheet } from './src/components/profile/LoomCardActionSheet';
import { ProfileDropViewerModal } from './src/components/profile/ProfileDropViewerModal';
import {
  ProfileEditPayload,
  SettingsScreenModal,
} from './src/components/profile/SettingsScreenModal';
import { DropMediaPreviewModal } from './src/components/feed/DropMediaPreviewModal';
import { DropReadingModal } from './src/components/feed/DropReadingModal';
import { ToastBanner, ToastPayload } from './src/components/feed/ToastBanner';
import { CommentsSheetModal } from './src/components/comments/CommentsSheetModal';
import {
  canCurrentUserDrop,
  formatDropAccessSelectorLabel,
  getChannelDropAccess,
} from './src/utils/dropAccess';
import { formatCompactCount } from './src/utils/format';
import { setHapticsEnabled, triggerLightHaptic } from './src/utils/haptics';
import { copyTextToClipboard } from './src/utils/clipboard';
import { generateUniqueLoomId } from './src/utils/loomId';
import { computeCreatorInsights } from './src/utils/profileMetrics';
import {
  getClosedPillLabel,
  getClosedToastMessage,
  getLoomLimitState,
  isFlashLoom,
  isStreakAtRisk,
} from './src/utils/urgency';

SplashScreen.preventAutoHideAsync().catch(() => {});

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const WEB_TAB_GPU: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({ willChange: 'opacity', backfaceVisibility: 'hidden' } as unknown as ViewStyle)
    : undefined;

/**
 * Keeps root tabs (`Home`, `Discover`, `Profile`) mounted permanently so scroll
 * offsets stay preserved and switching tabs performs a silky 120ms GPU opacity fade.
 */
const PersistentTabScene: React.FC<{
  isActive: boolean;
  children: React.ReactNode;
}> = React.memo(({ isActive, children }) => {
  const opacity = useRef(new Animated.Value(isActive ? 1 : 0)).current;
  const [hiddenAfterFade, setHiddenAfterFade] = useState(!isActive);

  useEffect(() => {
    if (isActive) {
      setHiddenAfterFade(false);
    }
    const anim = Animated.timing(opacity, {
      toValue: isActive ? 1 : 0,
      duration: 120,
      easing: Easing.out(Easing.quad),
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    anim.start(({ finished }) => {
      if (finished && !isActive) {
        setHiddenAfterFade(true);
      }
    });
    return () => anim.stop();
  }, [isActive, opacity]);

  const webHiddenStyle: ViewStyle | undefined =
    Platform.OS === 'web' && hiddenAfterFade
      ? ({ visibility: 'hidden' } as unknown as ViewStyle)
      : undefined;

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { opacity, zIndex: isActive ? 2 : 1 },
        WEB_TAB_GPU,
        webHiddenStyle,
      ]}
      pointerEvents={isActive ? 'auto' : 'none'}
      accessibilityElementsHidden={!isActive}
      importantForAccessibility={isActive ? 'yes' : 'no-hide-descendants'}
    >
      {children}
    </Animated.View>
  );
});

function LoomAppContent() {
  const insets = useSafeAreaInsets();
  const navHeight = getBottomNavHeight(insets);

  const [splashFinished, setSplashFinished] = useState(false);
  const [splashReplayKey, setSplashReplayKey] = useState(0);
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  // Single Source of Truth across Home, Discover, + New Loom, and Profile
  // Starts pre-populated as @you (Arif Hasan) with pre-seeded followedCreators & tunedInLoomIds;
  // Switch to Guest Mode in Settings anytime to test Just-In-Time Auth handoffs.
  const [user, setUser] = useState<LoomUser | null>(DEFAULT_SIGNED_IN_USER);
  const [channelsState, setChannelsState] = useState<CtaChannel[]>(CTA_CHANNELS);
  const [notifications, setNotifications] = useState<PulseNotification[]>(
    INITIAL_PULSE_NOTIFICATIONS,
  );
  const [pulseUrgencyAcknowledged, setPulseUrgencyAcknowledged] = useState(false);

  // Hard Streaks: pre-seeded at 9 days, dying in 1h 40m so the at-risk warning,
  // live countdown and streak-save flow are all testable immediately on load.
  const [currentUserStreak, setCurrentUserStreak] = useState<UserStreakState>(
    () => ({
      streakDays: 9,
      hasDroppedToday: false,
      streakExpiresAt: Date.now() + (1 * 3600 + 40 * 60) * 1000,
    }),
  );
  /** Bumped only on an actual Flash expiry — never on a per-second tick. */
  const [clockEpoch, setClockEpoch] = useState(0);
  const [sparkedMap, setSparkedMap] = useState<Record<string, boolean>>({});
  const [followedCreators, setFollowedCreators] = useState<string[]>(
    INITIAL_FOLLOWED_CREATORS,
  );
  const [tunedInLoomIds, setTunedInLoomIds] = useState<string[]>(
    INITIAL_TUNED_IN_LOOMS,
  );
  const [activeCreatorHandle, setActiveCreatorHandle] = useState<string | null>(
    null,
  );
  const [creatorProfileAboveComments, setCreatorProfileAboveComments] =
    useState(false);
  const [insightsTarget, setInsightsTarget] = useState<{
    handle: string;
    isOwnProfile: boolean;
  } | null>(null);
  const [isFollowingSheetOpen, setIsFollowingSheetOpen] = useState(false);
  const [pendingAuthAction, setPendingAuthAction] =
    useState<PendingAuthAction | null>(null);
  const [quickDropChannel, setQuickDropChannel] = useState<CtaChannel | null>(
    null,
  );
  const [quickDropPicker, setQuickDropPicker] =
    useState<MediaPickerKind | null>(null);
  const [isCreateLoomOpen, setIsCreateLoomOpen] = useState(false);
  const [createPrefillTitle, setCreatePrefillTitle] = useState<
    string | undefined
  >(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [userSettings, setUserSettings] = useState<UserSettings>(
    DEFAULT_USER_SETTINGS,
  );
  const [isEmptyProfilePreview, setIsEmptyProfilePreview] = useState(false);
  const [loomMenuChannel, setLoomMenuChannel] = useState<CtaChannel | null>(
    null,
  );
  const [editAccessChannelId, setEditAccessChannelId] = useState<string | null>(
    null,
  );
  const [accessInfoChannelId, setAccessInfoChannelId] = useState<string | null>(
    null,
  );
  const [shareSheetChannelId, setShareSheetChannelId] = useState<string | null>(
    null,
  );
  const [readingTarget, setReadingTarget] = useState<{
    channelId: string;
    dropId: string;
  } | null>(null);
  const [commentsTarget, setCommentsTarget] = useState<{
    channelId: string;
    dropId: string;
  } | null>(null);
  const [commentsPublishedSignal, setCommentsPublishedSignal] = useState(0);
  const [mediaPreviewDrop, setMediaPreviewDrop] = useState<DropItem | null>(
    null,
  );
  const [isHomeFeedMuted, setIsHomeFeedMuted] = useState(true);
  const [isMediaPreviewMuted, setIsMediaPreviewMuted] = useState(true);
  const [fullscreenVideoSession, setFullscreenVideoSession] = useState<
    (FullscreenVideoSession & {
      source: 'home' | 'viewer' | 'reading';
    }) | null
  >(null);
  const [videoSyncSignal, setVideoSyncSignal] =
    useState<VideoSyncSignal | null>(null);
  const [profileViewerTarget, setProfileViewerTarget] = useState<{
    channelId: string;
    dropId: string;
    orderedDropIds?: string[];
  } | null>(null);
  const [isProfileViewerMuted, setIsProfileViewerMuted] = useState(true);
  const [gridDestinationChannelId, setGridDestinationChannelId] = useState<
    string | null
  >(null);
  const [gridNewDropPulse, setGridNewDropPulse] = useState(0);
  const [isGridViewerMuted, setIsGridViewerMuted] = useState(true);
  const [channelFocusSignal, setChannelFocusSignal] =
    useState<ChannelFocusSignal | null>(null);
  const [discoverRecentSearches, setDiscoverRecentSearches] = useState<string[]>(
    INITIAL_DISCOVER_RECENT_SEARCHES,
  );
  const [dismissedDiscoverIds, setDismissedDiscoverIds] = useState<string[]>(
    [],
  );
  const [discoverCatalogueSheet, setDiscoverCatalogueSheet] =
    useState<DiscoverCatalogueModalPayload | null>(null);

  const effectiveFollowedCreators = useMemo(
    () => (user ? followedCreators : []),
    [followedCreators, user],
  );
  const effectiveTunedInLoomIds = useMemo(
    () => (user ? tunedInLoomIds : []),
    [tunedInLoomIds, user],
  );

  // Sync global haptics gate with centralized settings
  useEffect(() => {
    setHapticsEnabled(userSettings.hapticsEnabled);
  }, [userSettings.hapticsEnabled]);

  const userSettingsRef = useRef(userSettings);
  userSettingsRef.current = userSettings;

  // Filter blocked @handles out of feeds, comments & Pulse without mutating source state
  const visibleChannels = useMemo(() => {
    if (userSettings.blockedHandles.length === 0) return channelsState;
    const blockedSet = new Set(
      userSettings.blockedHandles.map((h) => h.toLowerCase()),
    );
    return channelsState
      .map((ch) => {
        const filteredDrops = ch.drops
          .filter((d) => !blockedSet.has(d.author.handle.toLowerCase()))
          .map((d) => {
            if (!d.comments || d.comments.length === 0) return d;
            const filteredComments = d.comments.filter(
              (c) => !blockedSet.has(c.authorHandle.toLowerCase()),
            );
            return filteredComments.length === d.comments.length
              ? d
              : { ...d, comments: filteredComments };
          });
        return filteredDrops.length === ch.drops.length &&
          filteredDrops.every((d, i) => d === ch.drops[i])
          ? ch
          : { ...ch, drops: filteredDrops };
      })
      .filter((ch) => ch.drops.length > 0);
  }, [channelsState, userSettings.blockedHandles]);

  const visibleNotifications = useMemo(() => {
    const blockedSet = new Set(
      userSettings.blockedHandles.map((h) => h.toLowerCase()),
    );
    const prefs = userSettings.socialNotifications;
    return notifications.filter((n) => {
      if (
        blockedSet.size > 0 &&
        n.actorHandles.some((h) => blockedSet.has(h.toLowerCase()))
      ) {
        return false;
      }
      if (n.kind === 'spark_batch') return prefs.sparks;
      if (
        n.kind === 'comment_text' ||
        n.kind === 'comment_photo' ||
        n.kind === 'comment_gif'
      ) {
        return prefs.comments;
      }
      if (n.kind === 'loom_activity') return prefs.tunedInDrops;
      if (n.kind === 'follow') return prefs.newFollowers;
      return true;
    });
  }, [
    notifications,
    userSettings.blockedHandles,
    userSettings.socialNotifications,
  ]);

  const editAccessChannel = useMemo(
    () =>
      editAccessChannelId
        ? channelsState.find((ch) => ch.id === editAccessChannelId) ?? null
        : null,
    [channelsState, editAccessChannelId],
  );

  const accessInfoChannel = useMemo(
    () =>
      accessInfoChannelId
        ? channelsState.find((ch) => ch.id === accessInfoChannelId) ?? null
        : null,
    [accessInfoChannelId, channelsState],
  );

  const shareSheetChannel = useMemo(
    () =>
      shareSheetChannelId
        ? channelsState.find((ch) => ch.id === shareSheetChannelId) ?? null
        : null,
    [channelsState, shareSheetChannelId],
  );

  const readingEntry = useMemo(() => {
    if (!readingTarget) return null;
    const ch = visibleChannels.find((item) => item.id === readingTarget.channelId);
    if (!ch) return null;
    const drop = ch.drops.find((item) => item.id === readingTarget.dropId);
    if (!drop) return null;
    return { channel: ch, drop };
  }, [readingTarget, visibleChannels]);

  const commentsEntry = useMemo(() => {
    if (!commentsTarget) return null;
    const ch = visibleChannels.find((item) => item.id === commentsTarget.channelId);
    if (!ch) return null;
    const drop = ch.drops.find((item) => item.id === commentsTarget.dropId);
    if (!drop) return null;
    return { channel: ch, drop };
  }, [commentsTarget, visibleChannels]);

  const isViewerPlaybackBlocked =
    activeCreatorHandle !== null ||
    accessInfoChannel !== null ||
    editAccessChannel !== null ||
    shareSheetChannel !== null ||
    readingEntry !== null ||
    commentsEntry !== null ||
    mediaPreviewDrop !== null ||
    fullscreenVideoSession !== null ||
    insightsTarget !== null ||
    pendingAuthAction !== null ||
    quickDropChannel !== null ||
    isCreateLoomOpen ||
    isSettingsOpen;

  const gridDestinationChannel = useMemo(
    () =>
      gridDestinationChannelId
        ? visibleChannels.find((ch) => ch.id === gridDestinationChannelId) ?? null
        : null,
    [gridDestinationChannelId, visibleChannels],
  );

  const profileViewerEntry = useMemo(() => {
    if (!profileViewerTarget) return null;
    const ch = visibleChannels.find(
      (item) => item.id === profileViewerTarget.channelId,
    );
    if (!ch) return null;
    if (!ch.drops.some((d) => d.id === profileViewerTarget.dropId)) return null;

    const orderedIds = profileViewerTarget.orderedDropIds;
    const drops = orderedIds
      ? orderedIds
          .map((id) => ch.drops.find((d) => d.id === id))
          .filter((d): d is DropItem => Boolean(d))
      : ch.drops;
    if (drops.length === 0) return null;

    const initialIndex = Math.max(
      0,
      drops.findIndex((d) => d.id === profileViewerTarget.dropId),
    );
    return { channel: ch, drops, initialIndex };
  }, [profileViewerTarget, visibleChannels]);

  const insightsStats = useMemo(() => {
    if (!insightsTarget) return null;
    if (insightsTarget.isOwnProfile && isEmptyProfilePreview) {
      return {
        totalReach: 0,
        totalViews: 0,
        tunedInCrowd: 0,
        sparksEarned: 0,
        loomsCount: 0,
        dropsCount: 0,
      };
    }
    return computeCreatorInsights(
      insightsTarget.handle,
      channelsState,
      sparkedMap,
    );
  }, [channelsState, insightsTarget, isEmptyProfilePreview, sparkedMap]);

  const [toast, setToast] = useState<ToastPayload | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((payload: ToastPayload, durationMs = 2600) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(payload);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, durationMs);
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Loss Aversion / Urgency — central state handlers                        */
  /* ---------------------------------------------------------------------- */

  const userRef = useRef(user);
  userRef.current = user;
  const channelsRef = useRef(channelsState);
  channelsRef.current = channelsState;
  const streakRef = useRef(currentUserStreak);
  streakRef.current = currentUserStreak;

  /** Re-render the tree the instant any Flash window actually closes. */
  const handleCountdownExpire = useCallback(() => {
    setClockEpoch((epoch) => epoch + 1);
  }, []);

  /**
   * Unified closed set — time-expired OR at drop capacity. Drives every lockout
   * pill; re-computed on publish (cap) and on expiry (clockEpoch).
   */
  const closedLoomIds = useMemo(() => {
    const now = Date.now();
    return channelsState
      .filter((ch) => getLoomLimitState(ch, now).isClosed)
      .map((ch) => ch.id);
  }, [channelsState, clockEpoch]);

  const handleWindowClosedPress = useCallback(
    (channel: CtaChannel) => {
      showToast({ message: getClosedToastMessage(channel) }, 2600);
    },
    [showToast],
  );

  /** Real hard reset when an unprotected streak actually runs out. */
  const handleStreakExpire = useCallback(() => {
    const snapshot = streakRef.current;
    if (
      snapshot.streakDays > 0 &&
      !snapshot.hasDroppedToday &&
      Date.now() >= snapshot.streakExpiresAt
    ) {
      const reset: UserStreakState = { ...snapshot, streakDays: 0 };
      streakRef.current = reset;
      setCurrentUserStreak(reset);
      showToast(
        { message: 'Streak reset to 0 · Drop today to start a new run' },
        3200,
      );
    }
  }, [showToast]);

  /**
   * Any published Drop rescues the streak: +1 day, 24h extension, warning hidden.
   * Returns the confirmation line so callers can surface it crisply.
   */
  const secureStreakAfterDrop = useCallback(() => {
    const snapshot = streakRef.current;
    if (snapshot.hasDroppedToday) return null;
    const nextStreak = snapshot.streakDays + 1;
    const next: UserStreakState = {
      streakDays: nextStreak,
      hasDroppedToday: true,
      streakExpiresAt: Date.now() + 24 * 60 * 60 * 1000,
    };
    streakRef.current = next;
    setCurrentUserStreak(next);
    return `${nextStreak}-day streak secured`;
  }, []);

  /** Flip a cooling Architect Loom straight back to hot on contribution. */
  const revivePulseForChannel = useCallback(
    (channelId: string, suppressToast = false) => {
      const target = channelsRef.current.find((ch) => ch.id === channelId);
      if (
        !target ||
        target.pulseStatus !== 'cooling' ||
        target.architectHandle !== userRef.current?.handle
      ) {
        return false;
      }
      setChannelsState((prev) =>
        prev.map((ch) =>
          ch.id === channelId
            ? {
                ...ch,
                pulseStatus: 'hot' as const,
                lastContributionAt: Date.now(),
              }
            : ch,
        ),
      );
      if (!suppressToast) {
        showToast({ message: 'Pulse revived — back in Trending' }, 2600);
      }
      return true;
    },
    [showToast],
  );

  // Bottom Navigation handler (+ New Loom triggers Step 3 Create Loom / Auth gate)
  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      triggerLightHaptic();
      if (tab === 'create') {
        setCreatePrefillTitle(undefined);
        if (!user) {
          setPendingAuthAction({ type: 'create' });
          return;
        }
        setIsCreateLoomOpen(true);
        return;
      }
      if (tab === activeTab) return;
      setActiveTab(tab);
    },
    [activeTab, user],
  );

  // Just-In-Time Auth Gate for Spark
  const handleRequestSpark = useCallback(
    (channel: CtaChannel, dropId: string) => {
      if (!user) {
        setPendingAuthAction({ type: 'spark', channel, dropId });
        return;
      }
      setSparkedMap((prev) => ({
        ...prev,
        [dropId]: !prev[dropId],
      }));
    },
    [user],
  );

  // Open CTA Grid Destination Page when tapping Home Feed Floating Hero CTA
  const handleOpenCtaGrid = useCallback((channel: CtaChannel) => {
    setGridDestinationChannelId(channel.id);
  }, []);

  // Just-In-Time Auth Gate + State Sync for Follow / Unfollow Creator
  const applyToggleFollow = useCallback(
    (creatorHandle: string, forceEnable = false) => {
      let didFollow = false;
      setFollowedCreators((prev) => {
        const exists = prev.includes(creatorHandle);
        if (exists && !forceEnable) {
          didFollow = false;
          return prev.filter((h) => h !== creatorHandle);
        }
        if (!exists) {
          didFollow = true;
          return [...prev, creatorHandle];
        }
        didFollow = true;
        return prev;
      });
      return didFollow;
    },
    [],
  );

  const handleFollowToDrop = useCallback(
    (channel: CtaChannel) => {
      if (user && channel.architectHandle === user.handle) return;
      if (!user) {
        setPendingAuthAction({
          type: 'follow_to_drop',
          creatorHandle: channel.architectHandle,
          channel,
        });
        return;
      }
      applyToggleFollow(channel.architectHandle, true);
      showToast(
        {
          message: `Following ${channel.architectHandle} — dropping unlocked!`,
        },
        2500,
      );
    },
    [applyToggleFollow, showToast, user],
  );

  // Just-In-Time Auth Gate for Grid / Collection Quick Drop
  const handleRequestDrop = useCallback(
    (channel: CtaChannel, initialMediaPicker: MediaPickerKind | null = null) => {
      // HARD LOCKOUT: time expiry OR drop cap — no new Drops anywhere in the app.
      if (getLoomLimitState(channel).isClosed) {
        showToast({ message: getClosedToastMessage(channel) }, 2600);
        return;
      }
      if (
        !canCurrentUserDrop({
          channel,
          currentUserHandle: user?.handle ?? null,
          followedCreators,
          isClosed: false,
        })
      ) {
        if (getChannelDropAccess(channel) === 'followers') {
          handleFollowToDrop(channel);
        } else {
          setAccessInfoChannelId(channel.id);
        }
        return;
      }
      if (!user) {
        setPendingAuthAction({ type: 'drop', channel, initialMediaPicker });
        return;
      }
      setQuickDropPicker(initialMediaPicker);
      setQuickDropChannel(channel);
    },
    [followedCreators, handleFollowToDrop, showToast, user],
  );

  /** Cooling-nudge "Drop / Reply" — opens Quick Drop with full auth gating. */
  const handleCoolingDrop = useCallback(
    (channel: CtaChannel) => handleRequestDrop(channel),
    [handleRequestDrop],
  );

  /** Streak rescue action — Quick Drop into the nearest still-open Loom. */
  const handleStreakDrop = useCallback(() => {
    const target =
      channelsState.find((ch) => !getLoomLimitState(ch).isClosed) ??
      channelsState[0];
    if (target) handleRequestDrop(target);
  }, [channelsState, handleRequestDrop]);

  const handleRequestFollow = useCallback(
    (creatorHandle: string) => {
      if (user && creatorHandle === user.handle) return;
      if (!user) {
        setPendingAuthAction({ type: 'follow', creatorHandle });
        return;
      }
      const alreadyFollowing = followedCreators.includes(creatorHandle);
      applyToggleFollow(creatorHandle);
      showToast(
        {
          message: alreadyFollowing
            ? `Unfollowed ${creatorHandle}`
            : `Following ${creatorHandle}`,
        },
        2100,
      );
    },
    [applyToggleFollow, followedCreators, showToast, user],
  );

  // Just-In-Time Auth Gate + State Sync for Tune In / Untune Loom CTA
  const applyToggleTuneIn = useCallback(
    (targetChannel: CtaChannel, forceEnable = false) => {
      const wasTunedIn = tunedInLoomIds.includes(targetChannel.id);
      if (wasTunedIn && forceEnable) {
        return true;
      }
      const nextTunedIn = !wasTunedIn;
      setTunedInLoomIds((prev) => {
        const exists = prev.includes(targetChannel.id);
        if (exists && !forceEnable) {
          return prev.filter((id) => id !== targetChannel.id);
        }
        if (!exists) {
          return [targetChannel.id, ...prev];
        }
        return prev;
      });
      setChannelsState((prev) =>
        prev.map((ch) => {
          if (ch.id !== targetChannel.id) return ch;
          const delta = nextTunedIn ? 1 : -1;
          return {
            ...ch,
            tunedInCount: Math.max(0, ch.tunedInCount + delta),
          };
        }),
      );
      return nextTunedIn;
    },
    [tunedInLoomIds],
  );

  const handleRequestTuneIn = useCallback(
    (channel: CtaChannel) => {
      if (!user) {
        setPendingAuthAction({ type: 'tune_in', channel });
        return;
      }
      const willTuneIn = applyToggleTuneIn(channel);
      showToast(
        {
          message: willTuneIn
            ? `Tuned in to ${channel.title}`
            : `Tuned out of ${channel.title}`,
        },
        2200,
      );
    },
    [applyToggleTuneIn, showToast, user],
  );

  // Tapping any creator avatar/@handle opens Creator Profile (or switches to own Profile if @you)
  const handleOpenCreatorProfile = useCallback(
    (creatorHandle: string, aboveComments = false) => {
      if (user && creatorHandle === user.handle) {
        setDiscoverCatalogueSheet(null);
        setActiveCreatorHandle(null);
        setCreatorProfileAboveComments(false);
        setAccessInfoChannelId(null);
        setEditAccessChannelId(null);
        setReadingTarget(null);
        setCommentsTarget(null);
        setMediaPreviewDrop(null);
        setGridDestinationChannelId(null);
        setProfileViewerTarget(null);
        setIsFollowingSheetOpen(false);
        setActiveTab('profile');
        return;
      }
      setIsFollowingSheetOpen(false);
      setCreatorProfileAboveComments(aboveComments);
      setActiveCreatorHandle(creatorHandle);
    },
    [user],
  );

  const handleOpenCreatorFromComments = useCallback(
    (creatorHandle: string) => {
      handleOpenCreatorProfile(creatorHandle, true);
    },
    [handleOpenCreatorProfile],
  );

  // Plain comments: flat, parent-Drop scoped. No nesting, branches or viewers.
  const appendCommentToDrop = useCallback(
    (
      channelId: string,
      dropId: string,
      draft: CommentDraft,
      authorUser: LoomUser,
    ) => {
      const newComment: DropComment = {
        id: `cm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorHandle: authorUser.handle,
        authorName: authorUser.displayName ?? 'Arif Hasan',
        authorAvatar: '',
        text: draft.text?.trim() || undefined,
        mediaType: draft.mediaUrl ? draft.mediaType ?? 'photo' : undefined,
        mediaUrl: draft.mediaUrl ?? undefined,
        sparksCount: 0,
        isSparked: false,
        createdAt: 'Just now',
      };

      setChannelsState((prev) =>
        prev.map((ch) =>
          ch.id !== channelId
            ? ch
            : {
                ...ch,
                drops: ch.drops.map((d) =>
                  d.id !== dropId
                    ? d
                    : { ...d, comments: [newComment, ...(d.comments ?? [])] },
                ),
              },
        ),
      );
      setCommentsPublishedSignal((s) => s + 1);
      // Architect commenting inside a cooling Loom instantly revives its pulse.
      const revived = revivePulseForChannel(channelId, true);
      showToast(
        {
          message: revived
            ? 'Pulse revived — back in Trending.'
            : 'Comment posted',
        },
        2200,
      );
    },
    [revivePulseForChannel, showToast],
  );

  const applyToggleCommentSpark = useCallback(
    (channelId: string, dropId: string, commentId: string, forceOn = false) => {
      setChannelsState((prev) =>
        prev.map((ch) =>
          ch.id !== channelId
            ? ch
            : {
                ...ch,
                drops: ch.drops.map((d) =>
                  d.id !== dropId || !d.comments
                    ? d
                    : {
                        ...d,
                        comments: d.comments.map((c) => {
                          if (c.id !== commentId) return c;
                          const wasSparked = Boolean(c.isSparked);
                          const nextSparked = forceOn ? true : !wasSparked;
                          if (nextSparked === wasSparked) return c;
                          return {
                            ...c,
                            isSparked: nextSparked,
                            sparksCount: Math.max(
                              0,
                              c.sparksCount + (nextSparked ? 1 : -1),
                            ),
                          };
                        }),
                      },
                ),
              },
        ),
      );
    },
    [],
  );

  const handleOpenComments = useCallback((ch: CtaChannel, drop: DropItem) => {
    setCommentsTarget({ channelId: ch.id, dropId: drop.id });
  }, []);

  const handleCloseComments = useCallback(() => {
    setCommentsTarget(null);
  }, []);

  const handlePostComment = useCallback(
    (ch: CtaChannel, drop: DropItem, draft: CommentDraft) => {
      if (!user) {
        // Draft is preserved inside the still-mounted sheet until auth completes.
        setPendingAuthAction({
          type: 'comment',
          channelId: ch.id,
          dropId: drop.id,
          draft,
        });
        return;
      }
      appendCommentToDrop(ch.id, drop.id, draft, user);
    },
    [appendCommentToDrop, user],
  );

  const handleToggleCommentSpark = useCallback(
    (ch: CtaChannel, drop: DropItem, commentId: string) => {
      if (!user) {
        setPendingAuthAction({
          type: 'spark_comment',
          channelId: ch.id,
          dropId: drop.id,
          commentId,
        });
        return;
      }
      applyToggleCommentSpark(ch.id, drop.id, commentId);
    },
    [applyToggleCommentSpark, user],
  );

  // Seamless Auto-Handoff upon 1-Tap Auth completion
  const handleAuthenticated = useCallback(
    (signedInUser: LoomUser, action: PendingAuthAction) => {
      setUser(signedInUser);
      setPendingAuthAction(null);

      if (action.type === 'spark') {
        setSparkedMap((prev) => ({
          ...prev,
          [action.dropId]: true,
        }));
        return;
      }

      if (action.type === 'drop') {
        setQuickDropPicker(action.initialMediaPicker ?? null);
        setQuickDropChannel(action.channel);
        return;
      }

      if (action.type === 'create') {
        setCreatePrefillTitle(action.prefillTitle);
        setIsCreateLoomOpen(true);
        return;
      }

      if (action.type === 'follow') {
        applyToggleFollow(action.creatorHandle, true);
        showToast({ message: `Following ${action.creatorHandle}` }, 2200);
        return;
      }

      if (action.type === 'follow_to_drop') {
        applyToggleFollow(action.creatorHandle, true);
        showToast(
          {
            message: `Following ${action.creatorHandle} — dropping unlocked!`,
          },
          2500,
        );
        return;
      }

      if (action.type === 'tune_in') {
        const alreadyTuned = tunedInLoomIds.includes(action.channel.id);
        if (!alreadyTuned) {
          applyToggleTuneIn(action.channel, true);
        }
        showToast(
          { message: `Tuned in to ${action.channel.title}` },
          2200,
        );
        return;
      }

      if (action.type === 'comment') {
        appendCommentToDrop(
          action.channelId,
          action.dropId,
          action.draft,
          signedInUser,
        );
        return;
      }

      if (action.type === 'spark_comment') {
        applyToggleCommentSpark(
          action.channelId,
          action.dropId,
          action.commentId,
          true,
        );
        return;
      }

      // action.type === 'profile' stays on Profile tab and reveals Signed-In Profile
    },
    [
      appendCommentToDrop,
      applyToggleCommentSpark,
      applyToggleFollow,
      applyToggleTuneIn,
      showToast,
      tunedInLoomIds,
    ],
  );

  // Instant Live Feed Injection + Celebratory Toast (Drop into existing CTA)
  const handlePublishDrop = useCallback(
    (targetChannel: CtaChannel, newDrop: DropItem) => {
      // Re-read the live channel so the cap check is accurate at submit time.
      const liveChannel =
        channelsRef.current.find((ch) => ch.id === targetChannel.id) ??
        targetChannel;
      const limitState = getLoomLimitState(liveChannel);
      if (limitState.isClosed) {
        setQuickDropChannel(null);
        setQuickDropPicker(null);
        showToast({ message: getClosedToastMessage(liveChannel) }, 2800);
        return;
      }
      const claimedFinalSpot = limitState.spotsLeft === 1;

      const enrichedDrop: DropItem = {
        ...newDrop,
        views: newDrop.views ?? 1,
        commentAccess: newDrop.commentAccess ?? userSettingsRef.current.defaultComments,
      };

      setIsEmptyProfilePreview(false);
      // Every Drop secures the streak; dropping into a cooling own-Loom revives it.
      const securedMessage = secureStreakAfterDrop();
      const revived = revivePulseForChannel(targetChannel.id, true);
      const urgencyToast = [
        claimedFinalSpot
          ? 'Final spot claimed! This Loom is now full.'
          : null,
        securedMessage,
        revived ? 'Pulse revived — back in Trending.' : null,
      ]
        .filter(Boolean)
        .join(' · ');
      setChannelsState((prev) =>
        prev.map((ch) => {
          if (ch.id !== targetChannel.id) return ch;
          const nextTotalCount = ch.baseDropsCount + 1;
          const nextMomentumCount = ch.baseMomentumCount + 1;
          return {
            ...ch,
            baseDropsCount: nextTotalCount,
            totalDropsLabel: `${
              nextTotalCount >= 1000
                ? formatCompactCount(nextTotalCount)
                : nextTotalCount
            } ${nextTotalCount === 1 ? 'drop' : 'drops'}`,
            baseMomentumCount: nextMomentumCount,
            momentumText: `🔥 ${nextMomentumCount} people dropped in the last 5m`,
            drops: [enrichedDrop, ...ch.drops],
          };
        }),
      );

      setQuickDropChannel(null);
      setQuickDropPicker(null);

      const isPublishingFromCollectionViewer =
        profileViewerTarget?.channelId === targetChannel.id;
      const isPublishingFromGrid =
        gridDestinationChannelId === targetChannel.id;

      if (isPublishingFromCollectionViewer) {
        setProfileViewerTarget((prev) =>
          prev && prev.channelId === targetChannel.id
            ? {
                ...prev,
                dropId: enrichedDrop.id,
                orderedDropIds: prev.orderedDropIds
                  ? [enrichedDrop.id, ...prev.orderedDropIds]
                  : [enrichedDrop.id, ...targetChannel.drops.map((d) => d.id)],
              }
            : prev,
        );
      }

      const shareNewDrop = async () => {
        triggerLightHaptic();
        await copyTextToClipboard(
          `https://loom.app/${targetChannel.numericId}/drop/${enrichedDrop.id}`,
        );
        showToast(
          { message: 'Loom Drop link copied — ready to share' },
          2200,
        );
      };

      if (isPublishingFromGrid || isPublishingFromCollectionViewer) {
        if (isPublishingFromGrid) {
          setGridNewDropPulse((p) => p + 1);
        }
        showToast(
          {
            message:
              urgencyToast || `Live! Your drop joined ${targetChannel.title}`,
            actionLabel: 'Share',
            onAction: shareNewDrop,
          },
          4200,
        );
        return;
      }

      setChannelFocusSignal({
        channelId: targetChannel.id,
        targetDropIndex: 0,
        ts: Date.now(),
      });

      showToast(
        {
          message: urgencyToast || `Dropped into ${targetChannel.title}`,
          actionLabel: 'Share',
          onAction: shareNewDrop,
        },
        4200,
      );
    },
    [
      gridDestinationChannelId,
      profileViewerTarget?.channelId,
      revivePulseForChannel,
      secureStreakAfterDrop,
      showToast,
    ],
  );

  // Discover Catalogue & Recent Searches handlers
  const handleAddRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setDiscoverRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ];
      return next.slice(0, 6);
    });
  }, []);

  const handleRemoveRecentSearch = useCallback((term: string) => {
    setDiscoverRecentSearches((prev) =>
      prev.filter((item) => item.toLowerCase() !== term.toLowerCase()),
    );
  }, []);

  const handleClearRecentSearches = useCallback(() => {
    setDiscoverRecentSearches([]);
  }, []);

  const handleDismissDiscoverItem = useCallback((dismissKey: string) => {
    setDismissedDiscoverIds((prev) =>
      prev.includes(dismissKey) ? prev : [...prev, dismissKey],
    );
  }, []);

  // Jump straight to a CTA on Home (used by Duplicate Detector)
  const handleJumpToCta = useCallback(
    (channel: CtaChannel, dropIndex = 0) => {
      setDiscoverCatalogueSheet(null);
      setGridDestinationChannelId(null);
      setProfileViewerTarget(null);
      setActiveCreatorHandle(null);
      setAccessInfoChannelId(null);
      setEditAccessChannelId(null);
      setReadingTarget(null);
      setMediaPreviewDrop(null);
      setIsFollowingSheetOpen(false);
      setInsightsTarget(null);
      setLoomMenuChannel(null);
      setIsCreateLoomOpen(false);
      setActiveTab('home');
      setChannelFocusSignal({
        channelId: channel.id,
        targetDropIndex: dropIndex,
        ts: Date.now(),
      });
    },
    [],
  );

  // Discover empty search funnel -> Launch Create Loom with pre-filled title
  const handleLaunchFromSearch = useCallback(
    (prefillTitle: string) => {
      if (!user) {
        setPendingAuthAction({ type: 'create', prefillTitle });
        return;
      }
      setCreatePrefillTitle(prefillTitle);
      setIsCreateLoomOpen(true);
    },
    [user],
  );

  const handleShareArchitectInvite = useCallback(
    async (channel: CtaChannel) => {
      await copyTextToClipboard(`https://loom.app/${channel.numericId}`);
      showToast(
        { message: 'Architect invite link copied — invite the first 5 droppers!' },
        3200,
      );
    },
    [showToast],
  );

  // Launch a new CTA into Fresh and open its CTA Grid Destination Page.
  const handleLaunchLoom = useCallback(
    (newChannel: CtaChannel) => {
      const defaultComments = userSettingsRef.current.defaultComments;
      const stampedChannel: CtaChannel = {
        ...newChannel,
        numericId:
          newChannel.numericId || generateUniqueLoomId(channelsRef.current),
        drops: newChannel.drops.map((d) => ({
          ...d,
          commentAccess: d.commentAccess ?? defaultComments,
        })),
      };
      setIsEmptyProfilePreview(false);
      setChannelsState((prev) => [stampedChannel, ...prev]);
      setTunedInLoomIds((prev) =>
        prev.includes(stampedChannel.id) ? prev : [stampedChannel.id, ...prev],
      );
      setDiscoverCatalogueSheet(null);
      setIsCreateLoomOpen(false);
      setCreatePrefillTitle(undefined);
      setActiveTab('home');
      setChannelFocusSignal({
        channelId: stampedChannel.id,
        targetTab: 'fresh',
        targetDropIndex: 0,
        ts: Date.now(),
      });
      setGridDestinationChannelId(stampedChannel.id);
      // Seeding Drop #1 of a new Loom also counts as a Drop -> instant rescue.
      const securedMessage = secureStreakAfterDrop();
      showToast(
        {
          message:
            securedMessage ??
            `Loom live! Share ${stampedChannel.title} to start the crowd`,
          actionLabel: 'Share',
          onAction: () => handleShareArchitectInvite(stampedChannel),
        },
        4200,
      );
    },
    [handleShareArchitectInvite, secureStreakAfterDrop, showToast],
  );

  const handleShareProfileLink = useCallback(async () => {
    if (!user) return;
    const cleanHandle = user.handle.startsWith('@')
      ? user.handle.slice(1)
      : user.handle;
    await copyTextToClipboard(`https://loom.app/@${cleanHandle}`);
    showToast({ message: 'Profile link copied — share your Looms' }, 2400);
  }, [showToast, user]);

  const handleShareCreatorProfile = useCallback(
    async (handle: string) => {
      const cleanHandle = handle.startsWith('@') ? handle.slice(1) : handle;
      await copyTextToClipboard(`https://loom.app/@${cleanHandle}`);
      showToast({ message: `Profile link copied · @${cleanHandle}` }, 2400);
    },
    [showToast],
  );

  const handleShareLoomFromProfile = useCallback(
    async (channel: CtaChannel) => {
      await copyTextToClipboard(`https://loom.app/${channel.numericId}`);
      showToast({ message: `Invite link copied · ${channel.title}` }, 2400);
    },
    [showToast],
  );

  const handleShareDropFromProfile = useCallback(
    async (channel: CtaChannel, drop: DropItem) => {
      await copyTextToClipboard(
        `https://loom.app/${channel.numericId}/drop/${drop.id}`,
      );
      showToast({ message: 'Loom Drop link copied — ready to share' }, 2400);
    },
    [showToast],
  );

  const handleDeleteLoomFromProfile = useCallback(
    (channel: CtaChannel) => {
      setChannelsState((prev) => prev.filter((item) => item.id !== channel.id));
      setTunedInLoomIds((prev) => prev.filter((id) => id !== channel.id));
      setLoomMenuChannel(null);
      if (editAccessChannelId === channel.id) {
        setEditAccessChannelId(null);
      }
      if (accessInfoChannelId === channel.id) {
        setAccessInfoChannelId(null);
      }
      if (gridDestinationChannelId === channel.id) {
        setGridDestinationChannelId(null);
      }
      if (shareSheetChannelId === channel.id) {
        setShareSheetChannelId(null);
      }
      if (profileViewerTarget?.channelId === channel.id) {
        setProfileViewerTarget(null);
      }
      if (readingTarget?.channelId === channel.id) {
        setReadingTarget(null);
      }
      showToast({ message: `Deleted "${channel.title}"` }, 2400);
    },
    [
      accessInfoChannelId,
      editAccessChannelId,
      gridDestinationChannelId,
      profileViewerTarget?.channelId,
      readingTarget?.channelId,
      shareSheetChannelId,
      showToast,
    ],
  );

  const handleUpdateLoomDropAccess = useCallback(
    (
      channelId: string,
      nextAccess: DropAccessMode,
      nextAllowedDroppers: string[],
    ) => {
      setChannelsState((prev) =>
        prev.map((ch) =>
          ch.id === channelId
            ? {
                ...ch,
                dropAccess: nextAccess,
                allowedDroppers:
                  nextAccess === 'selected' ? nextAllowedDroppers : [],
              }
            : ch,
        ),
      );
      setEditAccessChannelId(null);
      const label = formatDropAccessSelectorLabel(
        nextAccess,
        nextAllowedDroppers.length,
      );
      showToast({ message: `Drop access updated · ${label}` }, 2400);
    },
    [showToast],
  );

  const handleDeleteDropFromProfile = useCallback(
    (channel: CtaChannel, drop: DropItem) => {
      setChannelsState((prev) =>
        prev.map((ch) => {
          if (ch.id !== channel.id) return ch;
          const remainingDrops = ch.drops.filter((d) => d.id !== drop.id);
          const nextTotalCount = Math.max(0, ch.baseDropsCount - 1);
          return {
            ...ch,
            baseDropsCount: nextTotalCount,
            totalDropsLabel: `${
              nextTotalCount >= 1000
                ? formatCompactCount(nextTotalCount)
                : nextTotalCount
            } ${nextTotalCount === 1 ? 'drop' : 'drops'}`,
            drops: remainingDrops,
          };
        }),
      );
      setNotifications((prev) => prev.filter((n) => n.dropId !== drop.id));
      setProfileViewerTarget(null);
      if (readingTarget?.dropId === drop.id) {
        setReadingTarget(null);
      }
      if (mediaPreviewDrop?.id === drop.id) {
        setMediaPreviewDrop(null);
      }
      showToast({ message: 'Drop deleted — Profile updated' }, 2400);
    },
    [mediaPreviewDrop?.id, readingTarget?.dropId, showToast],
  );

  // Step 4 Section 3: Simulate Shared CTA Deep-Link QA flow
  const handleSimulateDeepLink = useCallback(() => {
    const deepLinkTarget =
      channelsState.find((ch) => ch.id === 'cta-city') ??
      channelsState[channelsState.length - 1] ??
      channelsState[0];

    setIsSettingsOpen(false);
    setDiscoverCatalogueSheet(null);
    setGridDestinationChannelId(null);
    setProfileViewerTarget(null);
    setActiveCreatorHandle(null);
    setAccessInfoChannelId(null);
    setEditAccessChannelId(null);
    setShareSheetChannelId(null);
    setReadingTarget(null);
    setCommentsTarget(null);
    setMediaPreviewDrop(null);
    setIsFollowingSheetOpen(false);
    setInsightsTarget(null);
    setLoomMenuChannel(null);
    if (!deepLinkTarget) return;

    setActiveTab('home');
    setChannelFocusSignal({
      channelId: deepLinkTarget.id,
      targetDropIndex: 0,
      ts: Date.now(),
    });
    showToast(
      { message: `Opened shared Loom link · ${deepLinkTarget.title}` },
      3000,
    );
  }, [channelsState, showToast]);

  const handleOpenShareSheet = useCallback((channel: CtaChannel) => {
    setShareSheetChannelId(channel.id);
  }, []);

  /** Cooling-nudge Share: copies link AND instantly revives an owned cooling Loom. */
  const handleCoolingShare = useCallback(
    (channel: CtaChannel) => {
      void copyTextToClipboard(`https://loom.app/${channel.numericId}`);
      const revived = revivePulseForChannel(channel.id);
      if (!revived) {
        showToast({ message: 'Loom link copied — ready to share' }, 2400);
      }
    },
    [revivePulseForChannel, showToast],
  );

  const handleUpdateSettings = useCallback(
    (updater: (prev: UserSettings) => UserSettings) => {
      const prev = userSettingsRef.current;
      const next = updater(prev);
      userSettingsRef.current = next;
      setUserSettings(next);
      if (next.hapticsEnabled !== prev.hapticsEnabled) {
        setHapticsEnabled(next.hapticsEnabled);
      }
      if (next.startMuted !== prev.startMuted) {
        setIsHomeFeedMuted(next.startMuted);
        setIsProfileViewerMuted(next.startMuted);
        setIsMediaPreviewMuted(next.startMuted);
      }
    },
    [],
  );

  const handleSaveProfile = useCallback(
    (payload: ProfileEditPayload) => {
      const current = userRef.current;
      if (!current) return;
      const oldHandle = current.handle;
      const nextUser: LoomUser = {
        ...current,
        displayName: payload.displayName,
        handle: payload.handle,
        tagline: payload.tagline,
        initials: payload.initials,
        avatarColor: payload.avatarColor,
      };
      setUser(nextUser);
      setChannelsState((prev) =>
        prev.map((ch) => {
          const isOwned = ch.architectHandle === oldHandle;
          let dropsChanged = false;
          const nextDrops = ch.drops.map((d) => {
            const isAuthored = d.author.handle === oldHandle;
            let commentsChanged = false;
            const nextComments = d.comments?.map((c) => {
              if (c.authorHandle !== oldHandle) return c;
              commentsChanged = true;
              return {
                ...c,
                authorHandle: payload.handle,
                authorName: payload.displayName,
              };
            });
            if (!isAuthored && !commentsChanged) return d;
            dropsChanged = true;
            return {
              ...d,
              author: isAuthored
                ? {
                    ...d.author,
                    handle: payload.handle,
                    initials: payload.initials,
                    avatarColor: payload.avatarColor,
                  }
                : d.author,
              comments: nextComments ?? d.comments,
            };
          });
          if (!isOwned && !dropsChanged) return ch;
          return {
            ...ch,
            architectHandle: isOwned ? payload.handle : ch.architectHandle,
            drops: nextDrops,
          };
        }),
      );
      showToast({ message: 'Profile updated' }, 2200);
    },
    [showToast],
  );

  const handleLogOut = useCallback(() => {
    setIsSettingsOpen(false);
    setDiscoverCatalogueSheet(null);
    setProfileViewerTarget(null);
    setActiveCreatorHandle(null);
    setEditAccessChannelId(null);
    setShareSheetChannelId(null);
    setReadingTarget(null);
    setCommentsTarget(null);
    setMediaPreviewDrop(null);
    setIsFollowingSheetOpen(false);
    setInsightsTarget(null);
    setLoomMenuChannel(null);
    setUser(null);
    setSparkedMap({});
    setIsEmptyProfilePreview(false);
    showToast({ message: 'Signed out — browsing in Guest Mode' }, 2400);
  }, [showToast]);

  const handleDeleteAccount = useCallback(() => {
    setIsSettingsOpen(false);
    setDiscoverCatalogueSheet(null);
    setGridDestinationChannelId(null);
    setProfileViewerTarget(null);
    setActiveCreatorHandle(null);
    setAccessInfoChannelId(null);
    setEditAccessChannelId(null);
    setShareSheetChannelId(null);
    setReadingTarget(null);
    setCommentsTarget(null);
    setMediaPreviewDrop(null);
    setIsFollowingSheetOpen(false);
    setInsightsTarget(null);
    setLoomMenuChannel(null);
    setUser(null);
    setChannelsState(CTA_CHANNELS);
    setNotifications(INITIAL_PULSE_NOTIFICATIONS);
    setPulseUrgencyAcknowledged(false);
    setCurrentUserStreak({
      streakDays: 0,
      hasDroppedToday: false,
      streakExpiresAt: Date.now(),
    });
    setSparkedMap({});
    setFollowedCreators(INITIAL_FOLLOWED_CREATORS);
    setTunedInLoomIds(INITIAL_TUNED_IN_LOOMS);
    setUserSettings(DEFAULT_USER_SETTINGS);
    setHapticsEnabled(DEFAULT_USER_SETTINGS.hapticsEnabled);
    setIsHomeFeedMuted(DEFAULT_USER_SETTINGS.startMuted);
    setIsProfileViewerMuted(DEFAULT_USER_SETTINGS.startMuted);
    setIsMediaPreviewMuted(DEFAULT_USER_SETTINGS.startMuted);
    setIsEmptyProfilePreview(false);
    showToast({ message: 'Account deleted — demo data reset' }, 2800);
  }, [showToast]);

  const handleUnblockHandle = useCallback(
    (handle: string) => {
      setUserSettings((prev) => ({
        ...prev,
        blockedHandles: prev.blockedHandles.filter((h) => h !== handle),
      }));
      showToast({ message: `Unblocked ${handle}` }, 2200);
    },
    [showToast],
  );

  const handleUnhideLoom = useCallback(
    (channelId: string) => {
      const target = channelsRef.current.find((ch) => ch.id === channelId);
      setUserSettings((prev) => ({
        ...prev,
        hiddenLoomIds: prev.hiddenLoomIds.filter((id) => id !== channelId),
      }));
      showToast(
        {
          message: target
            ? `Unhid ${target.title}`
            : 'Loom restored to Weave',
        },
        2200,
      );
    },
    [showToast],
  );

  const handleSubmitBugReport = useCallback(
    (_message: string) => {
      showToast({ message: 'Thanks — report logged' }, 2400);
    },
    [showToast],
  );

  const handleToggleEmptyPreview = useCallback(() => {
    triggerLightHaptic();
    setIsSettingsOpen(false);
    setIsEmptyProfilePreview((prev) => {
      const next = !prev;
      showToast(
        {
          message: next
            ? 'Previewing Empty Profile State'
            : 'Restored Pre-Seeded Profile Data',
        },
        2200,
      );
      return next;
    });
  }, [showToast]);

  // Developer QA: Replay the full 2.4s intro splash over Home CTA #1
  const handleReplaySplash = useCallback(() => {
    triggerLightHaptic();
    setIsSettingsOpen(false);
    setDiscoverCatalogueSheet(null);
    setGridDestinationChannelId(null);
    setProfileViewerTarget(null);
    setActiveCreatorHandle(null);
    setAccessInfoChannelId(null);
    setEditAccessChannelId(null);
    setShareSheetChannelId(null);
    setReadingTarget(null);
    setCommentsTarget(null);
    setMediaPreviewDrop(null);
    setIsFollowingSheetOpen(false);
    setInsightsTarget(null);
    setLoomMenuChannel(null);
    setActiveTab('home');
    const firstChannel = channelsState[0];
    if (firstChannel) {
      setChannelFocusSignal({
        channelId: firstChannel.id,
        targetTab: 'trending',
        targetDropIndex: 0,
        ts: Date.now(),
      });
    }
    setSplashFinished(false);
    setSplashReplayKey((k) => k + 1);
  }, [channelsState]);

  const handleSplashComplete = useCallback(() => {
    setSplashFinished(true);
  }, []);

  const handleToggleHomeMute = useCallback(() => {
    const next = !userSettingsRef.current.startMuted;
    const nextSettings = { ...userSettingsRef.current, startMuted: next };
    userSettingsRef.current = nextSettings;
    setUserSettings(nextSettings);
    setIsHomeFeedMuted(next);
    setIsProfileViewerMuted(next);
    setIsMediaPreviewMuted(next);
  }, []);

  const handleOpenReadingView = useCallback((ch: CtaChannel, drop: DropItem) => {
    setReadingTarget({ channelId: ch.id, dropId: drop.id });
  }, []);

  const handleOpenMediaPreview = useCallback((drop: DropItem) => {
    setMediaPreviewDrop(drop);
  }, []);

  const handleOpenOwnVideoMenu = useCallback((ch: CtaChannel, drop: DropItem) => {
    setProfileViewerTarget({
      channelId: ch.id,
      dropId: drop.id,
      orderedDropIds: ch.drops.map((item) => item.id),
    });
  }, []);

  const handleOpenHomeFullscreenVideo = useCallback(
    (ch: CtaChannel, drop: DropItem, snap: VideoPlaybackSnapshot) => {
      setFullscreenVideoSession({
        ...snap,
        drop,
        channelTitle: ch.title,
        source: 'home',
      });
    },
    [],
  );

  const handleShowToastSimple = useCallback(
    (payload: ToastPayload) => showToast(payload),
    [showToast],
  );

  const handleOpenSeeAll = useCallback(
    (payload: DiscoverCatalogueModalPayload) => {
      setDiscoverCatalogueSheet(payload);
    },
    [],
  );

  const handleCloseDiscoverSeeAll = useCallback(() => {
    setDiscoverCatalogueSheet(null);
  }, []);

  const handleRemoveDiscoverCreator = useCallback(
    (handle: string) => handleDismissDiscoverItem(`creator:${handle}`),
    [handleDismissDiscoverItem],
  );

  const handleRemoveDiscoverLoom = useCallback(
    (channelId: string) => handleDismissDiscoverItem(`loom:${channelId}`),
    [handleDismissDiscoverItem],
  );

  const handleRequestProfileSignIn = useCallback(() => {
    setPendingAuthAction({ type: 'profile' });
  }, []);

  const handleOpenSettings = useCallback(() => {
    setIsSettingsOpen(true);
  }, []);

  const handleOpenFollowingSheet = useCallback(() => {
    setIsFollowingSheetOpen(true);
  }, []);

  const handleOpenOwnInsights = useCallback(() => {
    if (user) {
      setInsightsTarget({ handle: user.handle, isOwnProfile: true });
    }
  }, [user]);

  const handleOpenLoomMenu = useCallback((ch: CtaChannel) => {
    setLoomMenuChannel(ch);
  }, []);

  const handleSelectDropFromProfile = useCallback(
    (ch: CtaChannel, drop: DropItem) => {
      setProfileViewerTarget({
        channelId: ch.id,
        dropId: drop.id,
        orderedDropIds: ch.drops.map((item) => item.id),
      });
    },
    [],
  );

  const handleOpenPulseDropComments = useCallback(
    (ch: CtaChannel, drop: DropItem) => {
      setProfileViewerTarget({
        channelId: ch.id,
        dropId: drop.id,
        orderedDropIds: ch.drops.map((item) => item.id),
      });
      setCommentsTarget({ channelId: ch.id, dropId: drop.id });
    },
    [],
  );

  const handleMarkNotificationRead = useCallback((notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId && !n.isRead ? { ...n, isRead: true } : n,
      ),
    );
  }, []);

  const handleMarkAllNotificationsRead = useCallback(() => {
    setNotifications((prev) =>
      prev.some((n) => !n.isRead)
        ? prev.map((n) => (n.isRead ? n : { ...n, isRead: true }))
        : prev,
    );
    setPulseUrgencyAcknowledged(true);
  }, []);

  const handleLaunchFirstLoom = useCallback(() => {
    if (!user) {
      setPendingAuthAction({ type: 'create' });
      return;
    }
    setCreatePrefillTitle(undefined);
    setIsCreateLoomOpen(true);
  }, [user]);

  const handleExploreTrending = useCallback(() => {
    setActiveTab('discover');
  }, []);

  const handleCloseGridDestination = useCallback(() => {
    setGridDestinationChannelId(null);
  }, []);

  const handleOpenDropFromGrid = useCallback(
    (ch: CtaChannel, drop: DropItem, orderedDropIds: string[]) => {
      setProfileViewerTarget({
        channelId: ch.id,
        dropId: drop.id,
        orderedDropIds,
      });
    },
    [],
  );

  const handleOpenAccessInfo = useCallback((ch: CtaChannel) => {
    setAccessInfoChannelId(ch.id);
  }, []);

  const fullscreenSourceRef = useRef<'home' | 'viewer' | 'reading' | undefined>(
    undefined,
  );
  fullscreenSourceRef.current = fullscreenVideoSession?.source;

  const handleToggleFullscreenMute = useCallback(() => {
    handleToggleHomeMute();
  }, [handleToggleHomeMute]);

  const handleCloseFullscreenSync = useCallback(
    (snap: VideoPlaybackSnapshot & { dropId: string }) => {
      setFullscreenVideoSession(null);
      setVideoSyncSignal({ ...snap, ts: Date.now() });
    },
    [],
  );

  const unreadPulseCount = useMemo(() => {
    const channelById = new Map(visibleChannels.map((ch) => [ch.id, ch]));
    let count = 0;
    for (const n of visibleNotifications) {
      if (n.isRead) continue;
      if (n.kind === 'follow') {
        count += 1;
        continue;
      }
      const ch = n.channelId ? channelById.get(n.channelId) : undefined;
      if (!ch) continue;
      if (n.dropId && !ch.drops.some((d) => d.id === n.dropId)) continue;
      count += 1;
    }
    return count;
  }, [visibleChannels, visibleNotifications]);

  const hasActiveUrgencyAlert = useMemo(() => {
    const now = Date.now();
    const prefs = userSettings.urgencyAlerts;
    if (prefs.streakAtRisk && user && isStreakAtRisk(currentUserStreak, now)) {
      return true;
    }
    for (const ch of visibleChannels) {
      if (
        prefs.pulseCooling &&
        user &&
        ch.architectHandle === user.handle &&
        ch.pulseStatus === 'cooling'
      ) {
        return true;
      }
      if (!prefs.flashClosing) continue;
      if (closedLoomIds.includes(ch.id)) continue;
      const limit = getLoomLimitState(ch, now);
      if (limit.isClosed) continue;
      if (isFlashLoom(ch) || (limit.spotsLeft != null && limit.spotsLeft <= 3)) {
        return true;
      }
    }
    return false;
  }, [
    closedLoomIds,
    currentUserStreak,
    user,
    userSettings.urgencyAlerts,
    visibleChannels,
  ]);

  const hasUnreadPulse =
    unreadPulseCount > 0 ||
    (hasActiveUrgencyAlert &&
      !pulseUrgencyAcknowledged &&
      !userSettings.quietHoursEnabled);

  useEffect(() => {
    if (activeTab === 'pulse' && unreadPulseCount === 0 && !pulseUrgencyAcknowledged) {
      setPulseUrgencyAcknowledged(true);
    }
  }, [activeTab, pulseUrgencyAcknowledged, unreadPulseCount]);

  const isOverlayOpen =
    discoverCatalogueSheet !== null ||
    gridDestinationChannel !== null ||
    profileViewerEntry !== null ||
    activeCreatorHandle !== null ||
    accessInfoChannel !== null ||
    editAccessChannel !== null ||
    shareSheetChannel !== null ||
    readingEntry !== null ||
    commentsEntry !== null ||
    mediaPreviewDrop !== null ||
    fullscreenVideoSession !== null ||
    isFollowingSheetOpen ||
    insightsTarget !== null ||
    loomMenuChannel !== null ||
    pendingAuthAction !== null ||
    quickDropChannel !== null ||
    isCreateLoomOpen ||
    isSettingsOpen;

  return (
    <View style={styles.fill}>
      <StatusBar style="light" />

      {/* Root Tabs stay permanently mounted for zero-jank 120ms switches & preserved scroll state */}
      <PersistentTabScene isActive={activeTab === 'home'}>
        <HomeFeedScreen
          insets={insets}
          navHeight={navHeight}
          isFocused={activeTab === 'home'}
          splashFinished={splashFinished}
          splashReplayKey={splashReplayKey}
          activeAppTab={activeTab}
          channelsData={visibleChannels}
          sparkedMap={sparkedMap}
          followedCreators={effectiveFollowedCreators}
          tunedInLoomIds={effectiveTunedInLoomIds}
          currentUserHandle={user?.handle ?? null}
          closedLoomIds={closedLoomIds}
          onCountdownExpire={handleCountdownExpire}
          isOverlayOpen={isOverlayOpen}
          autoplayEnabled={userSettings.autoplayMode !== 'off'}
          hiddenLoomIds={userSettings.hiddenLoomIds}
          isMuted={isHomeFeedMuted}
          onToggleMute={handleToggleHomeMute}
          videoSyncSignal={videoSyncSignal}
          channelFocusSignal={channelFocusSignal}
          onRequestSpark={handleRequestSpark}
          onRequestDrop={handleOpenCtaGrid}
          onToggleTuneIn={handleRequestTuneIn}
          onQuickFollowCreator={handleRequestFollow}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onOpenReadingView={handleOpenReadingView}
          onOpenMediaPreview={handleOpenMediaPreview}
          onOpenComments={handleOpenComments}
          onOpenOwnVideoMenu={handleOpenOwnVideoMenu}
          onOpenFullscreenVideo={handleOpenHomeFullscreenVideo}
          onShareChannel={handleOpenShareSheet}
          onShowToast={handleShowToastSimple}
        />
      </PersistentTabScene>

      {/* Discover Catalogue & Dual-Entity Search Screen (mounted permanently) */}
      <PersistentTabScene isActive={activeTab === 'discover'}>
        <DiscoverScreen
          insets={insets}
          navHeight={navHeight}
          channelsData={visibleChannels}
          sparkedMap={sparkedMap}
          followedCreators={effectiveFollowedCreators}
          tunedInLoomIds={effectiveTunedInLoomIds}
          currentUserHandle={user?.handle ?? null}
          recentSearches={discoverRecentSearches}
          dismissedDiscoverIds={dismissedDiscoverIds}
          onAddRecentSearch={handleAddRecentSearch}
          onRemoveRecentSearch={handleRemoveRecentSearch}
          onClearRecentSearches={handleClearRecentSearches}
          onDismissDiscoverItem={handleDismissDiscoverItem}
          onOpenSeeAll={handleOpenSeeAll}
          onSelectCta={handleOpenCtaGrid}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onToggleFollow={handleRequestFollow}
          onToggleTuneIn={handleRequestTuneIn}
          onLaunchFromSearch={handleLaunchFromSearch}
        />
      </PersistentTabScene>

      {/* Pulse — Unified Urgency Alerts & Social Notifications Hub (mounted permanently) */}
      <PersistentTabScene isActive={activeTab === 'pulse'}>
        <PulseScreen
          insets={insets}
          navHeight={navHeight}
          channelsData={visibleChannels}
          notifications={visibleNotifications}
          followedCreators={effectiveFollowedCreators}
          tunedInLoomIds={effectiveTunedInLoomIds}
          currentUserHandle={user?.handle ?? null}
          currentUserStreak={currentUserStreak}
          closedLoomIds={closedLoomIds}
          urgencyPreferences={userSettings.urgencyAlerts}
          quietHoursEnabled={userSettings.quietHoursEnabled}
          onCountdownExpire={handleCountdownExpire}
          onStreakExpire={handleStreakExpire}
          onStreakDrop={handleStreakDrop}
          onCoolingDrop={handleCoolingDrop}
          onCoolingShare={handleCoolingShare}
          onMarkRead={handleMarkNotificationRead}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onSelectLoom={handleOpenCtaGrid}
          onOpenDrop={handleSelectDropFromProfile}
          onOpenDropComments={handleOpenPulseDropComments}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onToggleFollow={handleRequestFollow}
        />
      </PersistentTabScene>

      {/* Pre-Seeded Architect Profile Screen (mounted permanently) */}
      <PersistentTabScene isActive={activeTab === 'profile'}>
        <ProfileScreen
          insets={insets}
          navHeight={navHeight}
          user={user}
          channelsData={channelsState}
          sparkedMap={sparkedMap}
          followedCreators={effectiveFollowedCreators}
          tunedInLoomIds={effectiveTunedInLoomIds}
          isEmptyPreview={isEmptyProfilePreview}
          showStreakOnProfile={userSettings.showStreakOnProfile}
          currentUserStreak={currentUserStreak}
          closedLoomIds={closedLoomIds}
          onCountdownExpire={handleCountdownExpire}
          onStreakExpire={handleStreakExpire}
          onStreakDrop={handleStreakDrop}
          onCoolingDrop={handleCoolingDrop}
          onCoolingShare={handleCoolingShare}
          onRequestSignIn={handleRequestProfileSignIn}
          onShareProfile={handleShareProfileLink}
          onOpenSettings={handleOpenSettings}
          onOpenFollowingSheet={handleOpenFollowingSheet}
          onOpenInsights={handleOpenOwnInsights}
          onToggleTuneIn={handleRequestTuneIn}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onShareLoom={handleOpenShareSheet}
          onSelectLoom={handleOpenCtaGrid}
          onOpenLoomMenu={handleOpenLoomMenu}
          onSelectDrop={handleSelectDropFromProfile}
          onLaunchFirstLoom={handleLaunchFirstLoom}
          onExploreTrending={handleExploreTrending}
        />
      </PersistentTabScene>

      {/* Zone E: Minimal Symmetric 5-Tab Bottom Navigation Bar */}
      <BottomNavBar
        insets={insets}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        hasUnreadPulse={hasUnreadPulse}
      />

      {/* Discover "See all" 2-Column Catalogue Sub-View (zIndex 62) */}
      <DiscoverCatalogueModal
        visible={discoverCatalogueSheet !== null}
        payload={discoverCatalogueSheet}
        insets={insets}
        followedCreators={effectiveFollowedCreators}
        tunedInLoomIds={effectiveTunedInLoomIds}
        dismissedDiscoverIds={dismissedDiscoverIds}
        isHigherModalOpen={
          gridDestinationChannel !== null ||
          profileViewerEntry !== null ||
          activeCreatorHandle !== null ||
          accessInfoChannel !== null ||
          pendingAuthAction !== null ||
          isCreateLoomOpen
        }
        onClose={handleCloseDiscoverSeeAll}
        onPressCreator={handleOpenCreatorProfile}
        onPressLoom={handleOpenCtaGrid}
        onToggleFollow={handleRequestFollow}
        onToggleTuneIn={handleRequestTuneIn}
        onRemoveCreator={handleRemoveDiscoverCreator}
        onRemoveLoom={handleRemoveDiscoverLoom}
      />

      {/* Profile Full-Screen Drop Viewer Overlay */}
      <ProfileDropViewerModal
        entry={profileViewerEntry}
        insets={insets}
        sparkedMap={sparkedMap}
        closedLoomIds={closedLoomIds}
        onCountdownExpire={handleCountdownExpire}
        onWindowClosedPress={handleWindowClosedPress}
        isMuted={isProfileViewerMuted}
        followedCreators={effectiveFollowedCreators}
        currentUserHandle={user?.handle ?? null}
        isPlaybackBlocked={isViewerPlaybackBlocked}
        autoplayEnabled={userSettings.autoplayMode !== 'off'}
        onToggleMute={handleToggleHomeMute}
        onClose={() => setProfileViewerTarget(null)}
        onRequestSpark={handleRequestSpark}
        onShareDrop={handleShareDropFromProfile}
        onOpenCreatorProfile={handleOpenCreatorProfile}
        onQuickFollowCreator={handleRequestFollow}
        onOpenParentGrid={(ch) => {
          setProfileViewerTarget(null);
          handleOpenCtaGrid(ch);
        }}
        onDeleteDrop={handleDeleteDropFromProfile}
        onRequestDrop={handleRequestDrop}
        onFollowToDrop={handleFollowToDrop}
        onOpenAccessInfo={(ch) => setAccessInfoChannelId(ch.id)}
        onOpenReadingView={(ch, drop) =>
          setReadingTarget({ channelId: ch.id, dropId: drop.id })
        }
        onOpenMediaPreview={(drop) => setMediaPreviewDrop(drop)}
        onOpenComments={handleOpenComments}
        videoSyncSignal={videoSyncSignal}
        onOpenFullscreenVideo={(ch, drop, snap) =>
          setFullscreenVideoSession({
            ...snap,
            drop,
            channelTitle: ch.title,
            source: 'viewer',
          })
        }
      />

      {/* Full-Screen CTA Grid Destination Page (Explore Collection -> Pinned Upload) */}
      <CtaGridDestinationModal
        channel={gridDestinationChannel}
        insets={insets}
        sparkedMap={sparkedMap}
        closedLoomIds={closedLoomIds}
        onCountdownExpire={handleCountdownExpire}
        onWindowClosedPress={handleWindowClosedPress}
        onCoolingDrop={handleCoolingDrop}
        onCoolingShare={handleCoolingShare}
        isDetailOpen={profileViewerTarget !== null}
        isHigherModalOpen={
          activeCreatorHandle !== null ||
          accessInfoChannel !== null ||
          editAccessChannel !== null ||
          shareSheetChannel !== null ||
          readingEntry !== null ||
          commentsEntry !== null ||
          mediaPreviewDrop !== null ||
          fullscreenVideoSession !== null ||
          shareSheetChannel !== null ||
          insightsTarget !== null ||
          pendingAuthAction !== null ||
          quickDropChannel !== null ||
          isCreateLoomOpen ||
          isSettingsOpen
        }
        newDropPulse={gridNewDropPulse}
        isTunedIn={
          gridDestinationChannel
            ? effectiveTunedInLoomIds.includes(gridDestinationChannel.id)
            : false
        }
        followedCreators={effectiveFollowedCreators}
        currentUserHandle={user?.handle ?? null}
        onClose={handleCloseGridDestination}
        onShareCta={handleOpenShareSheet}
        onRequestSpark={handleRequestSpark}
        onOpenDrop={handleOpenDropFromGrid}
        onRequestUpload={handleRequestDrop}
        onRequestUploadWithPicker={handleRequestDrop}
        onToggleTuneIn={handleRequestTuneIn}
        onFollowToDrop={handleFollowToDrop}
        onOpenAccessInfo={handleOpenAccessInfo}
        onOpenCreatorProfile={handleOpenCreatorProfile}
        onQuickFollowCreator={handleRequestFollow}
      />

      {/* Restricted Loom Info & Allowed Droppers Bottom Sheet (zIndex 80) */}
      <DropAccessInfoSheet
        channel={accessInfoChannel}
        channelsData={channelsState}
        insets={insets}
        isTunedIn={
          accessInfoChannel
            ? effectiveTunedInLoomIds.includes(accessInfoChannel.id)
            : false
        }
        followedCreators={effectiveFollowedCreators}
        currentUserHandle={user?.handle ?? null}
        isHigherModalOpen={
          activeCreatorHandle !== null ||
          readingEntry !== null ||
          mediaPreviewDrop !== null ||
          fullscreenVideoSession !== null ||
          shareSheetChannel !== null ||
          insightsTarget !== null ||
          pendingAuthAction !== null ||
          quickDropChannel !== null ||
          isCreateLoomOpen ||
          isSettingsOpen
        }
        onClose={() => setAccessInfoChannelId(null)}
        onOpenCreatorProfile={handleOpenCreatorProfile}
        onToggleTuneIn={handleRequestTuneIn}
        onFollowToDrop={handleFollowToDrop}
      />

      {/* Dual Relationship: Creator Profile Modal (Other Users & Architects) */}
      <CreatorProfileModal
        creatorHandle={activeCreatorHandle}
        insets={insets}
        channelsData={channelsState}
        followedCreators={effectiveFollowedCreators}
        tunedInLoomIds={effectiveTunedInLoomIds}
        sparkedMap={sparkedMap}
        zIndex={creatorProfileAboveComments ? 95 : 82}
        isHigherModalOpen={
          (!creatorProfileAboveComments &&
            (readingEntry !== null || commentsEntry !== null)) ||
          mediaPreviewDrop !== null ||
          fullscreenVideoSession !== null ||
          shareSheetChannel !== null ||
          insightsTarget !== null ||
          pendingAuthAction !== null ||
          quickDropChannel !== null ||
          isCreateLoomOpen ||
          isSettingsOpen
        }
        onClose={() => {
          setActiveCreatorHandle(null);
          setCreatorProfileAboveComments(false);
        }}
        onToggleFollow={handleRequestFollow}
        onToggleTuneIn={handleRequestTuneIn}
        onOpenInsights={(handle) =>
          setInsightsTarget({ handle, isOwnProfile: false })
        }
        onShareCreator={handleShareCreatorProfile}
        onOpenLoomGrid={(ch) => {
          setActiveCreatorHandle(null);
          setAccessInfoChannelId(null);
          setProfileViewerTarget(null);
          setCommentsTarget(null);
          handleOpenCtaGrid(ch);
        }}
        onRequestSpark={handleRequestSpark}
        onShareCta={handleOpenShareSheet}
        onOpenReadingView={(ch, drop) =>
          setReadingTarget({ channelId: ch.id, dropId: drop.id })
        }
        onOpenMediaPreview={(drop) => setMediaPreviewDrop(drop)}
        onOpenComments={handleOpenComments}
      />

      {/* Distraction-Free Full Reading View Modal (from Home Feed / Collection Viewer) */}
      <DropReadingModal
        entry={readingEntry}
        insets={insets}
        sparkedMap={sparkedMap}
        isHigherModalOpen={
          commentsEntry !== null ||
          mediaPreviewDrop !== null ||
          fullscreenVideoSession !== null ||
          pendingAuthAction !== null ||
          isSettingsOpen
        }
        autoplayEnabled={userSettings.autoplayMode !== 'off'}
        isMuted={isMediaPreviewMuted}
        onToggleMute={handleToggleHomeMute}
        onClose={() => setReadingTarget(null)}
        onRequestSpark={handleRequestSpark}
        onShareDrop={handleShareDropFromProfile}
        onOpenCreatorProfile={(handle) => {
          setReadingTarget(null);
          handleOpenCreatorProfile(handle);
        }}
        onOpenMediaPreview={(drop) => setMediaPreviewDrop(drop)}
        onOpenComments={handleOpenComments}
        videoSyncSignal={videoSyncSignal}
        onOpenFullscreenVideo={(ch, drop, snap) =>
          setFullscreenVideoSession({
            ...snap,
            drop,
            channelTitle: ch.title,
            source: 'reading',
          })
        }
      />

      {/* Plain Comments sheet (zIndex 87) */}
      <CommentsSheetModal
        entry={commentsEntry}
        insets={insets}
        currentUserHandle={user?.handle ?? null}
        followedCreators={effectiveFollowedCreators}
        isHigherModalOpen={
          activeCreatorHandle !== null ||
          pendingAuthAction !== null ||
          fullscreenVideoSession !== null
        }
        publishedSignal={commentsPublishedSignal}
        onClose={handleCloseComments}
        onPostComment={handlePostComment}
        onToggleSpark={handleToggleCommentSpark}
        onOpenCreatorProfile={handleOpenCreatorFromComments}
      />

      {/* Dedicated Distraction-Free Fullscreen Video Cinema Modal */}
      <FullscreenVideoModal
        session={fullscreenVideoSession}
        insets={insets}
        isMuted={
          fullscreenVideoSession?.source === 'home'
            ? isHomeFeedMuted
            : fullscreenVideoSession?.source === 'viewer'
              ? isProfileViewerMuted
              : isMediaPreviewMuted
        }
        onToggleMute={handleToggleFullscreenMute}
        onCloseSync={handleCloseFullscreenSync}
      />

      {/* Full-Screen Attached Media Preview Modal */}
      <DropMediaPreviewModal
        drop={mediaPreviewDrop}
        insets={insets}
        isMuted={isMediaPreviewMuted}
        onToggleMute={handleToggleHomeMute}
        onClose={() => setMediaPreviewDrop(null)}
      />

      {/* Dual Relationship: Following Creators Sheet (from Profile pill) */}
      <FollowingCreatorsSheet
        visible={isFollowingSheetOpen}
        insets={insets}
        followedCreators={effectiveFollowedCreators}
        channelsData={channelsState}
        onClose={() => setIsFollowingSheetOpen(false)}
        onToggleFollow={handleRequestFollow}
        onOpenCreatorProfile={handleOpenCreatorProfile}
      />

      {/* Progressive Disclosure: Creator Insights Bottom Sheet */}
      <CreatorInsightsSheet
        visible={insightsTarget !== null}
        insets={insets}
        creatorHandle={insightsTarget?.handle ?? null}
        isOwnProfile={Boolean(insightsTarget?.isOwnProfile)}
        insights={insightsStats}
        zIndex={creatorProfileAboveComments ? 96 : 91}
        onClose={() => setInsightsTarget(null)}
      />

      {/* Profile My Looms ••• Action Sheet */}
      <LoomCardActionSheet
        channel={loomMenuChannel}
        insets={insets}
        onClose={() => setLoomMenuChannel(null)}
        onOpenGrid={(ch) => handleOpenCtaGrid(ch)}
        onCopyInvite={handleShareLoomFromProfile}
        onEditDropAccess={(ch) => setEditAccessChannelId(ch.id)}
        onConfirmDelete={handleDeleteLoomFromProfile}
      />

      {/* Profile Edit Drop Access Bottom Sheet */}
      <DropAccessSheet
        visible={editAccessChannel !== null}
        insets={insets}
        initialAccess={
          editAccessChannel ? getChannelDropAccess(editAccessChannel) : 'everyone'
        }
        initialAllowedDroppers={editAccessChannel?.allowedDroppers ?? []}
        contextTitle={editAccessChannel?.title}
        zIndex={95}
        onDismiss={() => setEditAccessChannelId(null)}
        onConfirm={(nextAccess, nextAllowed) => {
          if (!editAccessChannel) return;
          handleUpdateLoomDropAccess(
            editAccessChannel.id,
            nextAccess,
            nextAllowed,
          );
        }}
      />

      {/* Loom Share Sheet (Raw 8-digit Numeric ID + Link + Share) */}
      <ShareLoomSheet
        channel={shareSheetChannel}
        insets={insets}
        zIndex={96}
        onClose={() => setShareSheetChannelId(null)}
        onShowToast={(message) => showToast({ message }, 2200)}
      />

      {/* Just-In-Time 1-Tap Auth Bottom Sheet */}
      <AuthBottomSheet
        pendingAction={pendingAuthAction}
        insets={insets}
        onDismiss={() => setPendingAuthAction(null)}
        onAuthenticated={handleAuthenticated}
      />

      {/* Unified Quick Drop Modal */}
      <QuickDropModal
        channel={quickDropChannel}
        user={user}
        insets={insets}
        initialMediaPicker={quickDropPicker}
        onClose={() => {
          setQuickDropChannel(null);
          setQuickDropPicker(null);
        }}
        onPublishDrop={handlePublishDrop}
      />

      {/* Step 3: 2-Step Create Loom (CTA Architect) Modal */}
      <CreateLoomModal
        visible={isCreateLoomOpen}
        user={user}
        existingChannels={channelsState}
        initialTitle={createPrefillTitle}
        defaultDropAccess={userSettings.defaultDropAccess}
        followedCreators={effectiveFollowedCreators}
        insets={insets}
        onClose={() => {
          setIsCreateLoomOpen(false);
          setCreatePrefillTitle(undefined);
        }}
        onJoinExistingCta={(ch) => handleJumpToCta(ch, 0)}
        onLaunchLoom={handleLaunchLoom}
      />

      {/* Full-Screen Obsidian Settings Experience (zIndex 88; sub-sheets 94) */}
      <SettingsScreenModal
        visible={isSettingsOpen}
        insets={insets}
        user={user}
        settings={userSettings}
        allChannels={channelsState}
        isEmptyPreview={isEmptyProfilePreview}
        isHigherModalOpen={pendingAuthAction !== null}
        onClose={() => setIsSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onRequestSignIn={handleRequestProfileSignIn}
        onSaveProfile={handleSaveProfile}
        onLogOut={handleLogOut}
        onDeleteAccount={handleDeleteAccount}
        onUnblockHandle={handleUnblockHandle}
        onUnhideLoom={handleUnhideLoom}
        onSubmitBugReport={handleSubmitBugReport}
        onReplaySplash={handleReplaySplash}
        onSimulateDeepLink={handleSimulateDeepLink}
        onToggleEmptyPreview={handleToggleEmptyPreview}
      />

      {/* Global Toast Notification (rendered above all screens, nav, & modals) */}
      <ToastBanner toast={toast} insets={insets} />

      {/* 2.4s obsidian launch splash cross-fading cleanly into live Home Feed */}
      {!splashFinished && (
        <SplashOverlay
          key={`splash-${splashReplayKey}`}
          onComplete={handleSplashComplete}
        />
      )}
    </View>
  );
}

export default function App() {
  const { width: windowWidth } = useWindowDimensions();
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    if (Platform.OS !== 'web') {
      SystemUI.setBackgroundColorAsync(COLORS.obsidian).catch(() => {});
    } else if (typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = COLORS.obsidian;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.backgroundColor = COLORS.obsidian;
      document.body.style.overflow = 'hidden';
      document.body.style.margin = '0';
    }
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontError, fontsLoaded]);

  if (!fontsLoaded && !fontError) {
    return <View style={styles.bootObsidian} />;
  }

  // Native keeps the exact original view hierarchy — no web shell wrappers.
  if (Platform.OS !== 'web') {
    return (
      <GestureHandlerRootView style={styles.container}>
        <SafeAreaProvider>
          <LoomAppContent />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  // Web: full-viewport ambient backdrop with a centered, phone-sized shell.
  // Every absolutely positioned screen, tab bar, overlay and sheet resolves
  // against this single positioned container, so nothing can span the monitor.
  const isCompactViewport = windowWidth <= MOBILE_SHELL_MAX_WIDTH;

  return (
    <View style={styles.webViewport}>
      <View
        style={[
          styles.webShell,
          !isCompactViewport && styles.webShellFramed,
        ]}
      >
        <GestureHandlerRootView style={styles.fill}>
          <SafeAreaProvider>
            <LoomAppContent />
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bootObsidian: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    overflow: 'hidden',
  },
  /** Fills whatever positioned parent it lives in (native root / web shell). */
  fill: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  /* ---- Web-only mobile viewport shell ---------------------------------- */
  webViewport: {
    flex: 1,
    width: '100%',
    height: '100dvh',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
    overflow: 'hidden',
  } as ViewStyle,
  webShell: {
    width: '100%',
    maxWidth: MOBILE_SHELL_MAX_WIDTH,
    height: '100%',
    alignSelf: 'center',
    backgroundColor: COLORS.obsidian,
    overflow: 'hidden',
    position: 'relative',
  } as ViewStyle,
  /** Desktop only (>= 430px): clean frame + soft elevation, never on mobile. */
  webShellFramed: {
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: 28,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.6,
    shadowRadius: 32,
    elevation: 12,
  } as ViewStyle,
});
