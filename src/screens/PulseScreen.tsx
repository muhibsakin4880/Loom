import React, { useMemo, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  CtaChannel,
  DropItem,
  PulseFilter,
  PulseNotification,
  UserSettings,
  UserStreakState,
} from '../types/loom';
import { COLORS, FONTS } from '../theme/tokens';
import { resolveCreatorProfile } from '../data/creatorProfiles';
import { resolveDropContent } from '../utils/dropContent';
import {
  getFlashRemainingMs,
  getLoomLimitState,
  isFlashLoom,
  isStreakAtRisk,
} from '../utils/urgency';
import { triggerLightHaptic } from '../utils/haptics';
import { LiveCountdownText } from '../components/common/LiveCountdownText';
import { FollowCreatorButton } from '../components/common/RelationshipControls';
import { HorizontalCatalogueRail } from '../components/discover/HorizontalCatalogueRail';
import {
  FlameIcon,
  MixedLayersIcon,
  MoonIcon,
  PhotoFrameIcon,
  PulseWaveIcon,
  ShareIcon,
  SignalWaveIcon,
  SparkIcon,
  ThreadIcon,
} from '../components/icons/LoomIcons';

interface PulseScreenProps {
  insets: EdgeInsets;
  navHeight: number;
  channelsData: CtaChannel[];
  notifications: PulseNotification[];
  followedCreators: string[];
  tunedInLoomIds: string[];
  currentUserHandle: string | null;
  currentUserStreak: UserStreakState | null;
  closedLoomIds: string[];
  urgencyPreferences?: UserSettings['urgencyAlerts'];
  quietHoursEnabled?: boolean;
  onCountdownExpire: () => void;
  onStreakExpire: () => void;
  onStreakDrop: () => void;
  onCoolingDrop: (channel: CtaChannel) => void;
  onCoolingShare: (channel: CtaChannel) => void;
  onMarkRead: (notificationId: string) => void;
  onMarkAllRead: () => void;
  onSelectLoom: (channel: CtaChannel) => void;
  onOpenDrop: (channel: CtaChannel, drop: DropItem) => void;
  onOpenDropComments: (channel: CtaChannel, drop: DropItem) => void;
  onOpenCreatorProfile: (handle: string) => void;
  onToggleFollow: (handle: string) => void;
}

const PULSE_FILTER_OPTIONS: { id: PulseFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'urgent', label: 'Urgent' },
  { id: 'looms', label: 'Looms' },
  { id: 'social', label: 'Social' },
];

const WEB_HIDE_SCROLLBAR =
  Platform.OS === 'web'
    ? ({
        scrollbarWidth: 'none',
        msOverflowStyle: 'none',
      } as unknown as ViewStyle)
    : undefined;

interface CreatorAvatarProps {
  handle: string;
  size: number;
  channelsData: CtaChannel[];
  ringed?: boolean;
}

const CreatorAvatar: React.FC<CreatorAvatarProps> = React.memo(
  ({ handle, size, channelsData, ringed = false }) => {
    const [imgError, setImgError] = useState(false);
    const profile = resolveCreatorProfile(handle, channelsData);
    const radius = size / 2;
    const showImg = Boolean(profile.avatarUrl) && !imgError;

    return (
      <View
        style={[
          styles.avatarBase,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: profile.avatarColor,
          },
          ringed && styles.avatarRinged,
        ]}
      >
        {showImg ? (
          <Image
            source={{ uri: profile.avatarUrl }}
            style={{ width: size, height: size, borderRadius: radius }}
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <Text
            style={[
              styles.avatarInitials,
              { fontSize: Math.max(9.5, Math.round(size * 0.34)) },
            ]}
          >
            {profile.initials}
          </Text>
        )}
      </View>
    );
  },
);

interface DropMiniThumbProps {
  drop?: DropItem;
  channel?: CtaChannel;
}

const DropMiniThumb: React.FC<DropMiniThumbProps> = React.memo(
  ({ drop, channel }) => {
    const [imgError, setImgError] = useState(false);
    const candidateDrop = drop ?? channel?.drops[0];
    const resolved = candidateDrop ? resolveDropContent(candidateDrop) : null;
    const thumbUri =
      resolved?.mediaUrl ??
      resolved?.storyFrames.find((f) => f.kind === 'photo' && f.mediaUrl)
        ?.mediaUrl;

    if (thumbUri && !imgError) {
      return (
        <View style={styles.thumbFrame} pointerEvents="none">
          <Image
            source={{ uri: thumbUri }}
            style={styles.thumbImg}
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        </View>
      );
    }

    const snippet =
      resolved?.title ??
      resolved?.bodyText ??
      resolved?.caption ??
      channel?.title ??
      '';

    return (
      <View style={[styles.thumbFrame, styles.thumbTextFallback]} pointerEvents="none">
        <Text style={styles.thumbSnippet} numberOfLines={2}>
          {snippet}
        </Text>
      </View>
    );
  },
);

