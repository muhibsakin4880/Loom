import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';

import { AuthBottomSheet } from './src/components/auth/AuthBottomSheet';
import { ArchitectShareSheet } from './src/components/create/ArchitectShareSheet';
import { CreateLoomModal } from './src/components/create/CreateLoomModal';
import { DropDetailScreen } from './src/components/drop/DropDetailScreen';
import { QuickDropModal } from './src/components/drop/QuickDropModal';
import { ToastBanner, ToastPayload } from './src/components/feed/ToastBanner';
import { CtaGridDestinationModal } from './src/components/grid/CtaGridDestinationModal';
import { BottomNavBar, getBottomNavHeight } from './src/components/nav/BottomNavBar';
import { CreatorInsightsSheet } from './src/components/profile/CreatorInsightsSheet';
import { CreatorProfileModal } from './src/components/profile/CreatorProfileModal';
import { FollowingCreatorsSheet } from './src/components/profile/FollowingCreatorsSheet';
import { LoomCardActionSheet } from './src/components/profile/LoomCardActionSheet';
import { ProfileDropViewerModal } from './src/components/profile/ProfileDropViewerModal';
import { ProfileSettingsSheet } from './src/components/profile/ProfileSettingsSheet';
import { SplashOverlay } from './src/components/splash/SplashOverlay';
import {
  CTA_CHANNELS,
  DEFAULT_SIGNED_IN_USER,
  INITIAL_FOLLOWED_CREATORS,
  INITIAL_TUNED_IN_LOOMS,
} from './src/data/mockFeed';
import { DiscoverScreen } from './src/screens/DiscoverScreen';
import { HomeFeedScreen, ChannelFocusSignal } from './src/screens/HomeFeedScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { COLORS } from './src/theme/tokens';
import {
  AppTab,
  ConcreteDropFormat,
  CtaChannel,
  DropItem,
  LoomUser,
  PendingAuthAction,
} from './src/types/loom';
import { computeCreatorInsights } from './src/utils/profileMetrics';

type DropDetailEntry = {
  channel: CtaChannel;
  drop: DropItem;
  orderedDropIds?: string[];
};

type QuickDropState = {
  channel: CtaChannel;
  initialFormat?: ConcreteDropFormat;
};

