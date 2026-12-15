import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  CtaChannel,
  DropItem,
  LoomUser,
  MediaPickerKind,
} from '../../types/loom';
import { COLORS } from '../../theme/tokens';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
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

export const QuickDropModal: React.FC<QuickDropModalProps> = React.memo(
  ({
    channel,
    user,
    insets,
    initialMediaPicker = null,
    onClose,
    onPublishDrop,
  }) => {
    const [isPublishing, setIsPublishing] = useState(false);
    const [sessionCounter, setSessionCounter] = useState(0);

    const publishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const cachedChannelRef = useRef<CtaChannel | null>(null);
    const cachedUserRef = useRef<LoomUser | null>(null);

    if (channel) cachedChannelRef.current = channel;
    if (user) cachedUserRef.current = user;

    const visible = channel !== null && user !== null;
    const activeChannel = channel ?? cachedChannelRef.current;
    const activeUser = user ?? cachedUserRef.current;

    useEffect(() => {
      if (visible) {
        setIsPublishing(false);
        setSessionCounter((c) => c + 1);
      }
    }, [channel?.id, visible]);

    useEffect(() => {
      return () => {
        if (publishTimerRef.current) clearTimeout(publishTimerRef.current);
      };
    }, []);

    return (
      <SmoothTransitionOverlay
        visible={visible}
        variant="sheet"
        alignContent="stretch"
        zIndex={90}
        isHigherModalOpen={true}
        dismissOnBackdropPress={false}
        onClose={onClose}
      >
        {({ requestClose }) => {
          if (!activeChannel || !activeUser) return null;

          const handlePublish = (draftDrop: DropItem) => {
            if (isPublishing) return;
            setIsPublishing(true);
            publishTimerRef.current = setTimeout(() => {
              setIsPublishing(false);
              onPublishDrop(activeChannel, draftDrop);
            }, 300);
          };

          return (
            <View style={styles.modalRoot}>
              <UnifiedDropComposer
                ctaTitle={activeChannel.title}
                user={activeUser}
                insets={insets}
                submitLabel="Drop"
                isSubmitting={isPublishing}
                initialMediaPicker={initialMediaPicker}
                resetKey={`quick-${activeChannel.id}-${sessionCounter}`}
                onPublish={handlePublish}
                onClose={requestClose}
              />
            </View>
          );
        }}
      </SmoothTransitionOverlay>
    );
  },
);

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.obsidian,
  },
});
