import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  Share,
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
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../../theme/tokens';
import { CtaChannel } from '../../types/loom';
import { copyTextToClipboard } from '../../utils/clipboard';
import { formatCompactCount } from '../../utils/format';
import { triggerLightHaptic } from '../../utils/haptics';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import { CheckIcon, CloseIcon, CopyIcon, LinkIcon, ShareIcon } from '../icons/LoomIcons';

interface ShareLoomSheetProps {
  channel: CtaChannel | null;
  insets: EdgeInsets;
  zIndex?: number;
  onClose: () => void;
  onShowToast?: (message: string) => void;
}

type CopiedTarget = 'id' | 'link' | 'invite' | null;

export const ShareLoomSheet: React.FC<ShareLoomSheetProps> = React.memo(
  ({ channel: propChannel, insets, zIndex = 96, onClose, onShowToast }) => {
    const [copiedTarget, setCopiedTarget] = useState<CopiedTarget>(null);
    const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const requestCloseRef = useRef<() => void>(onClose);
    const cachedChannelRef = useRef<CtaChannel | null>(null);

    if (propChannel) {
      cachedChannelRef.current = propChannel;
    }
    const channel = propChannel ?? cachedChannelRef.current;
    const visible = propChannel !== null;

    const dragY = useSharedValue(0);

    const clearResetTimer = useCallback(() => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
    }, []);

    useEffect(() => {
      clearResetTimer();
      setCopiedTarget(null);
      if (visible) {
        dragY.value = 0;
      }
    }, [clearResetTimer, dragY, propChannel?.id, visible]);

    useEffect(() => clearResetTimer, [clearResetTimer]);

    const markCopied = useCallback(
      (target: Exclude<CopiedTarget, null>) => {
        clearResetTimer();
        setCopiedTarget(target);
        resetTimerRef.current = setTimeout(() => {
          setCopiedTarget(null);
          resetTimerRef.current = null;
        }, 1500);
      },
      [clearResetTimer],
    );

    const triggerClose = useCallback(() => {
      triggerLightHaptic();
      requestCloseRef.current();
    }, []);

    const panGesture = Gesture.Pan()
      .activeOffsetY([6, 6])
      .onUpdate((e) => {
        dragY.value =
          e.translationY > 0 ? e.translationY : e.translationY * 0.12;
      })
      .onEnd((e) => {
        if (e.translationY > 70 || e.velocityY > 520) {
          runOnJS(triggerClose)();
        } else {
          dragY.value = withSpring(0, { damping: 20, stiffness: 260 });
        }
      });

    const sheetStyle = useAnimatedStyle(() => ({
      transform: [{ translateY: dragY.value }],
    }));

    const handleCopyId = useCallback(async () => {
      if (!channel) return;
      triggerLightHaptic();
      await copyTextToClipboard(channel.numericId);
      markCopied('id');
    }, [channel, markCopied]);

    const handleCopyLink = useCallback(async () => {
      if (!channel) return;
      triggerLightHaptic();
      const shareUrl = `https://loom.app/${channel.numericId}`;
      await copyTextToClipboard(shareUrl);
      markCopied('link');
    }, [channel, markCopied]);

    const handleShareInvite = useCallback(async () => {
      if (!channel) return;
      triggerLightHaptic();
      const shareUrl = `https://loom.app/${channel.numericId}`;
      const inviteMessage = `${channel.title} on Loom (${channel.numericId}) — ${shareUrl}`;

      if (Platform.OS !== 'web') {
        try {
          await Share.share({
            title: channel.title,
            message: inviteMessage,
            url: shareUrl,
          });
          return;
        } catch {
          // Fall through cleanly to clipboard copy
        }
      }

      await copyTextToClipboard(inviteMessage);
      markCopied('invite');
      onShowToast?.(`Copied invite · ${channel.numericId}`);
    }, [channel, markCopied, onShowToast]);

    return (
      <SmoothTransitionOverlay
        visible={visible}
        variant="sheet"
        alignContent="bottom"
        zIndex={zIndex}
        onClose={onClose}
      >
        {({ requestClose }) => {
          requestCloseRef.current = requestClose;
          if (!channel) return null;

          const shareUrl = `https://loom.app/${channel.numericId}`;
          const isIdCopied = copiedTarget === 'id';
          const isLinkCopied = copiedTarget === 'link';
          const isInviteCopied = copiedTarget === 'invite';

          return (
            <GestureDetector gesture={panGesture}>
              <Animated.View
                testID="share-loom-sheet"
                style={[
                  styles.sheet,
                  { paddingBottom: Math.max(insets.bottom, 16) + 14 },
                  sheetStyle,
                ]}
              >
                <View style={styles.handleBar} />

                <View style={styles.headerRow}>
                  <View style={styles.headerTextCol}>
                    <Text style={styles.kicker}>SHARE LOOM</Text>
                    <Text style={styles.title} numberOfLines={2}>
                      {channel.title}
                    </Text>
                    <Text style={styles.subtitle} numberOfLines={1}>
                      by {channel.architectHandle} ·{' '}
                      {formatCompactCount(channel.baseDropsCount)}{' '}
                      {channel.baseDropsCount === 1 ? 'drop' : 'drops'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={triggerClose}
                    style={styles.closeBtn}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Close share sheet"
                  >
                    <CloseIcon size={18} color={COLORS.zincLight} />
                  </Pressable>
                </View>

                <View style={styles.cardsStack}>
                  {/* Loom ID Row — raw 8-digit number + 1-tap Copy */}
                  <View testID="share-sheet-loom-id-row" style={styles.infoRow}>
                    <View style={styles.infoMetaCol}>
                      <Text style={styles.infoLabel}>Loom ID</Text>
                      <Text
                        testID="share-sheet-loom-id-value"
                        style={styles.idDigitsText}
                        selectable
                      >
                        {channel.numericId}
                      </Text>
                    </View>

                    <Pressable
                      testID="share-sheet-copy-id-btn"
                      onPress={handleCopyId}
                      style={({ pressed }) => [
                        styles.copyBtn,
                        isIdCopied && styles.copyBtnDone,
                        pressed && styles.pressedSoft,
                      ]}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isIdCopied
                          ? 'Loom ID copied'
                          : `Copy Loom ID ${channel.numericId}`
                      }
                    >
                      {isIdCopied ? (
                        <CheckIcon size={13} color={COLORS.coralGlow} />
                      ) : (
                        <CopyIcon size={13} color={COLORS.white} />
                      )}
                      <Text
                        style={[
                          styles.copyBtnText,
                          isIdCopied && styles.copyBtnTextDone,
                        ]}
                      >
                        {isIdCopied ? 'Copied' : 'Copy'}
                      </Text>
                    </Pressable>
                  </View>

                  {/* Share Link Row referencing 8-digit ID */}
                  <View testID="share-sheet-link-row" style={styles.infoRow}>
                    <View style={styles.infoMetaCol}>
                      <Text style={styles.infoLabel}>Loom Link</Text>
                      <View style={styles.linkValueRow}>
                        <LinkIcon size={12.5} color={COLORS.zincMuted} />
                        <Text
                          testID="share-sheet-link-value"
                          style={styles.linkValueText}
                          numberOfLines={1}
                        >
                          {shareUrl}
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      testID="share-sheet-copy-link-btn"
                      onPress={handleCopyLink}
                      style={({ pressed }) => [
                        styles.copyBtn,
                        isLinkCopied && styles.copyBtnDone,
                        pressed && styles.pressedSoft,
                      ]}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isLinkCopied ? 'Loom link copied' : `Copy link ${shareUrl}`
                      }
                    >
                      {isLinkCopied ? (
                        <CheckIcon size={13} color={COLORS.coralGlow} />
                      ) : (
                        <CopyIcon size={13} color={COLORS.white} />
                      )}
                      <Text
                        style={[
                          styles.copyBtnText,
                          isLinkCopied && styles.copyBtnTextDone,
                        ]}
                      >
                        {isLinkCopied ? 'Copied' : 'Copy'}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <Pressable
                  testID="share-sheet-share-invite-btn"
                  onPress={handleShareInvite}
                  style={({ pressed }) => [
                    styles.primaryShareBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Share ${channel.title}`}
                >
                  {isInviteCopied ? (
                    <CheckIcon size={16} color={COLORS.white} />
                  ) : (
                    <ShareIcon size={16} color={COLORS.white} />
                  )}
                  <Text style={styles.primaryShareText}>
                    {isInviteCopied ? 'Copied Invite' : 'Share Loom'}
                  </Text>
                </Pressable>
              </Animated.View>
            </GestureDetector>
          );
        }}
      </SmoothTransitionOverlay>
    );
  },
);

const styles = StyleSheet.create({
  sheet: {
    width: '100%',
    backgroundColor: '#121216',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  kicker: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 1.3,
    color: COLORS.coralGlow,
    marginBottom: 4,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    lineHeight: 23,
    color: COLORS.white,
  },
  subtitle: {
    marginTop: 3,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  cardsStack: {
    gap: 10,
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(9, 9, 11, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  infoMetaCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  infoLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincMuted,
  },
  idDigitsText: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: 0.9,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  linkValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linkValueText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: COLORS.zincLight,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minWidth: 78,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  copyBtnDone: {
    backgroundColor: 'rgba(255, 79, 43, 0.16)',
    borderColor: 'rgba(255, 79, 43, 0.45)',
  },
  copyBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12.5,
    color: COLORS.white,
  },
  copyBtnTextDone: {
    color: COLORS.coralGlow,
  },
  primaryShareBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.coral,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryShareText: {
    fontFamily: FONTS.extraBold,
    fontSize: 14.5,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
  pressedSoft: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
