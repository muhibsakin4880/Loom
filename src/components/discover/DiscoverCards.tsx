import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { DiscoverCreatorItem } from '../../data/creatorProfiles';
import { CtaChannel } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { formatCompactCount } from '../../utils/format';
import { triggerLightHaptic } from '../../utils/haptics';
import {
  FlashCountdownPill,
  StreakFlame,
} from '../common/UrgencySurfaces';
import {
  CheckIcon,
  CloseIcon,
  LockIcon,
  SignalWaveIcon,
  UsersIcon,
} from '../icons/LoomIcons';

interface LoomCatalogueCardProps {
  channel: CtaChannel;
  isTunedIn: boolean;
  cardWidth?: number;
  cardHeight?: number;
  isRail?: boolean;
  onPressCard: (channel: CtaChannel) => void;
  onToggleTuneIn: (channel: CtaChannel) => void;
  onRemove: (channelId: string) => void;
}

/**
 * Loom Poster / Mini-Collage Card:
 * - Full-bleed vertical poster (`212x244` in rail) with 2-pane / 3-tile asymmetric
 *   collage when 2+ visual Drops exist, dark obsidian typographic backdrop for text-led Looms,
 *   whisper-subtle top-right dismiss `×`, smooth bottom scrim, clean metadata, and full-width `Tune In`.
 */
