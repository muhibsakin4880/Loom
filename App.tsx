import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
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
import {
  CTA_CHANNELS,
  DEFAULT_SIGNED_IN_USER,
  INITIAL_FOLLOWED_CREATORS,
  INITIAL_TUNED_IN_LOOMS,
} from './src/data/mockFeed';
import {
  AppTab,
  CtaChannel,
  DropAccessMode,
  DropItem,
  LoomUser,
  MediaPickerKind,
  PendingAuthAction,
} from './src/types/loom';
import { SplashOverlay } from './src/components/splash/SplashOverlay';
import {
  ChannelFocusSignal,
  HomeFeedScreen,
} from './src/screens/HomeFeedScreen';
import { DiscoverScreen } from './src/screens/DiscoverScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import {
  BottomNavBar,
  getBottomNavHeight,
} from './src/components/nav/BottomNavBar';
import { AuthBottomSheet } from './src/components/auth/AuthBottomSheet';
import { QuickDropModal } from './src/components/drop/QuickDropModal';
import { CreateLoomModal } from './src/components/create/CreateLoomModal';
import { DropAccessSheet } from './src/components/common/DropAccessSheet';
import { CtaGridDestinationModal } from './src/components/grid/CtaGridDestinationModal';
import { DropAccessInfoSheet } from './src/components/grid/DropAccessInfoSheet';
import { CreatorInsightsSheet } from './src/components/profile/CreatorInsightsSheet';
import { CreatorProfileModal } from './src/components/profile/CreatorProfileModal';
import { FollowingCreatorsSheet } from './src/components/profile/FollowingCreatorsSheet';
import { LoomCardActionSheet } from './src/components/profile/LoomCardActionSheet';
import { ProfileDropViewerModal } from './src/components/profile/ProfileDropViewerModal';
import { ProfileSettingsSheet } from './src/components/profile/ProfileSettingsSheet';
import { DropMediaPreviewModal } from './src/components/feed/DropMediaPreviewModal';
import { DropReadingModal } from './src/components/feed/DropReadingModal';
import { ToastBanner, ToastPayload } from './src/components/feed/ToastBanner';
import {
  canUserDropIntoLoom,
  formatDropAccessSelectorLabel,
  getChannelDropAccess,
} from './src/utils/dropAccess';
import { formatCompactCount } from './src/utils/format';
import { triggerLightHaptic } from './src/utils/haptics';
import { computeCreatorInsights } from './src/utils/profileMetrics';

