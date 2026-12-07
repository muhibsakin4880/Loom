import React, { useEffect } from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../../theme/tokens';
import { CloseIcon } from '../icons/LoomIcons';
import { formatCompactCount } from '../../utils/format';
import { CreatorInsights } from '../../utils/profileMetrics';
import { triggerLightHaptic } from '../../utils/haptics';

interface CreatorInsightsSheetProps {
  visible: boolean;
  insets: EdgeInsets;
  creatorHandle: string | null;
  isOwnProfile: boolean;
  insights: CreatorInsights | null;
  onClose: () => void;
}

export const CreatorInsightsSheet: React.FC<CreatorInsightsSheetProps> = ({
  visible,
  insets,
  creatorHandle,
  isOwnProfile,
  insights,
  onClose,
}) => {
  const translateY = useSharedValue(440);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      backdropOpacity.value = withTiming(1, { duration: 190 });
      translateY.value = withSpring(0, {
        damping: 22,
        stiffness: 255,
        mass: 0.82,
      });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 150 });
      translateY.value = withTiming(440, { duration: 170 });
    }
  }, [backdropOpacity, translateY, visible]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose, visible]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, visible]);

  const panGesture = Gesture.Pan()
    .activeOffsetY([6, 6])
    .onUpdate((e) => {
      translateY.value =
        e.translationY > 0 ? e.translationY : e.translationY * 0.14;
    })
    .onEnd((e) => {
      if (e.translationY > 75 || e.velocityY > 520) {
        translateY.value = withTiming(440, { duration: 170 }, (finished) => {
          if (finished) runOnJS(onClose)();
        });
      } else {
        translateY.value = withSpring(0, { damping: 20, stiffness: 260 });
      }
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!visible || !insights) return null;

  const titleText =
    isOwnProfile || !creatorHandle
      ? 'Creator Insights'
      : `${creatorHandle} · Insights`;
  const loomsNoun = insights.loomsCount === 1 ? 'Loom' : 'Looms';
  const dropsNoun = insights.dropsCount === 1 ? 'Drop' : 'Drops';

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close creator insights"
        />
      </Animated.View>

      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            sheetStyle,
          ]}
        >
          <View style={styles.handleBar} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <Text style={styles.title} numberOfLines={1}>
                {titleText}
              </Text>
              <Text style={styles.subtitle}>
                Live impact across all Looms and Drops
              </Text>
            </View>
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onClose();
              }}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close creator insights"
            >
              <CloseIcon size={18} color={COLORS.zincLight} />
            </Pressable>
          </View>

          {/* Hero Reach Metric */}
          <View style={styles.heroReachBlock}>
            <Text style={styles.heroReachValue}>
              {formatCompactCount(insights.totalReach)}
            </Text>
            <Text style={styles.heroReachLabel}>Total Reach</Text>
          </View>

          {/* Clean 2x2 Minimal Metric Breakdown */}
          <View style={styles.gridCard}>
            <View style={styles.gridRow}>
              <View style={styles.gridCell}>
                <Text style={styles.cellValue}>
                  {formatCompactCount(insights.totalViews)}
                </Text>
                <Text style={styles.cellLabel}>Total Views</Text>
              </View>

              <View style={styles.verticalDivider} />

              <View style={styles.gridCell}>
                <Text style={styles.cellValue}>
                  {formatCompactCount(insights.tunedInCrowd)}
                </Text>
                <Text style={styles.cellLabel}>Tuned-In Crowd</Text>
              </View>
            </View>

            <View style={styles.horizontalDivider} />

            <View style={styles.gridRow}>
              <View style={styles.gridCell}>
                <Text style={styles.cellValue}>
                  {formatCompactCount(insights.sparksEarned)}
                </Text>
                <Text style={styles.cellLabel}>Sparks Earned</Text>
              </View>

              <View style={styles.verticalDivider} />

              <View style={styles.gridCell}>
                <Text style={styles.cellValueCompact} numberOfLines={1}>
                  {insights.loomsCount} {loomsNoun} · {insights.dropsCount}{' '}
                  {dropsNoun}
                </Text>
                <Text style={styles.cellLabel}>Contributions</Text>
              </View>
            </View>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 91,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  },
  sheet: {
    backgroundColor: 'rgba(18, 18, 22, 0.96)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handleBar: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 18,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 18.5,
    color: COLORS.white,
    letterSpacing: -0.25,
  },
  subtitle: {
    marginTop: 2,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.zincMuted,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  heroReachBlock: {
    alignItems: 'center',
    paddingBottom: 18,
    gap: 3,
  },
  heroReachValue: {
    fontFamily: FONTS.extraBold,
    fontSize: 36,
    lineHeight: 42,
    color: COLORS.white,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  heroReachLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.zincMuted,
    letterSpacing: 0.2,
  },
  gridCard: {
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  gridCell: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  verticalDivider: {
    width: StyleSheet.hairlineWidth,
    height: 44,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  horizontalDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  cellValue: {
    fontFamily: FONTS.semiBold,
    fontSize: 18,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  cellValueCompact: {
    fontFamily: FONTS.semiBold,
    fontSize: 14.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  cellLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.zincMuted,
  },
});