interface NotificationRowProps {
  item: PulseNotification;
  channel?: CtaChannel;
  drop?: DropItem;
  channelsData: CtaChannel[];
  isFollowingPrimary: boolean;
  showDivider: boolean;
  onPressRow: (item: PulseNotification) => void;
  onPressAvatar: (handle: string, notificationId: string) => void;
  onToggleFollow: (handle: string) => void;
}

const NotificationRow: React.FC<NotificationRowProps> = React.memo(
  ({
    item,
    channel,
    drop,
    channelsData,
    isFollowingPrimary,
    showDivider,
    onPressRow,
    onPressAvatar,
    onToggleFollow,
  }) => {
    const primaryHandle = item.actorHandles[0] ?? '@loom';
    const isStacked =
      (item.kind === 'spark_batch' || item.kind === 'loom_activity') &&
      item.actorHandles.length >= 2;
    const isUnread = !item.isRead;
    const isFollow = item.kind === 'follow';

    const avatarVisual = (
      <View style={styles.avatarSlot} pointerEvents="none">
        {isStacked ? (
          <View style={styles.stackedWrap}>
            <View style={styles.stackedBack}>
              <CreatorAvatar
                handle={item.actorHandles[1]}
                size={26}
                channelsData={channelsData}
              />
            </View>
            <View style={styles.stackedFront}>
              <CreatorAvatar
                handle={primaryHandle}
                size={26}
                channelsData={channelsData}
                ringed
              />
            </View>
          </View>
        ) : (
          <CreatorAvatar
            handle={primaryHandle}
            size={38}
            channelsData={channelsData}
          />
        )}

        {/* Subtle corner micro-badge signaling interaction type */}
        {item.kind === 'spark_batch' && (
          <View style={[styles.typeBadge, styles.typeBadgeCoral]}>
            <SparkIcon size={9.5} color={COLORS.coral} filled />
          </View>
        )}
        {item.kind === 'loom_activity' && (
          <View style={styles.typeBadge}>
            {item.bodyLabel.includes('Tuned In') ? (
              <SignalWaveIcon size={9.5} color={COLORS.coralGlow} />
            ) : (
              <MixedLayersIcon size={9.5} color={COLORS.white} />
            )}
          </View>
        )}
        {item.kind === 'comment_text' && (
          <View style={styles.typeBadge}>
            <ThreadIcon size={9.5} color={COLORS.white} />
          </View>
        )}
        {item.kind === 'comment_photo' && (
          <View style={styles.typeBadge}>
            <PhotoFrameIcon size={9.5} color={COLORS.white} />
          </View>
        )}
        {item.kind === 'comment_gif' && (
          <View style={[styles.typeBadge, styles.typeBadgeGif]}>
            <Text style={styles.gifBadgeText}>GIF</Text>
          </View>
        )}
      </View>
    );

    const bodyContent = (
      <View style={styles.notifBodyInner} pointerEvents="none">
        <Text
          style={[styles.notifCopy, !isUnread && styles.notifCopyRead]}
          numberOfLines={2}
        >
          <Text style={[styles.notifLead, !isUnread && styles.notifLeadRead]}>
            {item.leadLabel}
          </Text>
          {' '}
          {item.bodyLabel}
        </Text>

        <View style={styles.notifMetaRow}>
          <Text style={styles.notifTime}>{item.timeAgo}</Text>
          {isUnread && (
            <View
              testID={`pulse-notif-unread-${item.id}`}
              style={styles.unreadMicroDot}
            />
          )}
        </View>
      </View>
    );

    if (isFollow) {
      return (
        <View
          testID={`pulse-notif-${item.id}`}
          style={[styles.notifRow, styles.notifRowFollow, showDivider && styles.notifRowDivider]}
        >
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              onPressAvatar(primaryHandle, item.id);
            }}
            style={({ pressed }) => [styles.followRowMain, pressed && styles.pressedSoft]}
            accessibilityRole="button"
            accessibilityLabel={`Open profile ${primaryHandle}, ${item.bodyLabel}, ${item.timeAgo}${isUnread ? ', unread' : ''}`}
          >
            {avatarVisual}
            {bodyContent}
          </Pressable>

          <View style={styles.notifTrailing}>
            <FollowCreatorButton
              isFollowing={isFollowingPrimary}
              size="sm"
              followLabel="Follow back"
              onPress={() => onToggleFollow(primaryHandle)}
              accessibilityLabel={
                isFollowingPrimary
                  ? `Following ${primaryHandle}`
                  : `Follow back ${primaryHandle}`
              }
            />
          </View>
        </View>
      );
    }

    return (
      <Pressable
        testID={`pulse-notif-${item.id}`}
        onPress={() => {
          triggerLightHaptic();
          onPressRow(item);
        }}
        style={({ pressed }) => [
          styles.notifRow,
          showDivider && styles.notifRowDivider,
          pressed && styles.notifRowPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${item.leadLabel} ${item.bodyLabel}, ${item.timeAgo}${isUnread ? ', unread' : ''}`}
      >
        {avatarVisual}
        {bodyContent}
        <View style={styles.notifTrailing} pointerEvents="none">
          <DropMiniThumb drop={drop} channel={channel} />
        </View>
      </Pressable>
    );
  },
);

/**
 * Pulse — unified Urgency Alerts & Social Notifications Hub.
 * - Live countdowns run exclusively inside isolated `React.memo` `<LiveCountdownText />` leaves.
 * - Switching to this tab keeps Home Feed paused (`isFocused={false}`).
 */
export const PulseScreen: React.FC<PulseScreenProps> = React.memo(
  ({
    insets,
    navHeight,
    channelsData,
    notifications,
    followedCreators,
    tunedInLoomIds,
    currentUserHandle,
    currentUserStreak,
    closedLoomIds,
    urgencyPreferences,
    quietHoursEnabled = false,
    onCountdownExpire,
    onStreakExpire,
    onStreakDrop,
    onCoolingDrop,
    onCoolingShare,
    onMarkRead,
    onMarkAllRead,
    onSelectLoom,
    onOpenDrop,
    onOpenDropComments,
    onOpenCreatorProfile,
    onToggleFollow,
  }) => {
    const [activeFilter, setActiveFilter] = useState<PulseFilter>('all');

    const channelMap = useMemo(() => {
      const map = new Map<string, CtaChannel>();
      for (const ch of channelsData) {
        map.set(ch.id, ch);
      }
      return map;
    }, [channelsData]);

    // Filter out any notification pointing to a deleted channel or deleted Drop
    const validNotifications = useMemo(() => {
      return notifications.filter((n) => {
        if (n.kind === 'follow') return true;
        if (!n.channelId) return false;
        const ch = channelMap.get(n.channelId);
        if (!ch) return false;
        if (n.dropId && !ch.drops.some((d) => d.id === n.dropId)) return false;
        return true;
      });
    }, [channelMap, notifications]);

    const unreadCount = useMemo(
      () => validNotifications.reduce((acc, n) => acc + (n.isRead ? 0 : 1), 0),
      [validNotifications],
    );

    // Section A: Live Urgency Alerts derived strictly from live central state
    const closedSet = useMemo(() => new Set(closedLoomIds), [closedLoomIds]);
    const tunedSet = useMemo(() => new Set(tunedInLoomIds), [tunedInLoomIds]);

    const allowStreakAlert = urgencyPreferences?.streakAtRisk ?? true;
    const allowFlashAlert = urgencyPreferences?.flashClosing ?? true;
    const allowCoolingAlert = urgencyPreferences?.pulseCooling ?? true;

    const showStreakAlert = useMemo(() => {
      if (!allowStreakAlert || !currentUserHandle || !currentUserStreak) {
        return false;
      }
      return isStreakAtRisk(currentUserStreak);
    }, [allowStreakAlert, currentUserHandle, currentUserStreak]);

    const coolingLooms = useMemo(() => {
      if (!allowCoolingAlert || !currentUserHandle) return [];
      return channelsData.filter(
        (ch) =>
          ch.architectHandle === currentUserHandle &&
          ch.pulseStatus === 'cooling',
      );
    }, [allowCoolingAlert, channelsData, currentUserHandle]);

    const flashScarcityLooms = useMemo(() => {
      if (!allowFlashAlert) return [];
      const now = Date.now();
      return channelsData
        .filter((ch) => {
          if (closedSet.has(ch.id)) return false;
          const limit = getLoomLimitState(ch, now);
          if (limit.isClosed) return false;
          const activeFlash = isFlashLoom(ch);
          const nearlyFull = limit.spotsLeft != null && limit.spotsLeft <= 3;
          return activeFlash || nearlyFull;
        })
        .sort((a, b) => {
          // Prioritize Tuned In looms first, then soonest-expiring Flash / fewest spots
          const aTuned = tunedSet.has(a.id) ? 0 : 1;
          const bTuned = tunedSet.has(b.id) ? 0 : 1;
          if (aTuned !== bTuned) return aTuned - bTuned;
          const aRem = getFlashRemainingMs(a, now);
          const bRem = getFlashRemainingMs(b, now);
          if (aRem !== bRem) return aRem - bRem;
          const aSpots = getLoomLimitState(a, now).spotsLeft ?? 9999;
          const bSpots = getLoomLimitState(b, now).spotsLeft ?? 9999;
          return aSpots - bSpots;
        });
    }, [allowFlashAlert, channelsData, closedSet, tunedSet]);

    const showUrgencySection =
      (activeFilter === 'all' || activeFilter === 'urgent') &&
      (showStreakAlert ||
        coolingLooms.length > 0 ||
        flashScarcityLooms.length > 0);

    // Section B: Filtered Notifications grouped into TODAY & EARLIER
    const filteredNotifications = useMemo(() => {
      if (activeFilter === 'urgent') return [];
      if (activeFilter === 'looms') {
        return validNotifications.filter((n) => n.category === 'looms');
      }
      if (activeFilter === 'social') {
        return validNotifications.filter((n) => n.category === 'social');
      }
      return validNotifications;
    }, [activeFilter, validNotifications]);

    const todayNotifications = useMemo(
      () => filteredNotifications.filter((n) => n.bucket === 'today'),
      [filteredNotifications],
    );
    const earlierNotifications = useMemo(
      () => filteredNotifications.filter((n) => n.bucket === 'earlier'),
      [filteredNotifications],
    );

    const isCompletelyEmpty =
      !showUrgencySection &&
      todayNotifications.length === 0 &&
      earlierNotifications.length === 0;

    const emptySubtitle =
      activeFilter === 'urgent'
        ? 'Nothing urgent right now'
        : activeFilter === 'looms'
          ? 'No Loom updates yet'
          : activeFilter === 'social'
            ? 'No social activity yet'
            : 'Nothing urgent right now';

    const handlePressNotification = (item: PulseNotification) => {
      if (!item.isRead) {
        onMarkRead(item.id);
      }

      if (item.kind === 'follow') {
        const handle = item.actorHandles[0];
        if (handle) onOpenCreatorProfile(handle);
        return;
      }

      const channel = item.channelId ? channelMap.get(item.channelId) : undefined;
      if (!channel) return;

      if (item.kind === 'loom_activity') {
        onSelectLoom(channel);
        return;
      }

      const drop = item.dropId
        ? channel.drops.find((d) => d.id === item.dropId)
        : undefined;
      if (!drop) {
        onSelectLoom(channel);
        return;
      }

      if (
        item.kind === 'comment_text' ||
        item.kind === 'comment_photo' ||
        item.kind === 'comment_gif'
      ) {
        onOpenDropComments(channel, drop);
      } else {
        onOpenDrop(channel, drop);
      }
    };

    const handlePressAvatar = (handle: string, notificationId: string) => {
      onMarkRead(notificationId);
      onOpenCreatorProfile(handle);
    };

    return (
      <View style={styles.root} testID="pulse-screen">
        {/* Sticky Top Header & Filter Chips */}
        <View
          style={[
            styles.header,
            { paddingTop: Math.max(insets.top, 10) + 8 },
          ]}
        >
          <View style={styles.headerTitleRow}>
            <View style={styles.titleCluster}>
              <Text style={styles.title}>Pulse</Text>
              {unreadCount > 0 && (
                <Text testID="pulse-unread-label" style={styles.unreadInline}>
                  {`${unreadCount} new`}
                </Text>
              )}
            </View>

            {unreadCount > 0 && (
              <Pressable
                testID="pulse-mark-all-read"
                onPress={() => {
                  triggerLightHaptic();
                  onMarkAllRead();
                }}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.markAllBtn,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Mark all notifications as read"
              >
                {({ pressed }) => (
                  <Text
                    style={[
                      styles.markAllText,
                      pressed && styles.markAllTextPressed,
                    ]}
                  >
                    Mark all read
                  </Text>
                )}
              </Pressable>
            )}
          </View>

          <HorizontalCatalogueRail
            testID="pulse-filter-rail"
            wheelScrollHorizontal
            contentContainerStyle={styles.filterStrip}
            accessibilityLabel="Filter Pulse alerts and notifications"
          >
            {PULSE_FILTER_OPTIONS.map((opt) => {
              const isSelected = activeFilter === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  testID={`pulse-filter-${opt.id}`}
                  onPress={() => {
                    triggerLightHaptic();
                    setActiveFilter(opt.id);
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
          </HorizontalCatalogueRail>
        </View>

        {/* Scrollable Content */}
        <ScrollView
          style={[styles.scroll, WEB_HIDE_SCROLLBAR]}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: navHeight + 28 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Section A: Live Urgency Alerts */}
          {showUrgencySection && (
            <View style={styles.urgencySection} testID="pulse-live-now-section">
              <View style={styles.sectionLabelRow}>
                <View style={styles.sectionLabelLeft}>
                  <View
                    style={[
                      styles.liveLabelDot,
                      quietHoursEnabled && styles.liveLabelDotQuiet,
                    ]}
                    pointerEvents="none"
                  />
                  <Text style={styles.sectionLabel}>LIVE NOW</Text>
                </View>
                {quietHoursEnabled && (
                  <View
                    testID="pulse-quiet-hours-pill"
                    style={styles.quietHoursPill}
                  >
                    <MoonIcon size={10.5} color={COLORS.zincMuted} />
                    <Text style={styles.quietHoursPillText}>
                      Quiet Hours · Urgency paused
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.urgencyStack}>
                {/* 1. Hard Streak At-Risk Alert */}
                {showStreakAlert && currentUserStreak && (
                  <View
                    testID="pulse-streak-alert"
                    style={[styles.urgencyCard, styles.streakCard]}
                  >
                    <View style={styles.urgencyRow}>
                      <View style={styles.streakIconWrap}>
                        <FlameIcon size={17} color={COLORS.coral} />
                      </View>
                      <Text style={styles.streakCopy}>
                        {`Your ${currentUserStreak.streakDays}-day Drop streak dies in `}
                        <LiveCountdownText
                          expiresAt={currentUserStreak.streakExpiresAt}
                          format="hm"
                          onExpire={onStreakExpire}
                          style={styles.streakTimer}
                        />
                      </Text>
                      <Pressable
                        testID="pulse-streak-drop-btn"
                        onPress={() => {
                          triggerLightHaptic();
                          onStreakDrop();
                        }}
                        style={({ pressed }) => [
                          styles.coralPillBtn,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Drop now to save your streak"
                      >
                        <Text style={styles.coralPillText}>Drop</Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                {/* 2. Architect Pressure (Pulse Cooling) Alerts */}
                {coolingLooms.map((loom) => (
                  <View
                    key={`cooling-${loom.id}`}
                    testID={`pulse-cooling-alert-${loom.id}`}
                    style={styles.urgencyCard}
                  >
                    <View style={styles.coolingHeaderRow}>
                      <View style={styles.coolingHollowDot} pointerEvents="none" />
                      <Text style={styles.coolingEyebrow}>PULSE COOLING</Text>
                    </View>
                    <Text style={styles.coolingCopy}>
                      {`Your Loom "${loom.title}" is cooling off — drop a reply or share to keep it trending.`}
                    </Text>
                    <View style={styles.coolingActionsRow}>
                      <Pressable
                        testID={`pulse-cooling-drop-${loom.id}`}
                        onPress={() => {
                          triggerLightHaptic();
                          onCoolingDrop(loom);
                        }}
                        style={({ pressed }) => [
                          styles.coralPillBtn,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Drop or reply into ${loom.title}`}
                      >
                        <Text style={styles.coralPillText}>Drop / Reply</Text>
                      </Pressable>
                      <Pressable
                        testID={`pulse-cooling-share-${loom.id}`}
                        onPress={() => {
                          triggerLightHaptic();
                          onCoolingShare(loom);
                        }}
                        style={({ pressed }) => [
                          styles.glassPillBtn,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Share ${loom.title} to revive pulse`}
                      >
                        <ShareIcon size={12.5} color={COLORS.white} />
                        <Text style={styles.glassPillText}>Share</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}

                {/* 3. Flash / Scarcity Window Alerts */}
                {flashScarcityLooms.map((loom) => {
                  const limit = getLoomLimitState(loom);
                  const activeFlash = isFlashLoom(loom) && loom.expiresAt != null;
                  const spotsText =
                    limit.spotsLeft != null && limit.spotsLeft > 0
                      ? limit.spotsLeft === 1
                        ? '1 spot left'
                        : `${limit.spotsLeft} spots left`
                      : null;

                  return (
                    <View
                      key={`flash-${loom.id}`}
                      testID={`pulse-flash-alert-${loom.id}`}
                      style={styles.urgencyCard}
                    >
                      <View style={styles.urgencyRow}>
                        <View style={styles.flashCopyCol}>
                          <Text style={styles.flashTitle} numberOfLines={1}>
                            {loom.title}
                          </Text>
                          <View style={styles.flashMetaRow}>
                            <View style={styles.flashDot} pointerEvents="none" />
                            {activeFlash && (
                              <LiveCountdownText
                                expiresAt={loom.expiresAt as number}
                                format="hms"
                                onExpire={onCountdownExpire}
                                style={styles.flashTimer}
                              />
                            )}
                            {activeFlash && spotsText && (
                              <Text style={styles.flashMetaSep}>{' · '}</Text>
                            )}
                            {spotsText && (
                              <Text style={styles.flashSpots}>{spotsText}</Text>
                            )}
                            {tunedSet.has(loom.id) && (
                              <Text style={styles.flashTunedTag}>
                                {' · Tuned In'}
                              </Text>
                            )}
                          </View>
                        </View>

                        <Pressable
                          testID={`pulse-flash-jump-${loom.id}`}
                          onPress={() => {
                            triggerLightHaptic();
                            onSelectLoom(loom);
                          }}
                          style={({ pressed }) => [
                            styles.glassPillBtn,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Jump into ${loom.title}`}
                        >
                          <Text style={styles.glassPillText}>Jump In</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* Section B: TODAY */}
          {todayNotifications.length > 0 && (
            <View style={styles.notifSection} testID="pulse-today-section">
              <View style={styles.sectionLabelPadded}>
                <Text style={styles.sectionLabel}>TODAY</Text>
              </View>
              {todayNotifications.map((item, idx) => {
                const ch = item.channelId
                  ? channelMap.get(item.channelId)
                  : undefined;
                const drop =
                  ch && item.dropId
                    ? ch.drops.find((d) => d.id === item.dropId)
                    : undefined;
                const primaryHandle = item.actorHandles[0] ?? '';

                return (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    channel={ch}
                    drop={drop}
                    channelsData={channelsData}
                    isFollowingPrimary={followedCreators.includes(primaryHandle)}
                    showDivider={idx < todayNotifications.length - 1}
                    onPressRow={handlePressNotification}
                    onPressAvatar={handlePressAvatar}
                    onToggleFollow={onToggleFollow}
                  />
                );
              })}
            </View>
          )}

          {/* Section B: EARLIER */}
          {earlierNotifications.length > 0 && (
            <View style={styles.notifSection} testID="pulse-earlier-section">
              <View style={styles.sectionLabelPadded}>
                <Text style={styles.sectionLabel}>EARLIER</Text>
              </View>
              {earlierNotifications.map((item, idx) => {
                const ch = item.channelId
                  ? channelMap.get(item.channelId)
                  : undefined;
                const drop =
                  ch && item.dropId
                    ? ch.drops.find((d) => d.id === item.dropId)
                    : undefined;
                const primaryHandle = item.actorHandles[0] ?? '';

                return (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    channel={ch}
                    drop={drop}
                    channelsData={channelsData}
                    isFollowingPrimary={followedCreators.includes(primaryHandle)}
                    showDivider={idx < earlierNotifications.length - 1}
                    onPressRow={handlePressNotification}
                    onPressAvatar={handlePressAvatar}
                    onToggleFollow={onToggleFollow}
                  />
                );
              })}
            </View>
          )}

          {/* Calm Minimalist Empty State */}
          {isCompletelyEmpty && (
            <View style={styles.emptyWrap} testID="pulse-empty-state">
              <View style={styles.emptyIconCircle}>
                <PulseWaveIcon size={22} color={COLORS.zincMuted} />
              </View>
              <Text style={styles.emptyTitle}>
                {`All caught up · ${emptySubtitle}`}
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  header: {
    backgroundColor: 'rgba(9, 9, 11, 0.96)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    paddingBottom: 12,
    zIndex: 10,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  titleCluster: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 26,
    letterSpacing: -0.4,
    color: COLORS.white,
  },
  unreadInline: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.zincMuted,
    fontVariant: ['tabular-nums'],
  },
  markAllBtn: {
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  markAllText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.zincMuted,
  },
  markAllTextPressed: {
    color: COLORS.white,
  },
  filterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingRight: 24,
    paddingTop: 12,
    gap: 8,
  },
  filterPill: {
    flexShrink: 0,
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
  },
  urgencySection: {
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  sectionLabelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionLabelPadded: {
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  liveLabelDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.coral,
  },
  liveLabelDotQuiet: {
    backgroundColor: 'rgba(161, 161, 170, 0.55)',
  },
  quietHoursPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  quietHoursPillText: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: COLORS.zincMuted,
  },
  sectionLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.0,
    color: COLORS.zincMuted,
  },
  urgencyStack: {
    gap: 10,
  },
  urgencyCard: {
    borderRadius: 14,
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  streakCard: {
    borderColor: 'rgba(255, 79, 43, 0.35)',
  },
  urgencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  streakIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 79, 43, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  streakCopy: {
    flex: 1,
    minWidth: 0,
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.white,
  },
  streakTimer: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.coralGlow,
    fontVariant: ['tabular-nums'],
  },
  coolingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
  },
  coolingHollowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1.4,
    borderColor: COLORS.zincMuted,
  },
  coolingEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: COLORS.zincMuted,
  },
  coolingCopy: {
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.zincLight,
  },
  coolingActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 11,
  },
  flashCopyCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  flashTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 13,
    letterSpacing: 0.35,
    color: COLORS.white,
  },
  flashMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  flashDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 2.75,
    backgroundColor: COLORS.coral,
    marginRight: 6,
  },
  flashTimer: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  flashMetaSep: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  flashSpots: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.coralGlow,
  },
  flashTunedTag: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  coralPillBtn: {
    flexShrink: 0,
    minHeight: 32,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  coralPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.white,
  },
  glassPillBtn: {
    flexShrink: 0,
    minHeight: 32,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  glassPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.white,
  },
  notifSection: {
    marginBottom: 18,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 12,
    minHeight: 64,
  },
  notifRowFollow: {
    paddingVertical: 0,
  },
  followRowMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
  },
  notifRowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  notifRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  avatarSlot: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    flexShrink: 0,
  },
  avatarBase: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarRinged: {
    borderWidth: 1.5,
    borderColor: COLORS.obsidian,
  },
  avatarInitials: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  stackedWrap: {
    width: 38,
    height: 38,
    position: 'relative',
  },
  stackedBack: {
    position: 'absolute',
    top: 0,
    right: 0,
  },
  stackedFront: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  typeBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: '#16161B',
    borderWidth: 1.5,
    borderColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  typeBadgeCoral: {
    backgroundColor: '#1F1210',
  },
  typeBadgeGif: {
    paddingHorizontal: 3.5,
    borderRadius: 6,
  },
  gifBadgeText: {
    fontFamily: FONTS.extraBold,
    fontSize: 7.5,
    letterSpacing: 0.2,
    color: COLORS.white,
  },
  notifBodyInner: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 3,
  },
  notifCopy: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 18.5,
    color: 'rgba(255, 255, 255, 0.90)',
  },
  notifCopyRead: {
    color: COLORS.zincMuted,
  },
  notifLead: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  notifLeadRead: {
    fontFamily: FONTS.semiBold,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  notifMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifTime: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: 'rgba(161, 161, 170, 0.72)',
    fontVariant: ['tabular-nums'],
  },
  unreadMicroDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: COLORS.coral,
  },
  notifTrailing: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  thumbFrame: {
    width: 42,
    height: 42,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#141418',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbTextFallback: {
    padding: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbSnippet: {
    fontFamily: FONTS.semiBold,
    fontSize: 8.5,
    lineHeight: 11,
    color: COLORS.zincLight,
    textAlign: 'center',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 72,
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  pressedSoft: {
    opacity: 0.76,
  },
});