SplashScreen.preventAutoHideAsync().catch(() => {});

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
  const [readingTarget, setReadingTarget] = useState<{
    channelId: string;
    dropId: string;
  } | null>(null);
  const [mediaPreviewDrop, setMediaPreviewDrop] = useState<DropItem | null>(
    null,
  );
  const [isMediaPreviewMuted, setIsMediaPreviewMuted] = useState(true);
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

  const effectiveFollowedCreators = useMemo(
    () => (user ? followedCreators : []),
    [followedCreators, user],
  );
  const effectiveTunedInLoomIds = useMemo(
    () => (user ? tunedInLoomIds : []),
    [tunedInLoomIds, user],
  );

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

  const readingEntry = useMemo(() => {
    if (!readingTarget) return null;
    const ch = channelsState.find((item) => item.id === readingTarget.channelId);
    if (!ch) return null;
    const drop = ch.drops.find((item) => item.id === readingTarget.dropId);
    if (!drop) return null;
    return { channel: ch, drop };
  }, [channelsState, readingTarget]);

  const isViewerPlaybackBlocked =
    activeCreatorHandle !== null ||
    accessInfoChannel !== null ||
    editAccessChannel !== null ||
    readingEntry !== null ||
    mediaPreviewDrop !== null ||
    insightsTarget !== null ||
    pendingAuthAction !== null ||
    quickDropChannel !== null ||
    isCreateLoomOpen ||
    isSettingsOpen;

  const gridDestinationChannel = useMemo(
    () =>
      gridDestinationChannelId
        ? channelsState.find((ch) => ch.id === gridDestinationChannelId) ?? null
        : null,
    [channelsState, gridDestinationChannelId],
  );

  const profileViewerEntry = useMemo(() => {
    if (!profileViewerTarget) return null;
    const ch = channelsState.find(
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
  }, [channelsState, profileViewerTarget]);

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
      if (!user) {
        if (getChannelDropAccess(channel) === 'selected') {
          setAccessInfoChannelId(channel.id);
          return;
        }
        if (getChannelDropAccess(channel) === 'followers') {
          handleFollowToDrop(channel);
          return;
        }
        setPendingAuthAction({ type: 'drop', channel, initialMediaPicker });
        return;
      }
      if (!canUserDropIntoLoom(channel, user.handle, followedCreators)) {
        if (getChannelDropAccess(channel) === 'followers') {
          handleFollowToDrop(channel);
        } else {
          setAccessInfoChannelId(channel.id);
        }
        return;
      }
      setQuickDropPicker(initialMediaPicker);
      setQuickDropChannel(channel);
    },
    [followedCreators, handleFollowToDrop, user],
  );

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
    (creatorHandle: string) => {
      if (user && creatorHandle === user.handle) {
        setActiveCreatorHandle(null);
        setAccessInfoChannelId(null);
        setEditAccessChannelId(null);
        setReadingTarget(null);
        setMediaPreviewDrop(null);
        setGridDestinationChannelId(null);
        setProfileViewerTarget(null);
        setIsFollowingSheetOpen(false);
        setActiveTab('profile');
        return;
      }
      setIsFollowingSheetOpen(false);
      setActiveCreatorHandle(creatorHandle);
    },
    [user],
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

      // action.type === 'profile' stays on Profile tab and reveals Signed-In Profile
    },
    [applyToggleFollow, applyToggleTuneIn, showToast, tunedInLoomIds],
  );

  // Instant Live Feed Injection + Celebratory Toast (Drop into existing CTA)
  const handlePublishDrop = useCallback(
    (targetChannel: CtaChannel, newDrop: DropItem) => {
      const enrichedDrop: DropItem = {
        ...newDrop,
        views: newDrop.views ?? 1,
      };

      setIsEmptyProfilePreview(false);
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
        try {
          await Clipboard.setStringAsync(
            `https://loom.social/cta/${targetChannel.id}/drop/${enrichedDrop.id}`,
          );
        } catch {
          // Clipboard fallback ignored cleanly in restricted environments
        }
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
            message: `Live! Your drop joined ${targetChannel.title}`,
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
          message: `Live! Your drop joined ${targetChannel.title}`,
          actionLabel: 'Share',
          onAction: shareNewDrop,
        },
        4200,
      );
    },
    [gridDestinationChannelId, profileViewerTarget?.channelId, showToast],
  );

  // Jump straight to a CTA on Home (used by Duplicate Detector & Discover)
  const handleJumpToCta = useCallback(
    (channel: CtaChannel, dropIndex = 0) => {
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
      try {
        await Clipboard.setStringAsync(`https://loom.social/cta/${channel.id}`);
      } catch {
        // Clipboard fallback ignored cleanly
      }
      showToast(
        { message: 'Architect invite link copied — invite the first 5 droppers!' },
        3200,
      );
    },
    [showToast],
  );

  // Step 3: Launch brand-new CTA into Fresh feed & open its CTA Grid Destination Page
  const handleLaunchLoom = useCallback(
    (newChannel: CtaChannel) => {
      setIsEmptyProfilePreview(false);
      setChannelsState((prev) => [newChannel, ...prev]);
      setTunedInLoomIds((prev) =>
        prev.includes(newChannel.id) ? prev : [newChannel.id, ...prev],
      );
      setIsCreateLoomOpen(false);
      setCreatePrefillTitle(undefined);
      setActiveTab('home');
      setChannelFocusSignal({
        channelId: newChannel.id,
        targetTab: 'fresh',
        targetDropIndex: 0,
        ts: Date.now(),
      });
      setGridDestinationChannelId(newChannel.id);
      showToast(
        {
          message: `Loom live! Share ${newChannel.title} to start the crowd`,
          actionLabel: 'Share',
          onAction: () => handleShareArchitectInvite(newChannel),
        },
        4200,
      );
    },
    [handleShareArchitectInvite, showToast],
  );

  const handleShareProfileLink = useCallback(async () => {
    if (!user) return;
    const cleanHandle = user.handle.startsWith('@')
      ? user.handle.slice(1)
      : user.handle;
    try {
      await Clipboard.setStringAsync(`https://loom.social/@${cleanHandle}`);
    } catch {
      // Clipboard fallback ignored cleanly
    }
    showToast({ message: 'Profile link copied — share your Looms' }, 2400);
  }, [showToast, user]);

  const handleShareCreatorProfile = useCallback(
    async (handle: string) => {
      const cleanHandle = handle.startsWith('@') ? handle.slice(1) : handle;
      try {
        await Clipboard.setStringAsync(`https://loom.social/@${cleanHandle}`);
      } catch {
        // Clipboard fallback ignored cleanly
      }
      showToast({ message: `Profile link copied · @${cleanHandle}` }, 2400);
    },
    [showToast],
  );

  const handleShareLoomFromProfile = useCallback(
    async (channel: CtaChannel) => {
      try {
        await Clipboard.setStringAsync(`https://loom.social/cta/${channel.id}`);
      } catch {
        // Clipboard fallback ignored cleanly
      }
      showToast({ message: `Invite link copied · ${channel.title}` }, 2400);
    },
    [showToast],
  );

  const handleShareDropFromProfile = useCallback(
    async (channel: CtaChannel, drop: DropItem) => {
      try {
        await Clipboard.setStringAsync(
          `https://loom.social/cta/${channel.id}/drop/${drop.id}`,
        );
      } catch {
        // Clipboard fallback ignored cleanly
      }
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

  const handleShareCtaFromGrid = useCallback(
    async (channel: CtaChannel) => {
      try {
        await Clipboard.setStringAsync(`https://loom.social/cta/${channel.id}`);
      } catch {
        // Clipboard fallback ignored cleanly
      }
      showToast({ message: 'Loom CTA link copied — ready to share' }, 2400);
    },
    [showToast],
  );

  const handleToggleGuestMode = useCallback(() => {
    triggerLightHaptic();
    setIsSettingsOpen(false);
    setProfileViewerTarget(null);
    setActiveCreatorHandle(null);
    setEditAccessChannelId(null);
    setReadingTarget(null);
    setMediaPreviewDrop(null);
    setIsFollowingSheetOpen(false);
    setInsightsTarget(null);
    setLoomMenuChannel(null);
    if (user) {
      setUser(null);
      setSparkedMap({});
      setIsEmptyProfilePreview(false);
      showToast({ message: 'Switched to Guest Mode' }, 2200);
    } else {
      setUser(DEFAULT_SIGNED_IN_USER);
      showToast({ message: 'Signed back in as @you' }, 2200);
    }
  }, [showToast, user]);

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

  const isOverlayOpen =
    gridDestinationChannel !== null ||
    profileViewerEntry !== null ||
    activeCreatorHandle !== null ||
    accessInfoChannel !== null ||
    editAccessChannel !== null ||
    readingEntry !== null ||
    mediaPreviewDrop !== null ||
    isFollowingSheetOpen ||
    insightsTarget !== null ||
    loomMenuChannel !== null ||
    pendingAuthAction !== null ||
    quickDropChannel !== null ||
    isCreateLoomOpen ||
    isSettingsOpen;

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Keep Home mounted for zero-friction instant tab return and preserved matrix position */}
      <View
        style={[
          StyleSheet.absoluteFill,
          activeTab !== 'home' && styles.hiddenTab,
        ]}
        pointerEvents={activeTab === 'home' ? 'auto' : 'none'}
      >
        <HomeFeedScreen
          insets={insets}
          navHeight={navHeight}
          isFocused={activeTab === 'home'}
          splashFinished={splashFinished}
          splashReplayKey={splashReplayKey}
          activeAppTab={activeTab}
          channelsData={channelsState}
          sparkedMap={sparkedMap}
          followedCreators={effectiveFollowedCreators}
          tunedInLoomIds={effectiveTunedInLoomIds}
          currentUserHandle={user?.handle ?? null}
          isOverlayOpen={isOverlayOpen}
          channelFocusSignal={channelFocusSignal}
          onRequestSpark={handleRequestSpark}
          onRequestDrop={handleOpenCtaGrid}
          onToggleTuneIn={handleRequestTuneIn}
          onQuickFollowCreator={handleRequestFollow}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onOpenReadingView={(ch, drop) =>
            setReadingTarget({ channelId: ch.id, dropId: drop.id })
          }
          onOpenMediaPreview={(drop) => setMediaPreviewDrop(drop)}
          onShowToast={(payload) => showToast(payload)}
        />
      </View>

      {/* Step 4: Discover & Live Search Screen */}
      {activeTab === 'discover' && (
        <DiscoverScreen
          insets={insets}
          navHeight={navHeight}
          channelsData={channelsState}
          tunedInLoomIds={effectiveTunedInLoomIds}
          onSelectCta={(ch) => handleJumpToCta(ch, 0)}
          onToggleTuneIn={handleRequestTuneIn}
          onLaunchFromSearch={handleLaunchFromSearch}
        />
      )}

      {/* Rich Pre-Seeded Architect Profile Screen */}
      {activeTab === 'profile' && (
        <ProfileScreen
          insets={insets}
          navHeight={navHeight}
          user={user}
          channelsData={channelsState}
          sparkedMap={sparkedMap}
          followedCreators={effectiveFollowedCreators}
          tunedInLoomIds={effectiveTunedInLoomIds}
          isEmptyPreview={isEmptyProfilePreview}
          onRequestSignIn={() => setPendingAuthAction({ type: 'profile' })}
          onShareProfile={handleShareProfileLink}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenFollowingSheet={() => setIsFollowingSheetOpen(true)}
          onOpenInsights={() =>
            user && setInsightsTarget({ handle: user.handle, isOwnProfile: true })
          }
          onToggleTuneIn={handleRequestTuneIn}
          onOpenCreatorProfile={handleOpenCreatorProfile}
          onShareLoom={handleShareLoomFromProfile}
          onSelectLoom={handleOpenCtaGrid}
          onOpenLoomMenu={(ch) => setLoomMenuChannel(ch)}
          onSelectDrop={(ch, drop) =>
            setProfileViewerTarget({
              channelId: ch.id,
              dropId: drop.id,
              orderedDropIds: ch.drops.map((item) => item.id),
            })
          }
          onLaunchFirstLoom={() => {
            if (!user) {
              setPendingAuthAction({ type: 'create' });
              return;
            }
            setCreatePrefillTitle(undefined);
            setIsCreateLoomOpen(true);
          }}
          onExploreTrending={() => setActiveTab('discover')}
        />
      )}

      {/* Zone E: Minimal Bottom Navigation Bar */}
      <BottomNavBar
        insets={insets}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
      />

      {/* Profile Full-Screen Drop Viewer Overlay */}
      <ProfileDropViewerModal
        entry={profileViewerEntry}
        insets={insets}
        sparkedMap={sparkedMap}
        isMuted={isProfileViewerMuted}
        followedCreators={effectiveFollowedCreators}
        currentUserHandle={user?.handle ?? null}
        isPlaybackBlocked={isViewerPlaybackBlocked}
        onToggleMute={() => setIsProfileViewerMuted((m) => !m)}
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
      />

      {/* Full-Screen CTA Grid Destination Page (Explore Collection -> Pinned Upload) */}
      <CtaGridDestinationModal
        channel={gridDestinationChannel}
        insets={insets}
        sparkedMap={sparkedMap}
        isDetailOpen={profileViewerTarget !== null}
        isHigherModalOpen={
          activeCreatorHandle !== null ||
          accessInfoChannel !== null ||
          editAccessChannel !== null ||
          readingEntry !== null ||
          mediaPreviewDrop !== null ||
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
        onClose={() => setGridDestinationChannelId(null)}
        onShareCta={handleShareCtaFromGrid}
        onRequestSpark={handleRequestSpark}
        onOpenDrop={(ch, drop, orderedDropIds) =>
          setProfileViewerTarget({
            channelId: ch.id,
            dropId: drop.id,
            orderedDropIds,
          })
        }
        onRequestUpload={handleRequestDrop}
        onRequestUploadWithPicker={handleRequestDrop}
        onToggleTuneIn={handleRequestTuneIn}
        onFollowToDrop={handleFollowToDrop}
        onOpenAccessInfo={(ch) => setAccessInfoChannelId(ch.id)}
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
        isHigherModalOpen={
          readingEntry !== null ||
          mediaPreviewDrop !== null ||
          insightsTarget !== null ||
          pendingAuthAction !== null ||
          quickDropChannel !== null ||
          isCreateLoomOpen ||
          isSettingsOpen
        }
        onClose={() => setActiveCreatorHandle(null)}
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
          handleOpenCtaGrid(ch);
        }}
        onRequestSpark={handleRequestSpark}
        onShareCta={handleShareCtaFromGrid}
        onOpenReadingView={(ch, drop) =>
          setReadingTarget({ channelId: ch.id, dropId: drop.id })
        }
        onOpenMediaPreview={(drop) => setMediaPreviewDrop(drop)}
      />

      {/* Distraction-Free Full Reading View Modal (from Home Feed / Collection Viewer) */}
      <DropReadingModal
        entry={readingEntry}
        insets={insets}
        sparkedMap={sparkedMap}
        isHigherModalOpen={
          mediaPreviewDrop !== null ||
          pendingAuthAction !== null ||
          isSettingsOpen
        }
        isMuted={isMediaPreviewMuted}
        onToggleMute={() => setIsMediaPreviewMuted((m) => !m)}
        onClose={() => setReadingTarget(null)}
        onRequestSpark={handleRequestSpark}
        onShareDrop={handleShareDropFromProfile}
        onOpenCreatorProfile={(handle) => {
          setReadingTarget(null);
          handleOpenCreatorProfile(handle);
        }}
        onOpenMediaPreview={(drop) => setMediaPreviewDrop(drop)}
      />

      {/* Full-Screen Attached Media Preview Modal */}
      <DropMediaPreviewModal
        drop={mediaPreviewDrop}
        insets={insets}
        isMuted={isMediaPreviewMuted}
        onToggleMute={() => setIsMediaPreviewMuted((m) => !m)}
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
        insets={insets}
        onClose={() => {
          setIsCreateLoomOpen(false);
          setCreatePrefillTitle(undefined);
        }}
        onJoinExistingCta={(ch) => handleJumpToCta(ch, 0)}
        onLaunchLoom={handleLaunchLoom}
      />

      {/* Profile Settings & QA Controls Sheet */}
      <ProfileSettingsSheet
        visible={isSettingsOpen}
        insets={insets}
        isGuestMode={!user}
        isEmptyPreview={isEmptyProfilePreview}
        onClose={() => setIsSettingsOpen(false)}
        onSimulateDeepLink={handleSimulateDeepLink}
        onReplaySplash={handleReplaySplash}
        onResetToGuest={handleToggleGuestMode}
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

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <LoomAppContent />
      </SafeAreaProvider>
    </GestureHandlerRootView>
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
  },
  hiddenTab: {
    opacity: 0,
  },
});
