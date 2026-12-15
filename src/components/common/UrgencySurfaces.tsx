import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { CtaChannel, PulseStatus } from '../../types/loom';
import { COLORS, FONTS, RADII } from '../../theme/tokens';
import {
  FLASH_CRITICAL_THRESHOLD_MS,
  FlashPhase,
  getFlashPhase,
  getFlashRemainingMs,
  getLoomLimitState,
  isFlashLoom,
  pulseLabel,
} from '../../utils/urgency';
import { LiveCountdownText } from './LiveCountdownText';
import {
  CloseIcon,
  FlameIcon,
  LockIcon,
  ShareIcon,
} from '../icons/LoomIcons';

/* -------------------------------------------------------------------------- */
/* Shared micro-dot — subtle pulse, never a loud notification badge.          */
/* -------------------------------------------------------------------------- */

const UrgencyPulseDot: React.FC<{
  color: string;
  pulsing?: boolean;
  hollow?: boolean;
  size?: number;
}> = React.memo(({ color, pulsing = false, hollow = false, size = 6 }) => {
  const opacity = useSharedValue(pulsing ? 0.42 : 1);

  useEffect(() => {
    if (pulsing) {
      opacity.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 950, easing: Easing.inOut(Easing.quad) }),
          withTiming(0.42, { duration: 950, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      );
    } else {
      opacity.value = withTiming(1, { duration: 120 });
    }
  }, [opacity, pulsing]);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: hollow ? 'transparent' : color,
          borderWidth: hollow ? 1.4 : 0,
          borderColor: hollow ? color : undefined,
        },
        animStyle,
      ]}
    />
  );
});

/* -------------------------------------------------------------------------- */
/* A. Flash Loom countdown pill                                                */
/* -------------------------------------------------------------------------- */