export const LoomCatalogueCard: React.FC<LoomCatalogueCardProps> = React.memo(({
  channel,
  isTunedIn,
  cardWidth = 212,
  cardHeight = 244,
  isRail = true,
  onPressCard,
  onToggleTuneIn,
  onRemove,
}) => {
  const [failedUris, setFailedUris] = useState<Record<string, boolean>>({});
  const tuneScale = useSharedValue(1);

  const visualUris = useMemo(() => {
    const out: string[] = [];
    for (const drop of channel.drops) {
      const uri = drop.mediaUrl || drop.imageUrl;
      if (uri && !failedUris[uri] && !out.includes(uri)) {
        out.push(uri);
        if (out.length >= 3) break;
      }
    }
    return out;
  }, [channel.drops, failedUris]);

  const seedDrop = channel.drops[0];
  const textExcerpt =
    seedDrop?.text ||
    seedDrop?.statement ||
    channel.instruction ||
    channel.title;

  const isFollowersOnly = channel.dropAccess === 'followers';
  const isFollowingOnly = channel.dropAccess === 'following';
  const isInviteOnly = channel.dropAccess === 'selected';
  const isCompactGrid = !isRail && cardWidth < 180;

  const handleMarkFailed = (uri: string) => {
    setFailedUris((prev) => (prev[uri] ? prev : { ...prev, [uri]: true }));
  };

  const handleTunePress = () => {
    triggerLightHaptic();
    tuneScale.value = withSequence(
      withSpring(0.94, { damping: 14, stiffness: 360 }),
      withSpring(1, { damping: 13, stiffness: 250 }),
    );
    onToggleTuneIn(channel);
  };

  const tuneAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: tuneScale.value }],
  }));

  return (
    <View
      style={[
        styles.loomPosterCard,
        { width: cardWidth, height: cardHeight },
        isRail && styles.railGap,
      ]}
    >
      {/* Visual Backdrop Layer */}
      <Pressable
        onPress={() => onPressCard(channel)}
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={`Open ${channel.title} Loom collection`}
      >
        {visualUris.length >= 2 ? (
          <View style={styles.collageContainer}>
            <View style={styles.collageMainPane}>
              <Image
                source={{ uri: visualUris[0] }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                onError={() => handleMarkFailed(visualUris[0])}
              />
            </View>
            <View style={styles.collageVerticalSeam} />
            <View style={styles.collageSideColumn}>
              <View style={styles.collageSideTile}>
                <Image
                  source={{ uri: visualUris[1] }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                  onError={() => handleMarkFailed(visualUris[1])}
                />
              </View>
              {visualUris.length >= 3 && (
                <>
                  <View style={styles.collageHorizontalSeam} />
                  <View style={styles.collageSideTile}>
                    <Image
                      source={{ uri: visualUris[2] }}
                      style={StyleSheet.absoluteFill}
                      resizeMode="cover"
                      onError={() => handleMarkFailed(visualUris[2])}
                    />
                  </View>
                </>
              )}
            </View>
          </View>
        ) : visualUris.length === 1 ? (
          <Image
            source={{ uri: visualUris[0] }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => handleMarkFailed(visualUris[0])}
          />
        ) : (
          <LinearGradient
            colors={['#17171F', '#111116', '#09090B']}
            style={styles.textBackdropSurface}
          >
            <Text style={styles.textBackdropExcerpt} numberOfLines={4}>
              {textExcerpt}
            </Text>
          </LinearGradient>
        )}

        <LinearGradient
          colors={[
            'rgba(9, 9, 11, 0.14)',
            'rgba(9, 9, 11, 0.42)',
            'rgba(9, 9, 11, 0.94)',
          ]}
          locations={[0, 0.42, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      </Pressable>

      {/* Floating Top Row */}
      <View style={styles.loomTopRow} pointerEvents="box-none">
        <View style={styles.loomBadgeGroup} pointerEvents="none">
          <View style={styles.categoryChip}>
            <Text style={styles.categoryChipText} numberOfLines={1}>
              {channel.category || 'Trending'}
            </Text>
          </View>

          {(isFollowersOnly || isFollowingOnly || isInviteOnly) && (
            <View
              style={[
                styles.accessMicroChip,
                isCompactGrid && styles.accessMicroChipCompact,
              ]}
            >
              {isInviteOnly ? (
                <LockIcon size={10} color={COLORS.zincLight} />
              ) : (
                <UsersIcon size={10} color={COLORS.zincLight} />
              )}
              {!isCompactGrid && (
                <Text style={styles.accessMicroText} numberOfLines={1}>
                  {isInviteOnly
                    ? 'Invite'
                    : isFollowingOnly
                      ? 'Following'
                      : 'Followers'}
                </Text>
              )}
            </View>
          )}
        </View>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            onRemove(channel.id);
          }}
          hitSlop={8}
          style={({ pressed }) => [
            styles.dismissCircleBtn,
            pressed && styles.pressedSoft,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Dismiss ${channel.title} Loom`}
        >
          <CloseIcon size={11} color="rgba(255, 255, 255, 0.82)" />
        </Pressable>
      </View>

      {/* Bottom Content Block */}
      <View
        style={[
          styles.loomBottomBlock,
          isCompactGrid && styles.loomBottomBlockCompact,
        ]}
        pointerEvents="box-none"
      >
        <Pressable
          onPress={() => onPressCard(channel)}
          style={({ pressed }) => [pressed && styles.pressedText]}
          accessibilityRole="button"
          accessibilityLabel={`View ${channel.title} Grid`}
        >
          <Text
            style={[
              styles.loomPosterTitle,
              isCompactGrid && styles.loomPosterTitleCompact,
            ]}
            numberOfLines={2}
          >
            {channel.title}
          </Text>
          <Text style={styles.loomPosterMeta} numberOfLines={1}>
            {formatCompactCount(channel.baseDropsCount)} drops · by{' '}
            {channel.architectHandle}
          </Text>

          {(channel.isFlash || channel.maxDrops != null) && (
            <View style={styles.flashPillSlot}>
              <FlashCountdownPill channel={channel} compact />
            </View>
          )}
        </Pressable>

        <Animated.View style={[styles.fullBtnWrap, tuneAnimStyle]}>
          <Pressable
            onPress={handleTunePress}
            style={({ pressed }) => [
              styles.tunePosterBtn,
              isCompactGrid && styles.tunePosterBtnCompact,
              isTunedIn ? styles.tunedPosterBtn : styles.untunedPosterBtn,
              pressed && styles.pressedBtn,
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              isTunedIn
                ? `Tuned in to ${channel.title}`
                : `Tune in to ${channel.title}`
            }
            accessibilityState={{ selected: isTunedIn }}
          >
            {isTunedIn && <View style={styles.tunedLiveDot} />}
            <SignalWaveIcon
              size={12.5}
              color={isTunedIn ? COLORS.white : COLORS.coralGlow}
            />
            <Text style={styles.tunePosterBtnText} numberOfLines={1}>
              {isTunedIn ? 'Tuned In' : 'Tune In'}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
});

interface CreatorCatalogueCardProps {
  creator: DiscoverCreatorItem;
  isFollowing: boolean;
  cardWidth?: number;
  isRail?: boolean;
  onPressCard: (handle: string) => void;
  onToggleFollow: (handle: string) => void;
  onRemove: (handle: string) => void;
}

/**
 * Slim Editorial Circular Creator Card:
 * - Distinct slim silhouette (`148px` wide in rail), whisper-subtle top-right `×`,
 *   centered `68px` circular avatar with subtle coral Architect ring,
 *   centered single-line Name + `@handle` + followers stat, and one full-width `Follow` pill.
 */
export const CreatorCatalogueCard: React.FC<CreatorCatalogueCardProps> = React.memo(({
  creator,
  isFollowing,
  cardWidth = 148,
  isRail = true,
  onPressCard,
  onToggleFollow,
  onRemove,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const followScale = useSharedValue(1);
  const avatarUri = creator.avatarUrl || creator.coverPreviewUrl;

  const handleFollowPress = () => {
    triggerLightHaptic();
    followScale.value = withSequence(
      withSpring(0.93, { damping: 14, stiffness: 360 }),
      withSpring(1, { damping: 13, stiffness: 250 }),
    );
    onToggleFollow(creator.handle);
  };

  const followAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: followScale.value }],
  }));

  return (
    <View
      style={[
        styles.creatorSlimCard,
        { width: cardWidth },
        isRail && styles.railGap,
      ]}
    >
      <Pressable
        onPress={() => {
          triggerLightHaptic();
          onRemove(creator.handle);
        }}
        hitSlop={8}
        style={({ pressed }) => [
          styles.creatorDismissBtn,
          pressed && styles.pressedSoft,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Dismiss ${creator.handle}`}
      >
        <CloseIcon size={10.5} color="rgba(161, 161, 170, 0.85)" />
      </Pressable>

      <Pressable
        onPress={() => onPressCard(creator.handle)}
        style={({ pressed }) => [
          styles.creatorCenterTap,
          pressed && styles.pressedText,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Open creator profile for ${creator.displayName} ${creator.handle}`}
      >
        <View
          style={[
            styles.avatarRing,
            creator.isArchitect
              ? styles.avatarRingArchitect
              : styles.avatarRingDefault,
          ]}
        >
          <View
            style={[
              styles.avatarCircle,
              { backgroundColor: creator.avatarColor },
            ]}
          >
            <Text style={styles.avatarInitials}>{creator.initials}</Text>
            {avatarUri && !imgFailed && (
              <Image
                source={{ uri: avatarUri }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                onError={() => setImgFailed(true)}
              />
            )}
          </View>
        </View>

        <View style={styles.architectSlot}>
          {creator.isArchitect ? (
            <View style={styles.architectMicroRow}>
              <View style={styles.architectMicroDot} />
              <Text style={styles.architectMicroLabel}>Architect</Text>
            </View>
          ) : (
            <Text style={styles.creatorMicroLabel}>Creator</Text>
          )}
        </View>

        <Text style={styles.creatorDisplayName} numberOfLines={1}>
          {creator.displayName}
        </Text>
        <Text style={styles.creatorHandleText} numberOfLines={1}>
          {creator.handle}
        </Text>
        <View style={styles.creatorStatRow}>
          <Text style={styles.creatorFollowersText} numberOfLines={1}>
            {formatCompactCount(creator.followersCount)} followers
          </Text>
          <StreakFlame days={creator.streakDays ?? 0} size={11} compact />
        </View>
      </Pressable>

      <Animated.View style={[styles.fullFollowWrap, followAnimStyle]}>
        <Pressable
          onPress={handleFollowPress}
          style={({ pressed }) => [
            styles.creatorFollowBtn,
            isFollowing ? styles.creatorFollowingPill : styles.creatorFollowPill,
            pressed && styles.pressedBtn,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            isFollowing
              ? `Following ${creator.handle}`
              : `Follow ${creator.handle}`
          }
          accessibilityState={{ selected: isFollowing }}
        >
          {isFollowing && <CheckIcon size={11} color={COLORS.white} />}
          <Text
            style={[
              styles.creatorFollowBtnText,
              isFollowing
                ? styles.creatorFollowingText
                : styles.creatorFollowText,
            ]}
            numberOfLines={1}
          >
            {isFollowing ? 'Following' : 'Follow'}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  railGap: {
    marginRight: 12,
  },
  // Loom Poster / Mini-Collage Styles
  loomPosterCard: {
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#121217',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    position: 'relative',
    flexShrink: 0,
  },
  collageContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
  },
  collageMainPane: {
    flex: 65,
    height: '100%',
    position: 'relative',
    backgroundColor: '#16161D',
  },
  collageVerticalSeam: {
    width: 2,
    height: '100%',
    backgroundColor: COLORS.obsidian,
  },
  collageSideColumn: {
    flex: 35,
    height: '100%',
    flexDirection: 'column',
  },
  collageSideTile: {
    flex: 1,
    width: '100%',
    position: 'relative',
    backgroundColor: '#16161D',
  },
  collageHorizontalSeam: {
    height: 2,
    width: '100%',
    backgroundColor: COLORS.obsidian,
  },
  textBackdropSurface: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: 14,
    paddingTop: 48,
    paddingBottom: 112,
    justifyContent: 'center',
  },
  textBackdropExcerpt: {
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    lineHeight: 19.5,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  loomTopRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  loomBadgeGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    overflow: 'hidden',
  },
  categoryChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(9, 9, 11, 0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  categoryChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
    color: COLORS.zincLight,
  },
  accessMicroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7.5,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(9, 9, 11, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  accessMicroChipCompact: {
    paddingHorizontal: 6.5,
  },
  accessMicroText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10,
    color: COLORS.zincLight,
  },
  dismissCircleBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(9, 9, 11, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loomBottomBlock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 14,
  },
  loomBottomBlockCompact: {
    padding: 11,
  },
  loomPosterTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 15,
    lineHeight: 19,
    color: COLORS.white,
    letterSpacing: 0.25,
  },
  loomPosterTitleCompact: {
    fontSize: 13.5,
    lineHeight: 17.5,
  },
  loomPosterMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.zincMuted,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  flashPillSlot: {
    marginTop: 6,
    alignItems: 'flex-start',
  },
  fullBtnWrap: {
    marginTop: 10,
    width: '100%',
  },
  tunePosterBtn: {
    width: '100%',
    height: 36,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
  },
  tunePosterBtnCompact: {
    height: 34,
  },
  untunedPosterBtn: {
    backgroundColor: 'rgba(18, 18, 22, 0.80)',
    borderColor: 'rgba(255, 79, 43, 0.68)',
  },
  tunedPosterBtn: {
    backgroundColor: 'rgba(255, 79, 43, 0.22)',
    borderColor: COLORS.coral,
  },
  tunedLiveDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
    backgroundColor: COLORS.coral,
  },
  tunePosterBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.white,
  },
  // Creator Slim Circular Card Styles
  creatorSlimCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 14,
    alignItems: 'center',
    position: 'relative',
    flexShrink: 0,
  },
  creatorDismissBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  creatorCenterTap: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 4,
  },
  avatarRing: {
    width: 74,
    height: 74,
    borderRadius: 37,
    padding: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRingArchitect: {
    borderWidth: 1.5,
    borderColor: COLORS.coral,
  },
  avatarRingDefault: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  avatarCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: FONTS.bold,
    fontSize: 19,
    color: COLORS.white,
  },
  architectSlot: {
    height: 18,
    marginTop: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  architectMicroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  architectMicroDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
    backgroundColor: COLORS.coral,
  },
  architectMicroLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
    color: COLORS.zincLight,
  },
  creatorMicroLabel: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: COLORS.zincDim,
  },
  creatorDisplayName: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    color: COLORS.white,
    textAlign: 'center',
    marginTop: 3,
    width: '100%',
  },
  creatorHandleText: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.zincMuted,
    textAlign: 'center',
    marginTop: 1.5,
    width: '100%',
  },
  creatorFollowersText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincLight,
    textAlign: 'center',
    marginTop: 5,
    fontVariant: ['tabular-nums'],
  },
  creatorStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  fullFollowWrap: {
    width: '100%',
    marginTop: 12,
  },
  creatorFollowBtn: {
    width: '100%',
    height: 34,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
  },
  creatorFollowPill: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.white,
  },
  creatorFollowingPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderColor: 'rgba(255, 255, 255, 0.20)',
  },
  creatorFollowBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
  },
  creatorFollowText: {
    color: COLORS.obsidian,
  },
  creatorFollowingText: {
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.72,
  },
  pressedText: {
    opacity: 0.85,
  },
  pressedBtn: {
    opacity: 0.86,
  },
});
