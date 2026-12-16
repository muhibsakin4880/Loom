import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EdgeInsets } from 'react-native-safe-area-context';
import { AppTab, LoomUser } from '../types/loom';
import { COLORS, FONTS } from '../theme/tokens';
import { LoomMark } from '../components/brand/LoomMark';
import { GlassSurface } from '../components/common/GlassSurface';
import {
  DiscoverIcon,
  HomeIcon,
  PlusIcon,
  ProfileIcon,
} from '../components/icons/LoomIcons';

interface PlaceholderTabScreenProps {
  tab: Exclude<AppTab, 'home'>;
  insets: EdgeInsets;
  navHeight: number;
  user: LoomUser | null;
  onResetToGuest: () => void;
  onReturnHome: () => void;
}

const TAB_DETAILS: Record<
  Exclude<AppTab, 'home'>,
  {
    badge: string;
    title: string;
    description: string;
    roadmapNote: string;
  }
> = {
  discover: {
    badge: 'UPCOMING · DISCOVER',
    title: 'Explore Active Looms',
    description:
      'Browse rising CTA prompts by city pulse, category, and live drop velocity without noisy hashtag clouds.',
    roadmapNote: 'Full Discover grid & category search will be built in upcoming steps.',
  },
  create: {
    badge: 'UPCOMING · ARCHITECT',
    title: 'Launch a New Loom CTA',
    description:
      'Write a sharp actionable prompt, pick your seed drop format, and invite the world to reply with Photo, Reel, Status, or Story.',
    roadmapNote: 'CTA creation studio & camera capture flow will arrive in Step 2+.',
  },
  pulse: {
    badge: 'LIVE · PULSE',
    title: 'Urgency & Activity Hub',
    description:
      'Live streak alerts, cooling Loom nudges, closing Flash windows, and social updates in one calm obsidian stream.',
    roadmapNote: 'Served by PulseScreen.',
  },
  profile: {
    badge: 'UPCOMING · IDENTITY',
    title: 'Your Woven Footprint',
    description:
      'See every Drop you contributed, the CTAs you architected, and sparks earned across active prompts.',
    roadmapNote: 'Optional creator profile & Drop history will be built in upcoming steps.',
  },
};

export const PlaceholderTabScreen: React.FC<PlaceholderTabScreenProps> = ({
  tab,
  insets,
  navHeight,
  user,
  onResetToGuest,
  onReturnHome,
}) => {
  const detail = TAB_DETAILS[tab];
  const Icon =
    tab === 'discover'
      ? DiscoverIcon
      : tab === 'create'
        ? PlusIcon
        : ProfileIcon;

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + 16,
          paddingBottom: navHeight + 24,
        },
      ]}
    >
      {/* Subtle Top Header */}
      <View style={styles.topHeader}>
        <View style={styles.brandLockup}>
          <LoomMark size={26} idPrefix={`placeholder-${tab}`} />
          <Text style={styles.headerBrandText}>Loom</Text>
        </View>
        <View style={styles.stepPill}>
          <Text style={styles.stepPillText}>STEP 3 PREVIEW</Text>
        </View>
      </View>

      {/* Center Placeholder Card */}
      <View style={styles.centerWrap}>
        <View style={styles.iconCircle}>
          <Icon size={28} color={COLORS.coralGlow} />
        </View>

        <View style={styles.badgePill}>
          <Text style={styles.badgeText}>{detail.badge}</Text>
        </View>

        <Text style={styles.title}>{detail.title}</Text>
        <Text style={styles.description}>{detail.description}</Text>

        {/* Subtle Guest / Signed In session status & reset control inside Profile tab */}
        {tab === 'profile' ? (
          <GlassSurface borderRadius={18} style={styles.sessionCard}>
            <View style={styles.sessionStatusRow}>
              <View
                style={[
                  styles.sessionDot,
                  user ? styles.sessionDotActive : styles.sessionDotGuest,
                ]}
              />
              <Text style={styles.sessionStatusText}>
                {user
                  ? `Signed In · ${user.handle} (${user.city})`
                  : 'Guest Mode · Open Consumption'}
              </Text>
            </View>
            <Text style={styles.sessionSubText}>
              {user
                ? `Joined via ${user.authMethod === 'google' ? 'Google 1-Tap' : 'Phone OTP'}. Reset anytime to re-test the Just-In-Time Auth flow.`
                : 'Tap Drop or Spark on the Home feed to trigger the 1-Tap Auth sheet.'}
            </Text>
            {user && (
              <Pressable
                onPress={onResetToGuest}
                style={({ pressed }) => [
                  styles.resetGuestBtn,
                  pressed && styles.returnBtnPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Reset to Guest Mode"
              >
                <Text style={styles.resetGuestText}>Reset to Guest Mode</Text>
              </Pressable>
            )}
          </GlassSurface>
        ) : (
          <GlassSurface borderRadius={16} style={styles.roadmapCard}>
            <Text style={styles.roadmapText}>{detail.roadmapNote}</Text>
          </GlassSurface>
        )}

        <Pressable
          onPress={onReturnHome}
          style={({ pressed }) => [
            styles.returnBtn,
            pressed && styles.returnBtnPressed,
          ]}
          accessibilityRole="button"
        >
          <HomeIcon size={17} color={COLORS.white} filled />
          <Text style={styles.returnBtnText}>Return to Live Feed</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    paddingHorizontal: 20,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  headerBrandText: {
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  stepPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  stepPillText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    color: COLORS.zincMuted,
  },
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 79, 43, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 122, 89, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  badgePill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: 12,
  },
  badgeText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.8,
    color: COLORS.coralGlow,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 24,
    lineHeight: 30,
    color: COLORS.white,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  description: {
    marginTop: 10,
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    lineHeight: 22,
    color: COLORS.zincMuted,
    textAlign: 'center',
    maxWidth: 320,
  },
  roadmapCard: {
    marginTop: 22,
    paddingHorizontal: 16,
    paddingVertical: 13,
    maxWidth: 320,
  },
  roadmapText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.zincLight,
    textAlign: 'center',
  },
  sessionCard: {
    marginTop: 22,
    paddingHorizontal: 16,
    paddingVertical: 14,
    width: '100%',
    maxWidth: 324,
    backgroundColor: COLORS.glassSurfaceSheet,
    alignItems: 'center',
  },
  sessionStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sessionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sessionDotActive: {
    backgroundColor: COLORS.liveGreen,
  },
  sessionDotGuest: {
    backgroundColor: COLORS.zincMuted,
  },
  sessionStatusText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  sessionSubText: {
    marginTop: 6,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  resetGuestBtn: {
    marginTop: 14,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetGuestText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.white,
  },
  returnBtn: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.coral,
  },
  returnBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  returnBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.white,
  },
});
