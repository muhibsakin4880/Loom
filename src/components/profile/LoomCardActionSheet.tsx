import React, { useEffect, useState } from 'react';
import {
  BackHandler,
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
import { CtaChannel } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import {
  CloseIcon,
  LinkIcon,
  LockIcon,
  MixedLayersIcon,
  TrashIcon,
} from '../icons/LoomIcons';
import {
  formatDropAccessSelectorLabel,
  getChannelDropAccess,
} from '../../utils/dropAccess';
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics';

interface LoomCardActionSheetProps {
  channel: CtaChannel | null;
  insets: EdgeInsets;
  onClose: () => void;
  onOpenGrid: (channel: CtaChannel) => void;
  onCopyInvite: (channel: CtaChannel) => void;
  onEditDropAccess: (channel: CtaChannel) => void;
  onConfirmDelete: (channel: CtaChannel) => void;
}

export const LoomCardActionSheet: React.FC<LoomCardActionSheetProps> = ({
  channel,
  insets,
  onClose,
  onOpenGrid,
  onCopyInvite,
  onEditDropAccess,
  onConfirmDelete,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const translateY = useSharedValue(380);
  const backdropOpacity = useSharedValue(0);

  const visible = channel !== null;

  useEffect(() => {
    setConfirmDelete(false);
    if (visible) {
      backdropOpacity.value = withTiming(1, { duration: 190 });
      translateY.value = withSpring(0, {
        damping: 22,
        stiffness: 260,
        mass: 0.82,
      });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 150 });
      translateY.value = withTiming(380, { duration: 170 });
    }
  }, [backdropOpacity, channel?.id, translateY, visible]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (confirmDelete) {
        setConfirmDelete(false);
        return true;
      }
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [confirmDelete, onClose, visible]);

  const panGesture = Gesture.Pan()
    .activeOffsetY([6, 6])
    .onUpdate((e) => {
      translateY.value =
        e.translationY > 0 ? e.translationY : e.translationY * 0.12;
    })
    .onEnd((e) => {
      if (e.translationY > 70 || e.velocityY > 520) {
        translateY.value = withTiming(380, { duration: 170 }, (finished) => {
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

  if (!channel) return null;

  const accessSummary = formatDropAccessSelectorLabel(
    getChannelDropAccess(channel),
    channel.allowedDroppers?.length ?? 0,
  );

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close Loom options"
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

          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <Text style={styles.kicker}>ARCHITECT LOOM</Text>
              <Text style={styles.title} numberOfLines={1}>
                {channel.title}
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
              accessibilityLabel="Close Loom options"
            >
              <CloseIcon size={18} color={COLORS.zincLight} />
            </Pressable>
          </View>

          {confirmDelete ? (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>Delete "{channel.title}"?</Text>
              <Text style={styles.confirmSub}>
                This permanently removes this Loom and its showcase card from
                your active session.
              </Text>
              <View style={styles.confirmBtnRow}>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    setConfirmDelete(false);
                  }}
                  style={({ pressed }) => [
                    styles.cancelBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel delete"
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerMediumHaptic();
                    onConfirmDelete(channel);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.confirmDeleteBtn,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Confirm Delete Loom"
                >
                  <Text style={styles.confirmDeleteText}>Confirm Delete</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.actionsList}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onClose();
                  onOpenGrid(channel);
                }}
                style={({ pressed }) => [
                  styles.actionRow,
                  styles.primaryRow,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Open Collection Grid"
              >
                <View style={styles.iconCircleCoral}>
                  <MixedLayersIcon size={16} color={COLORS.coralGlow} />
                </View>
                <Text style={styles.actionText}>Open Collection Grid</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onCopyInvite(channel);
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.actionRow,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Copy Architect Invite Link"
              >
                <View style={styles.iconCircleNeutral}>
                  <LinkIcon size={16} color={COLORS.zincLight} />
                </View>
                <Text style={styles.actionText}>
                  Copy Architect Invite Link
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onClose();
                  onEditDropAccess(channel);
                }}
                style={({ pressed }) => [
                  styles.actionRow,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Edit Drop Access, currently ${accessSummary}`}
              >
                <View style={styles.iconCircleNeutral}>
                  <LockIcon size={16} color={COLORS.zincLight} />
                </View>
                <View style={styles.actionTextCol}>
                  <Text style={styles.actionText}>Edit Drop Access</Text>
                  <Text style={styles.actionSubText}>{accessSummary}</Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setConfirmDelete(true);
                }}
                style={({ pressed }) => [
                  styles.actionRow,
                  styles.dangerRow,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Delete Loom"
              >
                <View style={styles.iconCircleDanger}>
                  <TrashIcon size={16} color="#FF6B6B" />
                </View>
                <Text style={styles.dangerText}>Delete Loom</Text>
              </Pressable>
            </View>
          )}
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
    zIndex: 92,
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
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handleBar: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 1.1,
    color: COLORS.coralGlow,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 16.5,
    color: COLORS.white,
    letterSpacing: -0.2,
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
  actionsList: {
    gap: 10,
  },
  actionRow: {
    minHeight: 54,
    borderRadius: 16,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  primaryRow: {
    backgroundColor: 'rgba(255, 79, 43, 0.12)',
    borderColor: COLORS.coralBorder,
  },
  dangerRow: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.28)',
  },
  iconCircleCoral: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 79, 43, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleNeutral: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleDanger: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.white,
  },
  actionTextCol: {
    flex: 1,
    gap: 1,
  },
  actionSubText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincMuted,
  },
  dangerText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: '#FF7B7B',
  },
  confirmBox: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.28)',
    gap: 10,
  },
  confirmTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 16,
    color: COLORS.white,
  },
  confirmSub: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.zincMuted,
  },
  confirmBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  confirmDeleteBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDeleteText: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