interface LoomUrgencyPillProps {
  channel: CtaChannel;
  onExpire?: () => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Unified scarcity pill covering Flash windows, Drop Caps, and their combination.
 *
 * Phase transitions are driven by one-shot timeouts inside this leaf — the only
 * per-second work stays isolated in `<LiveCountdownText />`, so no parent
 * re-renders on every tick. Cap counts come straight from the shared
 * `getLoomLimitState()` helper and update whenever a Drop is published.
 */
export const LoomUrgencyPill: React.FC<LoomUrgencyPillProps> = React.memo(
  ({ channel, onExpire, compact = false, style }) => {
    const expiresAt = channel.expiresAt ?? 0;
    const isFlash = isFlashLoom(channel);
    const [phase, setPhase] = useState<FlashPhase>(() =>
      getFlashPhase(channel),
    );

    const onExpireRef = useRef(onExpire);
    onExpireRef.current = onExpire;

    useEffect(() => {
      if (!isFlash) return;
      const remaining = getFlashRemainingMs(channel);
      setPhase(getFlashPhase(channel));

      const timers: ReturnType<typeof setTimeout>[] = [];
      const untilCritical = remaining - FLASH_CRITICAL_THRESHOLD_MS;
      if (untilCritical > 0) {
        timers.push(setTimeout(() => setPhase('critical'), untilCritical));
      }
      if (remaining > 0) {
        timers.push(setTimeout(() => setPhase('expired'), remaining));
      }
      return () => timers.forEach(clearTimeout);
      // `expiresAt` fully determines the countdown; ignore object identity churn.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [expiresAt, isFlash]);

    const handleExpire = useCallback(() => {
      setPhase('expired');
      onExpireRef.current?.();
    }, []);

    if (!isFlash && channel.maxDrops == null) return null;

    const limit = getLoomLimitState(channel);
    const timeExpired = limit.isTimeExpired || (isFlash && phase === 'expired');

    /* Closed — time expiry wins over a reached cap */
    if (timeExpired || limit.isCapReached) {
      const label = timeExpired
        ? 'Closed · Archive'
        : `Full · ${limit.currentDropsCount}/${channel.maxDrops}`;
      return (
        <View
          style={[
            styles.countdownPill,
            styles.countdownPillMuted,
            compact && styles.countdownPillCompact,
            style,
          ]}
          pointerEvents="none"
        >
          <LockIcon size={10.5} color={COLORS.zincDim} />
          <Text
            style={[
              styles.countdownLabelMuted,
              compact && styles.countdownLabelCompact,
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
      );
    }

    const spotsText =
      limit.spotsLeft === 1 ? '1 spot left' : `${limit.spotsLeft} spots left`;
    const critical = phase === 'critical';

    /* Active + timer + cap — one single dark-glass pill */
    if (isFlash && channel.maxDrops != null) {
      return (
        <View
          style={[
            styles.countdownPill,
            critical ? styles.countdownPillCritical : styles.countdownPillActive,
            compact && styles.countdownPillCompact,
            style,
          ]}
          pointerEvents="none"
        >
          <UrgencyPulseDot color={COLORS.coral} pulsing={!critical} size={5.5} />
          <LiveCountdownText
            expiresAt={expiresAt}
            format="hms"
            onExpire={handleExpire}
            style={[
              styles.countdownDigits,
              critical && styles.countdownDigitsCritical,
              compact && styles.countdownDigitsCompact,
            ]}
          />
          <Text
            style={[
              styles.scarcitySuffix,
              critical && styles.scarcitySuffixCritical,
              compact && styles.scarcitySuffixCompact,
            ]}
            numberOfLines={1}
          >
            {` · ${spotsText}`}
          </Text>
        </View>
      );
    }

    /* Active + timer only — original Flash Loom countdown, preserved */
    if (isFlash) {
      return (
        <View
          style={[
            styles.countdownPill,
            critical ? styles.countdownPillCritical : styles.countdownPillActive,
            compact && styles.countdownPillCompact,
            style,
          ]}
          pointerEvents="none"
        >
          <UrgencyPulseDot color={COLORS.coral} pulsing={!critical} size={5.5} />
          <Text
            style={[
              styles.countdownLabel,
              critical && styles.countdownLabelCritical,
              compact && styles.countdownLabelCompact,
            ]}
            numberOfLines={1}
          >
            Closes in{' '}
          </Text>
          <LiveCountdownText
            expiresAt={expiresAt}
            format="hms"
            onExpire={handleExpire}
            style={[
              styles.countdownDigits,
              critical && styles.countdownDigitsCritical,
              compact && styles.countdownDigitsCompact,
            ]}
          />
        </View>
      );
    }

    /* Active + cap only (evergreen window) */
    if (limit.isScarcityCritical) {
      return (
        <View
          style={[
            styles.countdownPill,
            styles.countdownPillCritical,
            compact && styles.countdownPillCompact,
            style,
          ]}
          pointerEvents="none"
        >
          <Text
            style={[
              styles.countdownLabel,
              styles.countdownLabelCritical,
              compact && styles.countdownLabelCompact,
            ]}
            numberOfLines={1}
          >
            {spotsText}
          </Text>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.countdownPill,
          styles.countdownPillActive,
          compact && styles.countdownPillCompact,
          style,
        ]}
        pointerEvents="none"
      >
        <Text
          style={[
            styles.countdownLabel,
            compact && styles.countdownLabelCompact,
          ]}
          numberOfLines={1}
        >
          {`${limit.currentDropsCount}/${channel.maxDrops} drops`}
        </Text>
      </View>
    );
  },
);

/** Back-compat alias — older call sites still import `FlashCountdownPill`. */
export const FlashCountdownPill = LoomUrgencyPill;

/* -------------------------------------------------------------------------- */
/* Hard lockout pill                                                           */
/* -------------------------------------------------------------------------- */

export const WindowClosedPill: React.FC<{
  onPress: () => void;
  compact?: boolean;
  label?: string;
}> = React.memo(({ onPress, compact = false, label = 'Window Closed' }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.windowClosedPill,
      compact && styles.windowClosedPillCompact,
      pressed && styles.pressedSoft,
    ]}
    accessibilityRole="button"
    accessibilityLabel={`${label} — browse the archive`}
  >
    <LockIcon size={13} color={COLORS.zincMuted} />
    <Text
      style={[styles.windowClosedText, label.length > 18 && styles.windowClosedTextCompact]}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.86}
    >
      {label}
    </Text>
  </Pressable>
));

/* -------------------------------------------------------------------------- */
/* Coral Streak Flame                                                          */
/* -------------------------------------------------------------------------- */

export const StreakFlame: React.FC<{
  days: number;
  size?: number;
  compact?: boolean;
}> = React.memo(({ days, size = 13, compact = false }) => {
  if (days <= 0) return null;
  return (
    <View
      style={[styles.flamePill, compact && styles.flamePillCompact]}
      pointerEvents="none"
      accessibilityLabel={`${days}-day Drop streak`}
    >
      <FlameIcon size={size} color={COLORS.coral} />
      <Text style={[styles.flameText, compact && styles.flameTextCompact]}>
        {days}
      </Text>
    </View>
  );
});

/* -------------------------------------------------------------------------- */
/* C. Architect Live Pulse                                                     */
/* -------------------------------------------------------------------------- */

export const LivePulsePill: React.FC<{
  status: PulseStatus | undefined;
  compact?: boolean;
}> = React.memo(({ status, compact = false }) => {
  const hot = status === 'hot';
  const cooling = status === 'cooling';
  const dotColor = cooling
    ? COLORS.zincMuted
    : hot
      ? COLORS.coral
      : COLORS.white;

  return (
    <View
      style={[styles.pulsePill, compact && styles.pulsePillCompact]}
      pointerEvents="none"
    >
      <UrgencyPulseDot
        color={dotColor}
        pulsing={hot}
        hollow={cooling}
        size={6}
      />
      <Text
        style={[
          styles.pulseText,
          hot && styles.pulseTextHot,
          cooling && styles.pulseTextCooling,
          compact && styles.pulseTextCompact,
        ]}
        numberOfLines={1}
      >
        {pulseLabel(status)}
      </Text>
    </View>
  );
});

/* -------------------------------------------------------------------------- */
/* C. Cooling-Off Nudge Card (architect-only, mounted by callers)              */
/* -------------------------------------------------------------------------- */

export const CoolingNudgeCard: React.FC<{
  onDropReply: () => void;
  onShare: () => void;
}> = React.memo(({ onDropReply, onShare }) => (
  <View style={styles.coolingCard}>
    <View style={styles.coolingCopyRow}>
      <UrgencyPulseDot color={COLORS.coral} hollow size={7} />
      <Text style={styles.coolingCopy}>
        Your Loom is cooling off — drop a reply or share to keep it in Trending.
      </Text>
    </View>
    <View style={styles.coolingActions}>
      <Pressable
        onPress={onDropReply}
        style={({ pressed }) => [
          styles.coolingBtnPrimary,
          pressed && styles.pressedSoft,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Drop or reply to revive this Loom"
      >
        <Text style={styles.coolingBtnPrimaryText}>Drop / Reply</Text>
      </Pressable>
      <Pressable
        onPress={onShare}
        style={({ pressed }) => [
          styles.coolingBtnSecondary,
          pressed && styles.pressedSoft,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Share this Loom to revive it"
      >
        <ShareIcon size={12.5} color={COLORS.zincLight} />
        <Text style={styles.coolingBtnSecondaryText}>Share</Text>
      </Pressable>
    </View>
  </View>
));

/* -------------------------------------------------------------------------- */
/* B. At-risk streak warning (slim bar + dismissible floating pill)            */
/* -------------------------------------------------------------------------- */

interface StreakWarningProps {
  streakDays: number;
  expiresAt: number;
  onExpire?: () => void;
  onDrop: () => void;
  compact?: boolean;
  dismissible?: boolean;
  style?: StyleProp<ViewStyle>;
}

const StreakWarningInner: React.FC<StreakWarningProps> = ({
  streakDays,
  expiresAt,
  onExpire,
  onDrop,
  compact = false,
  dismissible = false,
  style,
}) => {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <View
      style={[
        styles.streakWarningRow,
        compact ? styles.streakWarningPill : styles.streakWarningBar,
        style,
      ]}
    >
      {compact && <UrgencyPulseDot color={COLORS.coral} pulsing size={5.5} />}

      <View style={styles.streakWarningCopy} pointerEvents="none">
        <Text
          style={[
            styles.streakWarningText,
            compact && styles.streakWarningTextCompact,
          ]}
          numberOfLines={1}
        >
          Your {streakDays}-day Drop streak dies in{' '}
        </Text>
        <LiveCountdownText
          expiresAt={expiresAt}
          format="hm"
          onExpire={onExpire}
          style={styles.streakWarningDigits}
        />
      </View>

      <Pressable
        onPress={onDrop}
        style={({ pressed }) => [
          styles.streakDropBtn,
          compact && styles.streakDropBtnCompact,
          pressed && styles.pressedSoft,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Drop now to secure your streak"
      >
        <Text style={styles.streakDropText}>Drop</Text>
      </Pressable>

      {dismissible && (
        <Pressable
          onPress={() => setDismissed(true)}
          hitSlop={8}
          style={styles.streakDismissBtn}
          accessibilityRole="button"
          accessibilityLabel="Dismiss streak reminder"
        >
          <CloseIcon size={11} color={COLORS.zincDim} />
        </Pressable>
      )}
    </View>
  );
};

export const StreakWarningBar = React.memo(StreakWarningInner);
export const StreakWarningPill = React.memo(StreakWarningInner);

/* -------------------------------------------------------------------------- */
/* Styles                                                                      */
/* -------------------------------------------------------------------------- */

const pressedSoft = { opacity: 0.86 } as const;

const styles = StyleSheet.create({
  dot: {
    flexShrink: 0,
  },
  pressedSoft,

  /* Countdown pill */
  countdownPill: {
    minHeight: 26,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
    maxWidth: '100%',
  },
  countdownPillCompact: {
    minHeight: 22,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  countdownPillActive: {
    backgroundColor: COLORS.glassUrgency,
    borderColor: COLORS.glassBorder,
  },
  countdownPillCritical: {
    backgroundColor: 'rgba(28, 16, 14, 0.90)',
    borderColor: COLORS.coralCriticalBorder,
  },
  countdownPillMuted: {
    backgroundColor: COLORS.glassMuted,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  countdownLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.zincLight,
    marginRight: 1,
  },
  countdownLabelCritical: {
    color: COLORS.coral,
    fontFamily: FONTS.semiBold,
  },
  countdownLabelMuted: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.zincDim,
  },
  countdownLabelCompact: {
    fontSize: 10.5,
  },
  countdownDigits: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  countdownDigitsCritical: {
    color: COLORS.coral,
  },
  countdownDigitsCompact: {
    fontSize: 10.5,
  },
  scarcitySuffix: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.zincLight,
    fontVariant: ['tabular-nums'],
  },
  scarcitySuffixCritical: {
    color: COLORS.coral,
    fontFamily: FONTS.semiBold,
  },
  scarcitySuffixCompact: {
    fontSize: 10.5,
  },

  /* Window closed */
  windowClosedPill: {
    minHeight: 52,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.glassMuted,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 18,
  },
  windowClosedPillCompact: {
    minHeight: 36,
  },
  windowClosedText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    letterSpacing: 0.3,
    color: COLORS.zincMuted,
  },
  windowClosedTextCompact: {
    fontSize: 11.5,
    letterSpacing: 0.1,
  },

  /* Streak flame */
  flamePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255, 79, 43, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 43, 0.22)',
  },
  flamePillCompact: {
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  flameText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.coral,
    fontVariant: ['tabular-nums'],
  },
  flameTextCompact: {
    fontSize: 11,
  },

  /* Live pulse */
  pulsePill: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.glassUrgency,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    maxWidth: '100%',
  },
  pulsePillCompact: {
    minHeight: 21,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  pulseText: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: COLORS.zincLight,
  },
  pulseTextCompact: {
    fontSize: 10,
  },
  pulseTextHot: {
    color: COLORS.coral,
    fontFamily: FONTS.semiBold,
  },
  pulseTextCooling: {
    color: COLORS.zincMuted,
  },

  /* Cooling nudge */
  coolingCard: {
    marginTop: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.glassUrgency,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  coolingCopyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingTop: 2,
  },
  coolingCopy: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.zincLight,
  },
  coolingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 11,
    paddingLeft: 15,
  },
  coolingBtnPrimary: {
    minHeight: 31,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coolingBtnPrimaryText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
  coolingBtnSecondary: {
    minHeight: 31,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  coolingBtnSecondaryText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.zincLight,
  },

  /* Streak warning */
  streakWarningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  streakWarningBar: {
    width: '100%',
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADII.sm,
    backgroundColor: 'rgba(16, 16, 20, 0.94)',
    borderWidth: 1,
    borderColor: COLORS.coralHairline,
  },
  streakWarningPill: {
    alignSelf: 'center',
    minHeight: 38,
    maxWidth: '92%',
    paddingHorizontal: 11,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.glassUrgency,
    borderWidth: 1,
    borderColor: COLORS.coralHairline,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
  },
  streakWarningCopy: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
    minWidth: 0,
  },
  streakWarningText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    color: COLORS.white,
    flexShrink: 1,
  },
  streakWarningTextCompact: {
    fontSize: 11.5,
  },
  streakWarningDigits: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.coral,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  streakDropBtn: {
    minHeight: 27,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakDropBtnCompact: {
    minHeight: 25,
    paddingHorizontal: 12,
  },
  streakDropText: {
    fontFamily: FONTS.extraBold,
    fontSize: 11.5,
    color: COLORS.white,
    letterSpacing: 0.3,
  },
  streakDismissBtn: {
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
