import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  CtaChannel,
  DropItem,
  LoomUser,
  MediaPickerKind,
} from '../../types/loom';
import { COLORS } from '../../theme/tokens';
import { UnifiedDropComposer } from './UnifiedDropComposer';

interface QuickDropModalProps {
  channel: CtaChannel | null;
  user: LoomUser | null;
  insets: EdgeInsets;
  /** Optional explicit media picker override when opened from an empty filter state. */
  initialMediaPicker?: MediaPickerKind | null;
  onClose: () => void;
  onPublishDrop: (channel: CtaChannel, newDrop: DropItem) => void;
}

export const QuickDropModal: React.FC<QuickDropModalProps> = ({
  channel,
  user,
  insets,
  initialMediaPicker = null,
  onClose,
  onPublishDrop,
}) => {
  const { height } = useWindowDimensions();

  const [isPublishing, setIsPublishing] = useState(false);
  const [sessionCounter, setSessionCounter] = useState(0);

  const publishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const modalTranslateY = useSharedValue(height);
  const modalOpacity = useSharedValue(0);
  const heightSV = useSharedValue(height);

  const visible = channel !== null && user !== null;

  useEffect(() => {
    heightSV.value = height;
    if (!visible) {
      modalTranslateY.value = height;
    }
  }, [height, heightSV, modalTranslateY, visible]);

  useEffect(() => {
    if (visible) {
      setIsPublishing(false);
      setSessionCounter((c) => c + 1);
      modalOpacity.value = withTiming(1, { duration: 190 });
      modalTranslateY.value = withSpring(0, {
        damping: 24,
        stiffness: 260,
        mass: 0.84,
        overshootClamping: true,
      });
    } else {
      modalOpacity.value = withTiming(0, { duration: 160 });
      modalTranslateY.value = heightSV.value;
    }
  }, [channel?.id, heightSV, modalOpacity, modalTranslateY, visible]);

  useEffect(() => {
    return () => {
      if (publishTimerRef.current) clearTimeout(publishTimerRef.current);
    };
  }, []);

  const modalAnimStyle = useAnimatedStyle(() => ({
    opacity: modalOpacity.value,
    transform: [{ translateY: modalTranslateY.value }],
  }));

  if (!channel || !user) return null;

  const handlePublish = (draftDrop: DropItem) => {
    if (isPublishing) return;
    setIsPublishing(true);
    publishTimerRef.current = setTimeout(() => {
      setIsPublishing(false);
      onPublishDrop(channel, draftDrop);
    }, 300);
  };

  return (
    <Animated.View style={[styles.modalRoot, modalAnimStyle]}>
      <UnifiedDropComposer
        ctaTitle={channel.title}
        user={user}
        insets={insets}
        submitLabel="Drop"
        isSubmitting={isPublishing}
        initialMediaPicker={initialMediaPicker}
        resetKey={`quick-${channel.id}-${sessionCounter}`}
        onPublish={handlePublish}
        onClose={onClose}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.obsidian,
    zIndex: 90,
  },
});
