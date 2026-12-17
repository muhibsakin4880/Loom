import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  AutoplaySetting,
  CtaChannel,
  DefaultCommentsSetting,
  DefaultDropAccessSetting,
  LoomUser,
  UserSettings,
} from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { resolveCreatorProfile } from '../../data/creatorProfiles';
import { useViewportDimensions } from '../../utils/webLayout';
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import { LoomMark } from '../brand/LoomMark';
import {
  ArrowLeftIcon,
  BanIcon,
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  EditPencilIcon,
  EyeOffIcon,
  LinkIcon,
  LogOutIcon,
  MoonIcon,
  RefreshIcon,
  ShieldIcon,
  TrashIcon,
} from '../icons/LoomIcons';

export interface ProfileEditPayload {
  displayName: string;
  handle: string;
  tagline: string;
  initials: string;
  avatarColor: string;
}

interface SettingsScreenModalProps {
  visible: boolean;
  insets: EdgeInsets;
  user: LoomUser | null;
  settings: UserSettings;
  allChannels: CtaChannel[];
  isEmptyPreview: boolean;
  isHigherModalOpen?: boolean;
  onClose: () => void;
  onUpdateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  onRequestSignIn: () => void;
  onSaveProfile: (payload: ProfileEditPayload) => void;
  onLogOut: () => void;
  onDeleteAccount: () => void;
  onUnblockHandle: (handle: string) => void;
  onUnhideLoom: (channelId: string) => void;
  onSubmitBugReport: (message: string) => void;
  onReplaySplash: () => void;
  onSimulateDeepLink: () => void;
  onToggleEmptyPreview: () => void;
}

type SettingsSubModal =
  | 'drop_access'
  | 'comments'
  | 'autoplay'
  | 'edit_profile'
  | 'logout'
  | 'delete_step1'
  | 'delete_step2'
  | 'blocked'
  | 'hidden'
  | 'report'
  | 'guidelines'
  | 'qa'
  | null;

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const WEB_HIDE_SCROLLBAR =
  Platform.OS === 'web'
    ? ({
        scrollbarWidth: 'none',
        msOverflowStyle: 'none',
      } as unknown as ViewStyle)
    : undefined;

const AVATAR_SWATCHES = [
  '#FF4F2B',
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
] as const;

const DROP_ACCESS_LABELS: Record<DefaultDropAccessSetting, string> = {
  everyone: 'Everyone',
  followers: 'Followers',
  following: 'People I follow',
};

const DROP_ACCESS_OPTIONS: ReadonlyArray<{
  value: DefaultDropAccessSetting;
  label: string;
  description: string;
}> = [
  {
    value: 'everyone',
    label: 'Everyone',
    description: 'Anyone on Loom can drop into your new Looms.',
  },
  {
    value: 'followers',
    label: 'Followers',
    description: 'Only people who follow you can add Drops.',
  },
  {
    value: 'following',
    label: 'People I follow',
    description: 'Only creators you follow can add Drops.',
  },
];

const COMMENTS_LABELS: Record<DefaultCommentsSetting, string> = {
  everyone: 'Everyone',
  followers: 'Followers',
  off: 'Off',
};

const COMMENTS_OPTIONS: ReadonlyArray<{
  value: DefaultCommentsSetting;
  label: string;
  description: string;
}> = [
  {
    value: 'everyone',
    label: 'Everyone',
    description: 'Anyone viewing your new Drops can comment.',
  },
  {
    value: 'followers',
    label: 'Followers',
    description: 'Only people who follow you can comment.',
  },
  {
    value: 'off',
    label: 'Off',
    description: 'Turn comments off by default on new Drops.',
  },
];

const AUTOPLAY_LABELS: Record<AutoplaySetting, string> = {
  always: 'Always',
  wifi: 'Wi-Fi Only',
  off: 'Off',
};

const AUTOPLAY_OPTIONS: ReadonlyArray<{
  value: AutoplaySetting;
  label: string;
  description: string;
}> = [
  {
    value: 'always',
    label: 'Always',
    description: 'Auto-play Videos, Reels, and Stories immediately.',
  },
  {
    value: 'wifi',
    label: 'Wi-Fi Only',
    description: 'Prefer Wi-Fi playback to conserve mobile data.',
  },
  {
    value: 'off',
    label: 'Off',
    description: 'Stay paused on frame 1 until you tap to play.',
  },
];

const GUIDELINES_ITEMS: ReadonlyArray<{
  title: string;
  body: string;
}> = [
  {
    title: 'Keep Drops real & on-prompt',
    body: 'Every Loom is a shared moment built around one prompt. Contribute something genuine instead of repetitive spam or recycled bait.',
  },
  {
    title: 'Respect closed & curated Looms',
    body: 'When an Architect sets a Drop window, cap, or access rule, honor it. Viewing, Sparking, and Tuning In stay open to everyone.',
  },
  {
    title: 'Zero harassment or hate',
    body: 'Disagree sharply on ideas, never attack people. Abuse, doxxing, or targeted pile-ons have no place on Loom.',
  },
  {
    title: 'Own what you share',
    body: 'Post work you created or have permission to share, and give credit when highlighting someone else’s craft.',
  },
];

function normalizeHandleInput(raw: string): string {
  const cleaned = raw.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 24);
  return cleaned ? `@${cleaned.toLowerCase()}` : '';
}

function deriveInitials(displayName: string, handle: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  const clean = handle.replace(/^@/, '');
  return (clean.slice(0, 2) || 'LM').toUpperCase();
}

/* -------------------------------------------------------------------------- */
/* Obsidian Switch & Row Primitives                                           */
/* -------------------------------------------------------------------------- */

interface ObsidianSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  testID?: string;
}

const ObsidianSwitch: React.FC<ObsidianSwitchProps> = React.memo(
  ({ value, onValueChange, accessibilityLabel, testID }) => {
    const progress = useRef(new Animated.Value(value ? 1 : 0)).current;

    useEffect(() => {
      Animated.timing(progress, {
        toValue: value ? 1 : 0,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    }, [progress, value]);

    const thumbTranslate = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [2, 22],
    });

    return (
      <Pressable
        testID={testID}
        onPress={() => {
          onValueChange(!value);
          triggerLightHaptic();
        }}
        hitSlop={8}
        accessibilityRole="switch"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked: value }}
        style={[
          styles.switchTrack,
          value ? styles.switchTrackOn : styles.switchTrackOff,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.switchThumb,
            { transform: [{ translateX: thumbTranslate }] },
          ]}
        />
      </Pressable>
    );
  },
);

interface SettingsToggleRowProps {
  label: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  icon?: React.ReactNode;
  showDivider?: boolean;
  testID?: string;
}