function LoomApp() {
  const insets = useSafeAreaInsets();
  const navHeight = getBottomNavHeight(insets);

  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [user, setUser] = useState<LoomUser | null>(DEFAULT_SIGNED_IN_USER);
  const [channelsData, setChannelsData] = useState<CtaChannel[]>(CTA_CHANNELS);
  const [sparkedMap, setSparkedMap] = useState<Record<string, boolean>>({});
  const [followedCreators, setFollowedCreators] = useState<string[]>(
    INITIAL_FOLLOWED_CREATORS,
  );
  const [tunedInLoomIds, setTunedInLoomIds] = useState<string[]>(
    INITIAL_TUNED_IN_LOOMS,
  );
  const [isEmptyPreview, setIsEmptyPreview] = useState(false);

  const [splashFinished, setSplashFinished] = useState(false);
  const [splashReplayKey, setSplashReplayKey] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  const [pendingAuthAction, setPendingAuthAction] =
    useState<PendingAuthAction | null>(null);
  const [createVisible, setCreateVisible] = useState(false);
  const [createInitialTitle, setCreateInitialTitle] = useState<
    string | undefined
  >(undefined);
  const [quickDrop, setQuickDrop] = useState<QuickDropState | null>(null);
  const [detailEntry, setDetailEntry] = useState<DropDetailEntry | null>(null);
  const [gridChannel, setGridChannel] = useState<CtaChannel | null>(null);
  const [shareChannel, setShareChannel] = useState<CtaChannel | null>(null);
  const [creatorHandle, setCreatorHandle] = useState<string | null>(null);
  const [insightsHandle, setInsightsHandle] = useState<string | null>(null);
  const [followingVisible, setFollowingVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [loomMenuChannel, setLoomMenuChannel] = useState<CtaChannel | null>(
    null,
  );
  const [profileDropEntry, setProfileDropEntry] = useState<{
    channel: CtaChannel;
    drop: DropItem;
  } | null>(null);
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [channelFocusSignal, setChannelFocusSignal] =
    useState<ChannelFocusSignal | null>(null);
  const [newDropPulse, setNewDropPulse] = useState(0);

  const showToast = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      setToast({ message, actionLabel, onAction });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  const isOverlayOpen = useMemo(
    () =>
      pendingAuthAction !== null ||
      createVisible ||
      quickDrop !== null ||
      detailEntry !== null ||
      gridChannel !== null ||
      shareChannel !== null ||
      creatorHandle !== null ||
      insightsHandle !== null ||
      followingVisible ||
      settingsVisible ||
      loomMenuChannel !== null ||
      profileDropEntry !== null,
    [
      pendingAuthAction,
      createVisible,
      quickDrop,
      detailEntry,
      gridChannel,
      shareChannel,
      creatorHandle,
      insightsHandle,
      followingVisible,
      settingsVisible,
      loomMenuChannel,
      profileDropEntry,
    ],
  );

  const insights = useMemo(
    () =>
      insightsHandle
        ? computeCreatorInsights(insightsHandle, channelsData, sparkedMap)
        : null,
    [insightsHandle, channelsData, sparkedMap],
  );

  // --- Core actions (skip auth gating; used by the auth flow itself) ---
  const applySpark = useCallback((channel: CtaChannel, dropId: string) => {
    void channel;
    setSparkedMap((prev) => ({ ...prev, [dropId]: !prev[dropId] }));
  }, []);

  const applyFollow = useCallback((handle: string) => {
    setFollowedCreators((prev) =>
      prev.includes(handle) ? prev.filter((h) => h !== handle) : [...prev, handle],
    );
  }, []);

  const applyTuneIn = useCallback((channel: CtaChannel) => {
    setTunedInLoomIds((prev) =>
      prev.includes(channel.id)
        ? prev.filter((id) => id !== channel.id)
        : [...prev, channel.id],
    );
  }, []);

  const applyDropRequest = useCallback(
    (channel: CtaChannel, initialFormat?: ConcreteDropFormat) => {
      setQuickDrop({ channel, initialFormat });
    },
    [],
  );

  const applyCreateRequest = useCallback((prefillTitle?: string) => {
    setCreateInitialTitle(prefillTitle);
    setCreateVisible(true);
  }, []);

  // --- Auth-gated actions ---
  const requestSpark = useCallback(
    (channel: CtaChannel, dropId: string) => {
      if (!user) {
        setPendingAuthAction({ type: 'spark', channel, dropId });
        return;
      }
      applySpark(channel, dropId);
    },
    [user, applySpark],
  );

  const requestFollow = useCallback(
    (handle: string) => {
      if (!user) {
        setPendingAuthAction({ type: 'follow', creatorHandle: handle });
        return;
      }
      applyFollow(handle);
    },
    [user, applyFollow],
  );

  const requestTuneIn = useCallback(
    (channel: CtaChannel) => {
      if (!user) {
        setPendingAuthAction({ type: 'tune_in', channel });
        return;
      }
      applyTuneIn(channel);
    },
    [user, applyTuneIn],
  );

  const requestDrop = useCallback(
    (channel: CtaChannel) => {
      if (!user) {
        setPendingAuthAction({ type: 'drop', channel });
        return;
      }
      applyDropRequest(channel);
    },
    [user, applyDropRequest],
  );

  const requestDropWithFormat = useCallback(
    (channel: CtaChannel, format: ConcreteDropFormat) => {
      if (!user) {
        setPendingAuthAction({ type: 'drop', channel, initialFormat: format });
        return;
      }
      applyDropRequest(channel, format);
    },
    [user, applyDropRequest],
  );

  const requestCreate = useCallback(
    (prefillTitle?: string) => {
      if (!user) {
        setPendingAuthAction({ type: 'create', prefillTitle });
        return;
      }
      applyCreateRequest(prefillTitle);
    },
    [user, applyCreateRequest],
  );

  const requestProfile = useCallback(() => {
    if (!user) {
      setPendingAuthAction({ type: 'profile' });
      return;
    }
    setActiveTab('profile');
  }, [user]);

  const handleAuthenticated = useCallback(
    (signedInUser: LoomUser, action: PendingAuthAction) => {
      setUser(signedInUser);
      setPendingAuthAction(null);

      switch (action.type) {
        case 'drop':
          applyDropRequest(action.channel, action.initialFormat);
          break;
        case 'spark':
          applySpark(action.channel, action.dropId);
          break;
        case 'create':
          applyCreateRequest(action.prefillTitle);
          break;
        case 'profile':
          setActiveTab('profile');
          break;
        case 'follow':
          applyFollow(action.creatorHandle);
          break;
        case 'tune_in':
          applyTuneIn(action.channel);
          break;
      }
    },
    [applyDropRequest, applySpark, applyCreateRequest, applyFollow, applyTuneIn],
  );

  const focusChannel = useCallback((channel: CtaChannel) => {
    setChannelFocusSignal({ channelId: channel.id, ts: Date.now() });
    setActiveTab('home');
  }, []);

  const copyShareLink = useCallback(
    async (label: string, path: string) => {
      try {
        await Clipboard.setStringAsync(`https://loom.app/${path}`);
        showToast(`${label} link copied to clipboard`);
      } catch {
        showToast('Could not copy the link');
      }
    },
    [showToast],
  );

  const openDrop = useCallback(
    (channel: CtaChannel, drop: DropItem, orderedDropIds?: string[]) => {
      setDetailEntry({ channel, drop, orderedDropIds });
    },
    [],
  );

  const publishDrop = useCallback(
    (channel: CtaChannel, newDrop: DropItem) => {
      setChannelsData((prev) =>
        prev.map((ch) =>
          ch.id === channel.id ? { ...ch, drops: [...ch.drops, newDrop] } : ch,
        ),
      );
      setQuickDrop(null);
      setNewDropPulse((p) => p + 1);
      showToast('Your Drop is live');
      setGridChannel(channel);
    },
    [showToast],
  );

  const deleteDrop = useCallback(
    (channel: CtaChannel, drop: DropItem) => {
      setChannelsData((prev) =>
        prev.map((ch) =>
          ch.id === channel.id
            ? { ...ch, drops: ch.drops.filter((d) => d.id !== drop.id) }
            : ch,
        ),
      );
      setDetailEntry(null);
      setProfileDropEntry(null);
      showToast('Drop removed');
    },
    [showToast],
  );

  const launchLoom = useCallback(
    (newChannel: CtaChannel) => {
      setChannelsData((prev) => [newChannel, ...prev]);
      setCreateVisible(false);
      focusChannel(newChannel);
      showToast('Your Loom is live');
    },
    [focusChannel, showToast],
  );

  const handleTab = useCallback(
    (tab: AppTab) => {
      if (tab === 'profile') {
        requestProfile();
      } else if (tab === 'create') {
        requestCreate();
      } else {
        setActiveTab(tab);
      }
    },
    [requestProfile, requestCreate],
  );

  const replaySplash = useCallback(() => {
    setSettingsVisible(false);
    setSplashFinished(false);
    setSplashReplayKey((k) => k + 1);
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <View style={styles.root}>
      {activeTab === 'home' && (
        <HomeFeedScreen
          insets={insets}
          navHeight={navHeight}
          isFocused={activeTab === 'home'}
          splashFinished={splashFinished}
          splashReplayKey={splashReplayKey}
          activeAppTab={activeTab}
          channelsData={channelsData}
          sparkedMap={sparkedMap}
          followedCreators={followedCreators}
          tunedInLoomIds={tunedInLoomIds}
          currentUserHandle={user?.handle ?? null}
          isOverlayOpen={isOverlayOpen}
          channelFocusSignal={channelFocusSignal}
          onRequestSpark={requestSpark}
          onRequestDrop={requestDrop}
          onToggleTuneIn={requestTuneIn}
          onQuickFollowCreator={requestFollow}
          onOpenCreatorProfile={setCreatorHandle}
          onShowToast={setToast}
        />
      )}

      {activeTab === 'discover' && (
        <DiscoverScreen
          insets={insets}
          navHeight={navHeight}
          channelsData={channelsData}
          tunedInLoomIds={tunedInLoomIds}
          onSelectCta={focusChannel}
          onToggleTuneIn={requestTuneIn}
          onLaunchFromSearch={requestCreate}
        />
      )}

      {activeTab === 'profile' && (
        <ProfileScreen
          insets={insets}
          navHeight={navHeight}
          user={user}
          channelsData={channelsData}
          sparkedMap={sparkedMap}
          followedCreators={followedCreators}
          tunedInLoomIds={tunedInLoomIds}
          isEmptyPreview={isEmptyPreview}
          onRequestSignIn={() => setPendingAuthAction({ type: 'profile' })}
          onShareProfile={() =>
            copyShareLink('Profile', `u/${user?.handle ?? 'guest'}`)
          }
          onOpenSettings={() => setSettingsVisible(true)}
          onOpenFollowingSheet={() => setFollowingVisible(true)}
          onOpenInsights={() => setInsightsHandle(user?.handle ?? null)}
          onToggleTuneIn={requestTuneIn}
          onOpenCreatorProfile={setCreatorHandle}
          onShareLoom={(channel) => copyShareLink('Loom', `l/${channel.id}`)}
          onSelectLoom={(channel) => setGridChannel(channel)}
          onOpenLoomMenu={setLoomMenuChannel}
          onSelectDrop={(channel, drop) => setProfileDropEntry({ channel, drop })}
          onLaunchFirstLoom={() => requestCreate()}
          onExploreTrending={() => setActiveTab('home')}
        />
      )}

      <BottomNavBar
        insets={insets}
        activeTab={activeTab}
        onSelectTab={handleTab}
      />

      <ToastBanner toast={toast} insets={insets} />

      <DropDetailScreen
        entry={detailEntry}
        insets={insets}
        sparkedMap={sparkedMap}
        followedCreators={followedCreators}
        tunedInLoomIds={tunedInLoomIds}
        currentUserHandle={user?.handle ?? null}
        isMuted={isMuted}
        isHigherModalOpen={shareChannel !== null || pendingAuthAction !== null}
        onToggleMute={() => setIsMuted((m) => !m)}
        onClose={() => setDetailEntry(null)}
        onOpenGrid={(channel) => {
          setDetailEntry(null);
          setGridChannel(channel);
        }}
        onShareDrop={(channel, drop) =>
          copyShareLink('Drop', `d/${channel.id}/${drop.id}`)
        }
        onRequestSpark={requestSpark}
        onRequestDrop={requestDrop}
        onRequestDropWithFormat={requestDropWithFormat}
        onToggleTuneIn={requestTuneIn}
        onOpenCreatorProfile={setCreatorHandle}
        onQuickFollowCreator={requestFollow}
        onDeleteDrop={deleteDrop}
      />

      <CtaGridDestinationModal
        channel={gridChannel}
        insets={insets}
        sparkedMap={sparkedMap}
        isHigherModalOpen={
          detailEntry !== null ||
          shareChannel !== null ||
          pendingAuthAction !== null
        }
        isDetailOpen={detailEntry !== null}
        newDropPulse={newDropPulse}
        isTunedIn={gridChannel ? tunedInLoomIds.includes(gridChannel.id) : false}
        followedCreators={followedCreators}
        currentUserHandle={user?.handle ?? null}
        onClose={() => setGridChannel(null)}
        onShareCta={(channel) => copyShareLink('Loom', `l/${channel.id}`)}
        onOpenDrop={openDrop}
        onRequestSpark={requestSpark}
        onRequestUpload={requestDrop}
        onRequestUploadWithFormat={requestDropWithFormat}
        onToggleTuneIn={requestTuneIn}
        onOpenCreatorProfile={setCreatorHandle}
        onQuickFollowCreator={requestFollow}
      />

      <QuickDropModal
        channel={quickDrop?.channel ?? null}
        user={user}
        insets={insets}
        initialFormat={quickDrop?.initialFormat ?? null}
        onClose={() => setQuickDrop(null)}
        onPublishDrop={publishDrop}
      />

      <CreateLoomModal
        visible={createVisible}
        user={user}
        existingChannels={channelsData}
        initialTitle={createInitialTitle}
        insets={insets}
        onClose={() => setCreateVisible(false)}
        onJoinExistingCta={(channel) => {
          setCreateVisible(false);
          focusChannel(channel);
        }}
        onLaunchLoom={launchLoom}
      />

      <ArchitectShareSheet
        channel={shareChannel}
        insets={insets}
        onShareInvite={(channel) => copyShareLink('Invite', `l/${channel.id}`)}
        onDismiss={() => setShareChannel(null)}
      />

      <CreatorProfileModal
        creatorHandle={creatorHandle}
        insets={insets}
        channelsData={channelsData}
        followedCreators={followedCreators}
        tunedInLoomIds={tunedInLoomIds}
        sparkedMap={sparkedMap}
        isHigherModalOpen={insightsHandle !== null || pendingAuthAction !== null}
        onClose={() => setCreatorHandle(null)}
        onToggleFollow={requestFollow}
        onToggleTuneIn={requestTuneIn}
        onOpenLoomGrid={(channel) => {
          setCreatorHandle(null);
          setGridChannel(channel);
        }}
        onOpenInsights={setInsightsHandle}
        onShareCreator={(handle) => copyShareLink('Creator', `u/${handle}`)}
        onRequestSpark={requestSpark}
        onShareCta={(channel) => copyShareLink('Loom', `l/${channel.id}`)}
      />

      <FollowingCreatorsSheet
        visible={followingVisible}
        insets={insets}
        followedCreators={followedCreators}
        channelsData={channelsData}
        onClose={() => setFollowingVisible(false)}
        onToggleFollow={requestFollow}
        onOpenCreatorProfile={(handle) => {
          setFollowingVisible(false);
          setCreatorHandle(handle);
        }}
      />

      <CreatorInsightsSheet
        visible={insightsHandle !== null}
        insets={insets}
        creatorHandle={insightsHandle}
        isOwnProfile={insightsHandle === user?.handle}
        insights={insights}
        onClose={() => setInsightsHandle(null)}
      />

      <LoomCardActionSheet
        channel={loomMenuChannel}
        insets={insets}
        onClose={() => setLoomMenuChannel(null)}
        onOpenGrid={(channel) => {
          setLoomMenuChannel(null);
          setGridChannel(channel);
        }}
        onCopyInvite={(channel) => {
          setLoomMenuChannel(null);
          void copyShareLink('Invite', `l/${channel.id}`);
        }}
        onConfirmDelete={(channel) => {
          setChannelsData((prev) => prev.filter((ch) => ch.id !== channel.id));
          setTunedInLoomIds((prev) => prev.filter((id) => id !== channel.id));
          setLoomMenuChannel(null);
          showToast('Loom deleted');
        }}
      />

      <ProfileDropViewerModal
        entry={profileDropEntry}
        insets={insets}
        sparkedMap={sparkedMap}
        isMuted={isMuted}
        followedCreators={followedCreators}
        currentUserHandle={user?.handle ?? null}
        onToggleMute={() => setIsMuted((m) => !m)}
        onClose={() => setProfileDropEntry(null)}
        onRequestSpark={requestSpark}
        onShareDrop={(channel, drop) =>
          copyShareLink('Drop', `d/${channel.id}/${drop.id}`)
        }
        onOpenCreatorProfile={setCreatorHandle}
        onQuickFollowCreator={requestFollow}
        onOpenParentGrid={(channel) => {
          setProfileDropEntry(null);
          setGridChannel(channel);
        }}
        onDeleteDrop={deleteDrop}
      />

      <ProfileSettingsSheet
        visible={settingsVisible}
        insets={insets}
        isGuestMode={user === null}
        isEmptyPreview={isEmptyPreview}
        onClose={() => setSettingsVisible(false)}
        onSimulateDeepLink={() => {
          setSettingsVisible(false);
          if (channelsData.length > 0) focusChannel(channelsData[0]);
          showToast('Opened a Loom via deep link');
        }}
        onReplaySplash={replaySplash}
        onResetToGuest={() => {
          setUser(null);
          setSettingsVisible(false);
          showToast('Switched to guest mode');
        }}
        onToggleEmptyPreview={() => setIsEmptyPreview((v) => !v)}
      />

      <AuthBottomSheet
        pendingAction={pendingAuthAction}
        insets={insets}
        onDismiss={() => setPendingAuthAction(null)}
        onAuthenticated={handleAuthenticated}
      />

      {!splashFinished && (
        <SplashOverlay
          key={splashReplayKey}
          onComplete={() => setSplashFinished(true)}
        />
      )}
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <LoomApp />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
});