const SettingsToggleRow: React.FC<SettingsToggleRowProps> = React.memo(
  ({ label, subtitle, value, onValueChange, icon, showDivider = false, testID }) => (
    <View style={[styles.row, showDivider && styles.rowDivider]}>
      {icon ? <View style={styles.rowIconSlot}>{icon}</View> : null}
      <View style={styles.rowTextCol}>
        <Text style={styles.rowLabel}>{label}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      <ObsidianSwitch
        testID={testID}
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={label}
      />
    </View>
  ),
);

interface SettingsActionRowProps {
  label: string;
  subtitle?: string;
  valueLabel?: string;
  badgeCount?: number;
  icon?: React.ReactNode;
  destructive?: boolean;
  showChevron?: boolean;
  showDivider?: boolean;
  onPress: () => void;
  testID?: string;
}

const SettingsActionRow: React.FC<SettingsActionRowProps> = React.memo(
  ({
    label,
    subtitle,
    valueLabel,
    badgeCount,
    icon,
    destructive = false,
    showChevron = true,
    showDivider = false,
    onPress,
    testID,
  }) => (
    <Pressable
      testID={testID}
      onPress={() => {
        triggerLightHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        showDivider && styles.rowDivider,
        pressed && styles.rowPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        valueLabel
          ? `${label}, ${valueLabel}`
          : badgeCount !== undefined
            ? `${label}, ${badgeCount}`
            : label
      }
    >
      {icon ? <View style={styles.rowIconSlot}>{icon}</View> : null}
      <View style={styles.rowTextCol}>
        <Text style={[styles.rowLabel, destructive && styles.rowLabelDestructive]}>
          {label}
        </Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      <View style={styles.rowTrailing}>
        {badgeCount !== undefined ? (
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{badgeCount}</Text>
          </View>
        ) : null}
        {valueLabel ? (
          <Text style={styles.rowValueText} numberOfLines={1}>
            {valueLabel}
          </Text>
        ) : null}
        {showChevron ? (
          <ChevronRightIcon
            size={15}
            color={destructive ? 'rgba(255, 92, 92, 0.72)' : COLORS.zincMuted}
          />
        ) : null}
      </View>
    </Pressable>
  ),
);

/* -------------------------------------------------------------------------- */
/* Main Settings Screen Modal                                                 */
/* -------------------------------------------------------------------------- */

export const SettingsScreenModal: React.FC<SettingsScreenModalProps> = React.memo(
  ({
    visible,
    insets,
    user,
    settings,
    allChannels,
    isEmptyPreview,
    isHigherModalOpen = false,
    onClose,
    onUpdateSettings,
    onRequestSignIn,
    onSaveProfile,
    onLogOut,
    onDeleteAccount,
    onUnblockHandle,
    onUnhideLoom,
    onSubmitBugReport,
    onReplaySplash,
    onSimulateDeepLink,
    onToggleEmptyPreview,
  }) => {
    const { height } = useViewportDimensions();
    const [activeSubModal, setActiveSubModal] = useState<SettingsSubModal>(null);

    // Edit Profile form state
    const [draftName, setDraftName] = useState('');
    const [draftHandle, setDraftHandle] = useState('');
    const [draftBio, setDraftBio] = useState('');
    const [draftInitials, setDraftInitials] = useState('');
    const [draftColor, setDraftColor] = useState<string>(AVATAR_SWATCHES[0]);
    const [profileError, setProfileError] = useState<string | null>(null);

    // Report a Bug form state
    const [bugReportText, setBugReportText] = useState('');

    // Reset sub-modal when parent Settings closes
    useEffect(() => {
      if (!visible) {
        setActiveSubModal(null);
        setProfileError(null);
        setBugReportText('');
      }
    }, [visible]);

    const openEditProfile = useCallback(() => {
      if (!user) return;
      setDraftName(user.displayName ?? 'Arif Hasan');
      setDraftHandle(user.handle);
      setDraftBio(user.tagline ?? '');
      setDraftInitials(user.initials);
      setDraftColor(user.avatarColor || AVATAR_SWATCHES[0]);
      setProfileError(null);
      setActiveSubModal('edit_profile');
    }, [user]);

    const handleSaveEditProfile = useCallback(() => {
      const trimmedName = draftName.trim();
      const normalized = normalizeHandleInput(draftHandle);
      if (trimmedName.length === 0) {
        setProfileError('Please enter a display name.');
        return;
      }
      if (!normalized || normalized.length < 3) {
        setProfileError('Handle must be at least 2 characters.');
        return;
      }
      const cleanInitials =
        draftInitials
          .trim()
          .replace(/[^a-zA-Z0-9]/g, '')
          .slice(0, 2)
          .toUpperCase() || deriveInitials(trimmedName, normalized);

      triggerMediumHaptic();
      Keyboard.dismiss();
      onSaveProfile({
        displayName: trimmedName.slice(0, 32),
        handle: normalized,
        tagline: draftBio.trim().slice(0, 100),
        initials: cleanInitials,
        avatarColor: draftColor,
      });
      setActiveSubModal(null);
    }, [draftBio, draftColor, draftHandle, draftInitials, draftName, onSaveProfile]);

    const handleSendBugReport = useCallback(() => {
      const trimmed = bugReportText.trim();
      if (!trimmed) return;
      triggerMediumHaptic();
      Keyboard.dismiss();
      setBugReportText('');
      setActiveSubModal(null);
      onSubmitBugReport(trimmed);
    }, [bugReportText, onSubmitBugReport]);

    const hiddenLoomEntries = useMemo(() => {
      const byId = new Map(allChannels.map((ch) => [ch.id, ch]));
      return settings.hiddenLoomIds
        .map((id) => byId.get(id))
        .filter((ch): ch is CtaChannel => Boolean(ch));
    }, [allChannels, settings.hiddenLoomIds]);

    const blockedProfiles = useMemo(
      () =>
        settings.blockedHandles.map((handle) => ({
          handle,
          profile: resolveCreatorProfile(handle, allChannels),
        })),
      [allChannels, settings.blockedHandles],
    );

    const previewInitials =
      draftInitials
        .trim()
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 2)
        .toUpperCase() || deriveInitials(draftName || 'LM', draftHandle || '@loom');

    const sheetMaxHeight = Math.min(Math.round(height * 0.82), 620);

    const isPickerOpen =
      activeSubModal === 'drop_access' ||
      activeSubModal === 'comments' ||
      activeSubModal === 'autoplay';

    const pickerConfig = useMemo(() => {
      if (activeSubModal === 'drop_access') {
        return {
          title: 'Default Drop Access',
          subtitle: 'Pre-selected whenever you launch a new Loom.',
          selected: settings.defaultDropAccess,
          options: DROP_ACCESS_OPTIONS,
          onSelect: (val: string) =>
            onUpdateSettings((prev) => ({
              ...prev,
              defaultDropAccess: val as DefaultDropAccessSetting,
            })),
        };
      }
      if (activeSubModal === 'comments') {
        return {
          title: 'Default Comments',
          subtitle: 'Applied automatically to your newly created Drops.',
          selected: settings.defaultComments,
          options: COMMENTS_OPTIONS,
          onSelect: (val: string) =>
            onUpdateSettings((prev) => ({
              ...prev,
              defaultComments: val as DefaultCommentsSetting,
            })),
        };
      }
      return {
        title: 'Autoplay & Data Saver',
        subtitle: 'Choose whether Videos, Reels, and Stories start automatically.',
        selected: settings.autoplayMode,
        options: AUTOPLAY_OPTIONS,
        onSelect: (val: string) =>
          onUpdateSettings((prev) => ({
            ...prev,
            autoplayMode: val as AutoplaySetting,
          })),
      };
    }, [
      activeSubModal,
      onUpdateSettings,
      settings.autoplayMode,
      settings.defaultComments,
      settings.defaultDropAccess,
    ]);

    return (
      <>
        <SmoothTransitionOverlay
          visible={visible}
          variant="push"
          zIndex={88}
          isHigherModalOpen={activeSubModal !== null || isHigherModalOpen}
          onClose={onClose}
        >
          {({ requestClose }) => (
            <View style={styles.screen} testID="settings-screen">
              {/* Sticky Obsidian Header */}
              <View
                style={[
                  styles.header,
                  { paddingTop: Math.max(insets.top, 10) + 6 },
                ]}
              >
                <Pressable
                  testID="settings-back-btn"
                  onPress={() => {
                    triggerLightHaptic();
                    requestClose();
                  }}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.backBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Back to Profile"
                >
                  <ArrowLeftIcon size={20} color={COLORS.white} />
                </Pressable>
                <Text style={styles.headerTitle}>Settings</Text>
                <View style={styles.headerSpacer} />
              </View>

              <ScrollView
                testID="settings-scroll"
                style={[styles.scroll, WEB_HIDE_SCROLLBAR]}
                contentContainerStyle={[
                  styles.scrollContent,
                  { paddingBottom: Math.max(insets.bottom, 20) + 28 },
                ]}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {/* SECTION 1: ARCHITECT IDENTITY */}
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>ARCHITECT IDENTITY</Text>

                  {!user ? (
                    <View
                      testID="settings-guest-banner"
                      style={styles.guestBanner}
                    >
                      <View style={styles.guestBannerTop}>
                        <View style={styles.guestMarkWrap}>
                          <LoomMark size={22} idPrefix="settings-guest-mark" />
                        </View>
                        <View style={styles.guestTextCol}>
                          <Text style={styles.guestTitle}>
                            Save your Drops, streaks &amp; Looms
                          </Text>
                          <Text style={styles.guestSubtitle}>
                            Sign in to claim your handle, build streaks, and sync your preferences.
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        testID="settings-guest-signin-btn"
                        onPress={() => {
                          triggerMediumHaptic();
                          onRequestSignIn();
                        }}
                        style={({ pressed }) => [
                          styles.guestCtaBtn,
                          pressed && styles.pressedScale,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Sign In or Create Account"
                      >
                        <Text style={styles.guestCtaText}>
                          Sign In / Create Account
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={styles.groupCard}>
                      <SettingsActionRow
                        testID="settings-row-edit-profile"
                        icon={<EditPencilIcon size={17} color={COLORS.zincLight} />}
                        label="Edit Profile & Handle"
                        subtitle={`${user.displayName ?? 'Arif Hasan'} · ${user.handle}`}
                        onPress={openEditProfile}
                      />
                      <SettingsToggleRow
                        testID="settings-switch-show-streak"
                        label="Show Streak on Profile"
                        subtitle="Hide your streak bar without losing progress"
                        value={settings.showStreakOnProfile}
                        showDivider
                        onValueChange={(next) =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            showStreakOnProfile: next,
                          }))
                        }
                      />
                      <SettingsActionRow
                        testID="settings-row-logout"
                        icon={<LogOutIcon size={17} color={COLORS.zincLight} />}
                        label="Log Out"
                        showDivider
                        onPress={() => setActiveSubModal('logout')}
                      />
                      <SettingsActionRow
                        testID="settings-row-delete"
                        icon={<TrashIcon size={17} color="#FF5C5C" />}
                        label="Delete Account"
                        destructive
                        showDivider
                        onPress={() => setActiveSubModal('delete_step1')}
                      />
                    </View>
                  )}
                </View>

                {/* SECTION 2: YOUR LOOMS & DROPS */}
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>YOUR LOOMS &amp; DROPS</Text>
                  <View style={styles.groupCard}>
                    <SettingsActionRow
                      testID="settings-row-drop-access"
                      label="Default Drop Access"
                      valueLabel={DROP_ACCESS_LABELS[settings.defaultDropAccess]}
                      onPress={() => setActiveSubModal('drop_access')}
                    />
                    <SettingsActionRow
                      testID="settings-row-comments"
                      label="Default Comments"
                      valueLabel={COMMENTS_LABELS[settings.defaultComments]}
                      onPress={() => setActiveSubModal('comments')}
                    />
                  </View>
                </View>

                {/* SECTION 3: PULSE & URGENCY */}
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>PULSE &amp; URGENCY</Text>

                  <View style={styles.groupCard}>
                    <View style={styles.inCardHeader}>
                      <Text style={styles.inCardHeaderText}>PULSE ALERTS</Text>
                    </View>
                    <SettingsToggleRow
                      testID="settings-switch-urgency-streak"
                      label="Streak at Risk"
                      value={settings.urgencyAlerts.streakAtRisk}
                      showDivider
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          urgencyAlerts: {
                            ...prev.urgencyAlerts,
                            streakAtRisk: next,
                          },
                        }))
                      }
                    />
                    <SettingsToggleRow
                      testID="settings-switch-urgency-flash"
                      label="Flash Loom Closing"
                      value={settings.urgencyAlerts.flashClosing}
                      showDivider
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          urgencyAlerts: {
                            ...prev.urgencyAlerts,
                            flashClosing: next,
                          },
                        }))
                      }
                    />
                    <SettingsToggleRow
                      testID="settings-switch-urgency-cooling"
                      label="Architect Pulse Cooling"
                      value={settings.urgencyAlerts.pulseCooling}
                      showDivider
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          urgencyAlerts: {
                            ...prev.urgencyAlerts,
                            pulseCooling: next,
                          },
                        }))
                      }
                    />
                  </View>

                  <View style={[styles.groupCard, styles.groupCardSpaced]}>
                    <View style={styles.inCardHeader}>
                      <Text style={styles.inCardHeaderText}>LOOM ACTIVITY</Text>
                    </View>
                    <SettingsToggleRow
                      testID="settings-switch-social-sparks"
                      label="Sparks"
                      value={settings.socialNotifications.sparks}
                      showDivider
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          socialNotifications: {
                            ...prev.socialNotifications,
                            sparks: next,
                          },
                        }))
                      }
                    />
                    <SettingsToggleRow
                      testID="settings-switch-social-comments"
                      label="Comments & Media Replies"
                      value={settings.socialNotifications.comments}
                      showDivider
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          socialNotifications: {
                            ...prev.socialNotifications,
                            comments: next,
                          },
                        }))
                      }
                    />
                    <SettingsToggleRow
                      testID="settings-switch-social-looms"
                      label="Tuned In Loom Drops"
                      value={settings.socialNotifications.tunedInDrops}
                      showDivider
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          socialNotifications: {
                            ...prev.socialNotifications,
                            tunedInDrops: next,
                          },
                        }))
                      }
                    />
                    <SettingsToggleRow
                      testID="settings-switch-social-follows"
                      label="New Followers"
                      value={settings.socialNotifications.newFollowers}
                      showDivider
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          socialNotifications: {
                            ...prev.socialNotifications,
                            newFollowers: next,
                          },
                        }))
                      }
                    />
                  </View>

                  <View style={[styles.groupCard, styles.groupCardSpaced]}>
                    <SettingsToggleRow
                      testID="settings-switch-quiet-hours"
                      icon={<MoonIcon size={17} color={COLORS.zincLight} />}
                      label="Quiet Hours"
                      subtitle={settings.quietHoursLabel}
                      value={settings.quietHoursEnabled}
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          quietHoursEnabled: next,
                        }))
                      }
                    />
                    {settings.quietHoursEnabled ? (
                      <View style={styles.quietPillWrap}>
                        <View
                          testID="settings-quiet-hours-pill"
                          style={styles.quietPill}
                        >
                          <MoonIcon size={12} color={COLORS.zincMuted} />
                          <Text style={styles.quietPillText}>
                            Quiet Hours · Urgency paused
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* SECTION 4: WEAVE & PLAYBACK */}
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>WEAVE &amp; PLAYBACK</Text>
                  <View style={styles.groupCard}>
                    <SettingsToggleRow
                      testID="settings-switch-start-muted"
                      label="Start Videos & Reels Muted"
                      subtitle="Muted across the Weave and every Loom viewer"
                      value={settings.startMuted}
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          startMuted: next,
                        }))
                      }
                    />
                    <SettingsActionRow
                      testID="settings-row-autoplay"
                      label="Autoplay & Data Saver"
                      valueLabel={AUTOPLAY_LABELS[settings.autoplayMode]}
                      showDivider
                      onPress={() => setActiveSubModal('autoplay')}
                    />
                    <SettingsToggleRow
                      testID="settings-switch-haptics"
                      label="Haptic Feedback"
                      subtitle="Lightweight tactile clicks on supported devices"
                      value={settings.hapticsEnabled}
                      showDivider
                      onValueChange={(next) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          hapticsEnabled: next,
                        }))
                      }
                    />
                  </View>
                </View>

                {/* SECTION 5: RELATIONSHIPS & SAFETY */}
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>RELATIONSHIPS &amp; SAFETY</Text>
                  <View style={styles.groupCard}>
                    <SettingsActionRow
                      testID="settings-row-blocked"
                      icon={<BanIcon size={17} color={COLORS.zincLight} />}
                      label="Blocked Accounts"
                      badgeCount={settings.blockedHandles.length}
                      onPress={() => setActiveSubModal('blocked')}
                    />
                    <SettingsActionRow
                      testID="settings-row-hidden"
                      icon={<EyeOffIcon size={17} color={COLORS.zincLight} />}
                      label="Hidden / Muted Looms"
                      badgeCount={hiddenLoomEntries.length}
                      showDivider
                      onPress={() => setActiveSubModal('hidden')}
                    />
                  </View>
                </View>

                {/* SECTION 6: ABOUT LOOM */}
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>ABOUT LOOM</Text>
                  <View style={styles.groupCard}>
                    <SettingsActionRow
                      testID="settings-row-report"
                      label="Report a Bug"
                      onPress={() => {
                        setBugReportText('');
                        setActiveSubModal('report');
                      }}
                    />
                    <SettingsActionRow
                      testID="settings-row-guidelines"
                      icon={<ShieldIcon size={17} color={COLORS.zincLight} />}
                      label="Community Guidelines"
                      showDivider
                      onPress={() => setActiveSubModal('guidelines')}
                    />
                  </View>
                </View>

                {/* Subtle Footer & Preserved QA Tools Trigger */}
                <View style={styles.footer}>
                  <Pressable
                    testID="settings-qa-link"
                    onPress={() => {
                      triggerLightHaptic();
                      setActiveSubModal('qa');
                    }}
                    hitSlop={10}
                    style={({ pressed }) => [
                      styles.qaLinkBtn,
                      pressed && styles.pressedSoft,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="QA and Preview Tools"
                  >
                    <Text style={styles.qaLinkText}>QA &amp; Preview Tools</Text>
                  </Pressable>
                  <Text testID="settings-footer" style={styles.footerVersion}>
                    Loom · v0.1 MVP
                  </Text>
                </View>
              </ScrollView>
            </View>
          )}
        </SmoothTransitionOverlay>

        {/* Sub-Sheet A: Option Picker (Drop Access / Comments / Autoplay) */}
        <SmoothTransitionOverlay
          visible={isPickerOpen}
          variant="sheet"
          alignContent="bottom"
          zIndex={94}
          onClose={() => setActiveSubModal(null)}
        >
          {({ requestClose }) => (
            <View
              testID="settings-picker-sheet"
              style={[
                styles.sheet,
                { paddingBottom: Math.max(insets.bottom, 16) + 12 },
              ]}
            >
              <View style={styles.handleBar} />
              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderText}>
                  <Text style={styles.sheetTitle}>{pickerConfig.title}</Text>
                  <Text style={styles.sheetSubtitle}>{pickerConfig.subtitle}</Text>
                </View>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    requestClose();
                  }}
                  hitSlop={8}
                  style={styles.sheetCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close picker"
                >
                  <CloseIcon size={16} color={COLORS.zincLight} />
                </Pressable>
              </View>

              <View style={styles.pickerList}>
                {pickerConfig.options.map((opt, idx) => {
                  const isSelected = pickerConfig.selected === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      testID={`settings-option-${opt.value}`}
                      onPress={() => {
                        triggerLightHaptic();
                        pickerConfig.onSelect(opt.value);
                        requestClose();
                      }}
                      style={({ pressed }) => [
                        styles.pickerRow,
                        idx > 0 && styles.rowDivider,
                        pressed && styles.rowPressed,
                      ]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <View style={styles.pickerTextCol}>
                        <Text
                          style={[
                            styles.pickerLabel,
                            isSelected && styles.pickerLabelActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                        <Text style={styles.pickerDesc}>{opt.description}</Text>
                      </View>
                      <View
                        style={[
                          styles.radioCircle,
                          isSelected && styles.radioCircleSelected,
                        ]}
                      >
                        {isSelected ? (
                          <CheckIcon size={11} color={COLORS.white} />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </SmoothTransitionOverlay>

        {/* Sub-Sheet B: Edit Profile & Handle */}
        <SmoothTransitionOverlay
          visible={activeSubModal === 'edit_profile'}
          variant="sheet"
          alignContent="bottom"
          zIndex={94}
          onBeginClose={() => Keyboard.dismiss()}
          onClose={() => setActiveSubModal(null)}
        >
          {({ requestClose }) => (
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.kbWrap}
              pointerEvents="box-none"
            >
              <View
                testID="settings-edit-profile-sheet"
                style={[
                  styles.sheet,
                  {
                    maxHeight: sheetMaxHeight,
                    paddingBottom: Math.max(insets.bottom, 16) + 12,
                  },
                ]}
              >
                <View style={styles.handleBar} />
                <View style={styles.sheetHeader}>
                  <View style={styles.sheetHeaderText}>
                    <Text style={styles.sheetTitle}>Edit Profile &amp; Handle</Text>
                    <Text style={styles.sheetSubtitle}>
                      Updates your Profile and authored Looms immediately.
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      requestClose();
                    }}
                    hitSlop={8}
                    style={styles.sheetCloseBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Close edit profile"
                  >
                    <CloseIcon size={16} color={COLORS.zincLight} />
                  </Pressable>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.editFormContent}
                >
                  <View style={styles.avatarPreviewRow}>
                    <View
                      style={[
                        styles.avatarPreviewCircle,
                        { backgroundColor: draftColor },
                      ]}
                    >
                      <Text style={styles.avatarPreviewText}>
                        {previewInitials}
                      </Text>
                    </View>
                    <View style={styles.avatarMetaCol}>
                      <Text style={styles.fieldLabel}>AVATAR ACCENT</Text>
                      <View style={styles.swatchRow}>
                        {AVATAR_SWATCHES.map((hex) => {
                          const selected = draftColor.toLowerCase() === hex.toLowerCase();
                          return (
                            <Pressable
                              key={hex}
                              testID={`settings-swatch-${hex.replace('#', '')}`}
                              onPress={() => {
                                triggerLightHaptic();
                                setDraftColor(hex);
                              }}
                              hitSlop={4}
                              style={[
                                styles.swatchRing,
                                selected && styles.swatchRingSelected,
                              ]}
                              accessibilityRole="radio"
                              accessibilityState={{ selected }}
                              accessibilityLabel={`Accent color ${hex}`}
                            >
                              <View
                                style={[
                                  styles.swatchDot,
                                  { backgroundColor: hex },
                                ]}
                              />
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </View>

                  <View style={styles.fieldRowSplit}>
                    <View style={styles.fieldFlex}>
                      <Text style={styles.fieldLabel}>DISPLAY NAME</Text>
                      <TextInput
                        testID="settings-input-display-name"
                        value={draftName}
                        onChangeText={(v) => {
                          setDraftName(v.slice(0, 32));
                          setProfileError(null);
                        }}
                        placeholder="Your name"
                        placeholderTextColor={COLORS.zincDim}
                        style={styles.textInput}
                        accessibilityLabel="Display name"
                      />
                    </View>
                    <View style={styles.fieldInitials}>
                      <Text style={styles.fieldLabel}>INITIALS</Text>
                      <TextInput
                        testID="settings-input-initials"
                        value={draftInitials}
                        onChangeText={(v) =>
                          setDraftInitials(
                            v.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase(),
                          )
                        }
                        placeholder="AH"
                        placeholderTextColor={COLORS.zincDim}
                        autoCapitalize="characters"
                        maxLength={2}
                        style={[styles.textInput, styles.initialsInput]}
                        accessibilityLabel="Avatar initials"
                      />
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>HANDLE</Text>
                    <TextInput
                      testID="settings-input-handle"
                      value={draftHandle}
                      onChangeText={(v) => {
                        const raw = v.replace(/\s+/g, '').slice(0, 25);
                        setDraftHandle(raw.startsWith('@') ? raw : raw ? `@${raw}` : '');
                        setProfileError(null);
                      }}
                      placeholder="@you"
                      placeholderTextColor={COLORS.zincDim}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.textInput}
                      accessibilityLabel="Handle"
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>BIO</Text>
                    <TextInput
                      testID="settings-input-bio"
                      value={draftBio}
                      onChangeText={(v) => setDraftBio(v.slice(0, 100))}
                      placeholder="One line about what you drop..."
                      placeholderTextColor={COLORS.zincDim}
                      multiline
                      maxLength={100}
                      style={[styles.textInput, styles.textInputMultiline]}
                      accessibilityLabel="Bio"
                    />
                  </View>

                  {profileError ? (
                    <Text style={styles.errorText}>{profileError}</Text>
                  ) : null}

                  <Pressable
                    testID="settings-save-profile-btn"
                    onPress={handleSaveEditProfile}
                    style={({ pressed }) => [
                      styles.primaryPillBtn,
                      pressed && styles.pressedScale,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Save profile changes"
                  >
                    <Text style={styles.primaryPillText}>Save Changes</Text>
                  </Pressable>
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          )}
        </SmoothTransitionOverlay>

        {/* Sub-Sheet C: Log Out Confirmation Dialog */}
        <SmoothTransitionOverlay
          visible={activeSubModal === 'logout'}
          variant="sheet"
          alignContent="center"
          zIndex={94}
          onClose={() => setActiveSubModal(null)}
        >
          {({ requestClose }) => (
            <View testID="settings-logout-dialog" style={styles.dialogCard}>
              <Text style={styles.dialogTitle}>
                {`Log out of ${user?.handle ?? '@you'}?`}
              </Text>
              <Text style={styles.dialogBody}>
                You will return to Guest Mode and can continue browsing Loom freely.
              </Text>
              <View style={styles.dialogActions}>
                <Pressable
                  testID="settings-logout-cancel"
                  onPress={() => {
                    triggerLightHaptic();
                    requestClose();
                  }}
                  style={({ pressed }) => [
                    styles.dialogBtnSecondary,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.dialogBtnSecondaryText}>Cancel</Text>
                </Pressable>
                <Pressable
                  testID="settings-logout-confirm"
                  onPress={() => {
                    triggerMediumHaptic();
                    setActiveSubModal(null);
                    onLogOut();
                  }}
                  style={({ pressed }) => [
                    styles.dialogBtnPrimary,
                    pressed && styles.pressedScale,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.dialogBtnPrimaryText}>Log Out</Text>
                </Pressable>
              </View>
            </View>
          )}
        </SmoothTransitionOverlay>

        {/* Sub-Sheet D: Delete Account Two-Step Confirmation Dialog */}
        <SmoothTransitionOverlay
          visible={
            activeSubModal === 'delete_step1' || activeSubModal === 'delete_step2'
          }
          variant="sheet"
          alignContent="center"
          zIndex={94}
          onClose={() => setActiveSubModal(null)}
        >
          {({ requestClose }) => {
            const isStep2 = activeSubModal === 'delete_step2';
            return (
              <View testID="settings-delete-dialog" style={styles.dialogCard}>
                <Text
                  style={[
                    styles.dialogEyebrow,
                    isStep2 && styles.dialogEyebrowDanger,
                  ]}
                >
                  {isStep2 ? 'STEP 2 OF 2' : 'STEP 1 OF 2'}
                </Text>
                <Text style={styles.dialogTitle}>
                  {isStep2 ? 'Confirm permanent deletion' : 'Delete account?'}
                </Text>
                <Text style={styles.dialogBody}>
                  {isStep2
                    ? 'This immediately resets your local demo profile, streak progress, and settings, and returns you to Guest Mode.'
                    : 'Deleting your account resets all local demo account data for this session, including your profile edits, streak, and preferences.'}
                </Text>
                <View style={styles.dialogActions}>
                  <Pressable
                    testID={
                      isStep2 ? 'settings-delete-back' : 'settings-delete-cancel'
                    }
                    onPress={() => {
                      triggerLightHaptic();
                      if (isStep2) {
                        setActiveSubModal('delete_step1');
                      } else {
                        requestClose();
                      }
                    }}
                    style={({ pressed }) => [
                      styles.dialogBtnSecondary,
                      pressed && styles.pressedSoft,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.dialogBtnSecondaryText}>
                      {isStep2 ? 'Back' : 'Cancel'}
                    </Text>
                  </Pressable>
                  <Pressable
                    testID={
                      isStep2
                        ? 'settings-delete-confirm'
                        : 'settings-delete-continue'
                    }
                    onPress={() => {
                      triggerMediumHaptic();
                      if (!isStep2) {
                        setActiveSubModal('delete_step2');
                      } else {
                        setActiveSubModal(null);
                        onDeleteAccount();
                      }
                    }}
                    style={({ pressed }) => [
                      isStep2
                        ? styles.dialogBtnDangerSolid
                        : styles.dialogBtnDangerOutline,
                      pressed && styles.pressedScale,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text
                      style={
                        isStep2
                          ? styles.dialogBtnDangerSolidText
                          : styles.dialogBtnDangerOutlineText
                      }
                    >
                      {isStep2 ? 'Delete Account' : 'Continue'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          }}
        </SmoothTransitionOverlay>

        {/* Sub-Sheet E: Blocked Accounts */}
        <SmoothTransitionOverlay
          visible={activeSubModal === 'blocked'}
          variant="sheet"
          alignContent="bottom"
          zIndex={94}
          onClose={() => setActiveSubModal(null)}
        >
          {({ requestClose }) => (
            <View
              testID="settings-blocked-sheet"
              style={[
                styles.sheet,
                {
                  maxHeight: sheetMaxHeight,
                  paddingBottom: Math.max(insets.bottom, 16) + 12,
                },
              ]}
            >
              <View style={styles.handleBar} />
              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderText}>
                  <Text style={styles.sheetTitle}>Blocked Accounts</Text>
                  <Text style={styles.sheetSubtitle}>
                    Their Drops and notifications are hidden from feeds and Pulse.
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    requestClose();
                  }}
                  hitSlop={8}
                  style={styles.sheetCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close blocked accounts"
                >
                  <CloseIcon size={16} color={COLORS.zincLight} />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listSheetContent}
              >
                {blockedProfiles.length === 0 ? (
                  <View testID="settings-blocked-empty" style={styles.emptyBox}>
                    <Text style={styles.emptyTitle}>No blocked accounts</Text>
                    <Text style={styles.emptySubtitle}>
                      Accounts you block will appear here so you can unblock them anytime.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.groupCard}>
                    {blockedProfiles.map(({ handle, profile }, idx) => (
                      <View
                        key={handle}
                        testID={`settings-blocked-item-${handle}`}
                        style={[styles.entityRow, idx > 0 && styles.rowDivider]}
                      >
                        <View
                          style={[
                            styles.entityAvatar,
                            { backgroundColor: profile.avatarColor },
                          ]}
                        >
                          {profile.avatarUrl ? (
                            <Image
                              source={{ uri: profile.avatarUrl }}
                              style={styles.entityAvatarImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <Text style={styles.entityAvatarText}>
                              {profile.initials}
                            </Text>
                          )}
                        </View>
                        <View style={styles.rowTextCol}>
                          <Text style={styles.rowLabel} numberOfLines={1}>
                            {profile.displayName}
                          </Text>
                          <Text style={styles.rowSubtitle} numberOfLines={1}>
                            {handle}
                          </Text>
                        </View>
                        <Pressable
                          testID={`settings-unblock-${handle}`}
                          onPress={() => {
                            triggerLightHaptic();
                            onUnblockHandle(handle);
                          }}
                          style={({ pressed }) => [
                            styles.pillOutlineBtn,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Unblock ${handle}`}
                        >
                          <Text style={styles.pillOutlineText}>Unblock</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>
            </View>
          )}
        </SmoothTransitionOverlay>

        {/* Sub-Sheet F: Hidden / Muted Looms */}
        <SmoothTransitionOverlay
          visible={activeSubModal === 'hidden'}
          variant="sheet"
          alignContent="bottom"
          zIndex={94}
          onClose={() => setActiveSubModal(null)}
        >
          {({ requestClose }) => (
            <View
              testID="settings-hidden-sheet"
              style={[
                styles.sheet,
                {
                  maxHeight: sheetMaxHeight,
                  paddingBottom: Math.max(insets.bottom, 16) + 12,
                },
              ]}
            >
              <View style={styles.handleBar} />
              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderText}>
                  <Text style={styles.sheetTitle}>Hidden / Muted Looms</Text>
                  <Text style={styles.sheetSubtitle}>
                    Filtered out of your Weave feed until you unhide them.
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    requestClose();
                  }}
                  hitSlop={8}
                  style={styles.sheetCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close hidden Looms"
                >
                  <CloseIcon size={16} color={COLORS.zincLight} />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listSheetContent}
              >
                {hiddenLoomEntries.length === 0 ? (
                  <View testID="settings-hidden-empty" style={styles.emptyBox}>
                    <Text style={styles.emptyTitle}>No hidden Looms</Text>
                    <Text style={styles.emptySubtitle}>
                      Looms you mute or hide from Weave will show up here.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.groupCard}>
                    {hiddenLoomEntries.map((loom, idx) => (
                      <View
                        key={loom.id}
                        testID={`settings-hidden-item-${loom.id}`}
                        style={[styles.entityRow, idx > 0 && styles.rowDivider]}
                      >
                        <View style={styles.loomIconBadge}>
                          <EyeOffIcon size={15} color={COLORS.zincMuted} />
                        </View>
                        <View style={styles.rowTextCol}>
                          <Text style={styles.rowLabel} numberOfLines={1}>
                            {loom.title}
                          </Text>
                          <Text style={styles.rowSubtitle} numberOfLines={1}>
                            {`by ${loom.architectHandle} · ${loom.category ?? 'Trending'}`}
                          </Text>
                        </View>
                        <Pressable
                          testID={`settings-unhide-${loom.id}`}
                          onPress={() => {
                            triggerLightHaptic();
                            onUnhideLoom(loom.id);
                          }}
                          style={({ pressed }) => [
                            styles.pillOutlineBtn,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Unhide ${loom.title}`}
                        >
                          <Text style={styles.pillOutlineText}>Unhide</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>
            </View>
          )}
        </SmoothTransitionOverlay>

        {/* Sub-Sheet G: Report a Bug */}
        <SmoothTransitionOverlay
          visible={activeSubModal === 'report'}
          variant="sheet"
          alignContent="bottom"
          zIndex={94}
          onBeginClose={() => Keyboard.dismiss()}
          onClose={() => setActiveSubModal(null)}
        >
          {({ requestClose }) => {
            const canSend = bugReportText.trim().length > 0;
            return (
              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.kbWrap}
                pointerEvents="box-none"
              >
                <View
                  testID="settings-report-sheet"
                  style={[
                    styles.sheet,
                    { paddingBottom: Math.max(insets.bottom, 16) + 12 },
                  ]}
                >
                  <View style={styles.handleBar} />
                  <View style={styles.sheetHeader}>
                    <View style={styles.sheetHeaderText}>
                      <Text style={styles.sheetTitle}>Report a Bug</Text>
                      <Text style={styles.sheetSubtitle}>
                        Tell us what went wrong — we log every note for the team.
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        requestClose();
                      }}
                      hitSlop={8}
                      style={styles.sheetCloseBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Close bug report"
                    >
                      <CloseIcon size={16} color={COLORS.zincLight} />
                    </Pressable>
                  </View>

                  <TextInput
                    testID="settings-report-input"
                    value={bugReportText}
                    onChangeText={(v) => setBugReportText(v.slice(0, 600))}
                    placeholder="What happened, and where in Loom did you see it?"
                    placeholderTextColor={COLORS.zincDim}
                    multiline
                    maxLength={600}
                    style={[styles.textInput, styles.reportInput]}
                    accessibilityLabel="Bug report description"
                  />

                  <Text style={styles.charCount}>
                    {`${bugReportText.length}/600`}
                  </Text>

                  <Pressable
                    testID="settings-report-send-btn"
                    onPress={handleSendBugReport}
                    disabled={!canSend}
                    style={({ pressed }) => [
                      styles.primaryPillBtn,
                      !canSend && styles.primaryPillBtnDisabled,
                      pressed && canSend && styles.pressedScale,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !canSend }}
                  >
                    <Text style={styles.primaryPillText}>Send Report</Text>
                  </Pressable>
                </View>
              </KeyboardAvoidingView>
            );
          }}
        </SmoothTransitionOverlay>

        {/* Sub-Sheet H: Community Guidelines */}
        <SmoothTransitionOverlay
          visible={activeSubModal === 'guidelines'}
          variant="sheet"
          alignContent="bottom"
          zIndex={94}
          onClose={() => setActiveSubModal(null)}
        >
          {({ requestClose }) => (
            <View
              testID="settings-guidelines-sheet"
              style={[
                styles.sheet,
                {
                  maxHeight: sheetMaxHeight,
                  paddingBottom: Math.max(insets.bottom, 16) + 12,
                },
              ]}
            >
              <View style={styles.handleBar} />
              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderText}>
                  <Text style={styles.sheetTitle}>Community Guidelines</Text>
                  <Text style={styles.sheetSubtitle}>
                    Simple principles for building great Looms together.
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    requestClose();
                  }}
                  hitSlop={8}
                  style={styles.sheetCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close community guidelines"
                >
                  <CloseIcon size={16} color={COLORS.zincLight} />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.guidelinesContent}
              >
                <View style={styles.groupCard}>
                  {GUIDELINES_ITEMS.map((item, idx) => (
                    <View
                      key={item.title}
                      style={[
                        styles.guidelineItem,
                        idx > 0 && styles.rowDivider,
                      ]}
                    >
                      <Text style={styles.guidelineTitle}>{item.title}</Text>
                      <Text style={styles.guidelineBody}>{item.body}</Text>
                    </View>
                  ))}
                </View>

                <Pressable
                  testID="settings-guidelines-done"
                  onPress={() => {
                    triggerLightHaptic();
                    requestClose();
                  }}
                  style={({ pressed }) => [
                    styles.primaryPillBtn,
                    pressed && styles.pressedScale,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryPillText}>Got it</Text>
                </Pressable>
              </ScrollView>
            </View>
          )}
        </SmoothTransitionOverlay>

        {/* Sub-Sheet I: Preserved QA & Preview Tools */}
        <SmoothTransitionOverlay
          visible={activeSubModal === 'qa'}
          variant="sheet"
          alignContent="bottom"
          zIndex={94}
          onClose={() => setActiveSubModal(null)}
        >
          {({ requestClose }) => (
            <View
              testID="settings-qa-sheet"
              style={[
                styles.sheet,
                { paddingBottom: Math.max(insets.bottom, 16) + 12 },
              ]}
            >
              <View style={styles.handleBar} />
              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderText}>
                  <Text style={styles.sheetTitle}>QA &amp; Preview Tools</Text>
                  <Text style={styles.sheetSubtitle}>
                    Quick session checks for the Loom MVP.
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    requestClose();
                  }}
                  hitSlop={8}
                  style={styles.sheetCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close QA tools"
                >
                  <CloseIcon size={16} color={COLORS.zincLight} />
                </Pressable>
              </View>

              <View style={styles.groupCard}>
                <SettingsActionRow
                  testID="settings-qa-splash"
                  icon={<RefreshIcon size={16} color={COLORS.zincLight} />}
                  label="Replay Intro Splash"
                  onPress={() => {
                    setActiveSubModal(null);
                    onReplaySplash();
                  }}
                />
                <SettingsActionRow
                  testID="settings-qa-deeplink"
                  icon={<LinkIcon size={16} color={COLORS.zincLight} />}
                  label="Simulate Shared CTA Link"
                  showDivider
                  onPress={() => {
                    setActiveSubModal(null);
                    onSimulateDeepLink();
                  }}
                />
                {user ? (
                  <SettingsActionRow
                    testID="settings-qa-empty"
                    label={
                      isEmptyPreview
                        ? 'Restore Pre-Seeded Profile'
                        : 'Preview Empty Profile State'
                    }
                    showDivider
                    onPress={() => {
                      setActiveSubModal(null);
                      onToggleEmptyPreview();
                    }}
                  />
                ) : null}
              </View>
            </View>
          )}
        </SmoothTransitionOverlay>
      </>
    );
  },
);

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 12,
    backgroundColor: COLORS.obsidian,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    color: COLORS.white,
    letterSpacing: -0.2,
  },
  headerSpacer: {
    width: 40,
    height: 40,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 24,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 1,
    color: COLORS.zincMuted,
    marginLeft: 6,
  },
  groupCard: {
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    overflow: 'hidden',
  },
  groupCardSpaced: {
    marginTop: 6,
  },
  inCardHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  inCardHeaderText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10,
    letterSpacing: 0.9,
    color: 'rgba(161, 161, 170, 0.72)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 52,
    gap: 12,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  rowIconSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowLabel: {
    fontFamily: FONTS.medium,
    fontSize: 14.5,
    color: COLORS.white,
  },
  rowLabelDestructive: {
    color: '#FF5C5C',
  },
  rowSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.zincMuted,
  },
  rowTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  rowValueText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.zincMuted,
    maxWidth: 128,
  },
  countBadge: {
    minWidth: 24,
    height: 22,
    paddingHorizontal: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.zincLight,
    fontVariant: ['tabular-nums'],
  },
  /* Custom Obsidian Switch */
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    flexShrink: 0,
  },
  switchTrackOn: {
    backgroundColor: COLORS.coral,
  },
  switchTrackOff: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  switchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.white,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.35,
    shadowRadius: 2,
    elevation: 2,
  },
  /* Quiet Hours pill */
  quietPillWrap: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  quietPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  quietPillText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincMuted,
  },
  /* Guest Mode Banner */
  guestBanner: {
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 43, 0.30)',
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  guestBannerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  guestMarkWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 79, 43, 0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 79, 43, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTextCol: {
    flex: 1,
    gap: 3,
  },
  guestTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.white,
  },
  guestSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: COLORS.zincMuted,
  },
  guestCtaBtn: {
    height: 44,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  guestCtaText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  /* Footer */
  footer: {
    alignItems: 'center',
    paddingTop: 6,
    gap: 10,
  },
  qaLinkBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  qaLinkText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: 'rgba(161, 161, 170, 0.72)',
  },
  footerVersion: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincMuted,
    letterSpacing: 0.2,
  },
  /* Bottom Sheets & Centered Dialogs */
  kbWrap: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    backgroundColor: '#121216',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handleBar: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  sheetHeaderText: {
    flex: 1,
    gap: 3,
  },
  sheetTitle: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    color: COLORS.white,
  },
  sheetSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: COLORS.zincMuted,
  },
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerList: {
    backgroundColor: 'rgba(9, 9, 11, 0.65)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  pickerTextCol: {
    flex: 1,
    gap: 2,
  },
  pickerLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 14.5,
    color: COLORS.white,
  },
  pickerLabelActive: {
    color: COLORS.white,
  },
  pickerDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.zincMuted,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    backgroundColor: COLORS.coral,
    borderColor: COLORS.coral,
  },
  /* Edit Profile */
  editFormContent: {
    gap: 14,
    paddingBottom: 6,
  },
  avatarPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 4,
  },
  avatarPreviewCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  avatarPreviewText: {
    fontFamily: FONTS.extraBold,
    fontSize: 20,
    color: COLORS.white,
  },
  avatarMetaCol: {
    flex: 1,
    gap: 8,
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  swatchRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchRingSelected: {
    borderColor: COLORS.white,
  },
  swatchDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  fieldRowSplit: {
    flexDirection: 'row',
    gap: 10,
  },
  fieldFlex: {
    flex: 1,
    gap: 6,
  },
  fieldInitials: {
    width: 82,
    gap: 6,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.8,
    color: COLORS.zincMuted,
  },
  textInput: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: COLORS.white,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  initialsInput: {
    textAlign: 'center',
    fontFamily: FONTS.bold,
    letterSpacing: 1,
  },
  textInputMultiline: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  reportInput: {
    minHeight: 112,
    textAlignVertical: 'top',
    fontFamily: FONTS.regular,
  },
  charCount: {
    alignSelf: 'flex-end',
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.zincMuted,
    marginTop: 6,
    marginBottom: 14,
    fontVariant: ['tabular-nums'],
  },
  errorText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: '#FF5C5C',
  },
  primaryPillBtn: {
    height: 46,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryPillBtnDisabled: {
    opacity: 0.38,
  },
  primaryPillText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  /* Centered Dialog */
  dialogCard: {
    width: '88%',
    maxWidth: 340,
    backgroundColor: '#141418',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    padding: 20,
    gap: 10,
  },
  dialogEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 1,
    color: COLORS.zincMuted,
  },
  dialogEyebrowDanger: {
    color: '#FF5C5C',
  },
  dialogTitle: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    color: COLORS.white,
  },
  dialogBody: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.zincMuted,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  dialogBtnSecondary: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogBtnSecondaryText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  dialogBtnPrimary: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogBtnPrimaryText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  dialogBtnDangerOutline: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 92, 92, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 92, 92, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogBtnDangerOutlineText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: '#FF5C5C',
  },
  dialogBtnDangerSolid: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: '#FF5C5C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogBtnDangerSolidText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  /* Blocked / Hidden Lists */
  listSheetContent: {
    paddingBottom: 6,
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  entityAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  entityAvatarImg: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  entityAvatarText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.white,
  },
  loomIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOutlineBtn: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOutlineText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    color: COLORS.white,
  },
  emptyBox: {
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  emptyTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 14.5,
    color: COLORS.white,
  },
  emptySubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  /* Guidelines */
  guidelinesContent: {
    gap: 16,
    paddingBottom: 6,
  },
  guidelineItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 4,
  },
  guidelineTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
    color: COLORS.white,
  },
  guidelineBody: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.zincMuted,
  },
  pressedSoft: {
    opacity: 0.72,
  },
  pressedScale: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
});
