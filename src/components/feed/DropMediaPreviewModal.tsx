import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useViewportDimensions } from '../../utils/webLayout';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { DropItem } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { GlassSurface } from '../common/GlassSurface';
import { InteractiveVideoPlayer } from '../common/InteractiveVideoPlayer';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import {
  CameraIcon,
  CloseIcon,
  PauseIcon,
  PlayBadgeIcon,
  VolumeActiveIcon,
  VolumeMutedIcon,
} from '../icons/LoomIcons';
import { resolveDropContent } from '../../utils/dropContent';
import { formatDurationMMSS } from '../../utils/format';
import { triggerLightHaptic } from '../../utils/haptics';

interface DropMediaPreviewModalProps {
  drop: DropItem | null;
  insets: EdgeInsets;
  isMuted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
}

export const DropMediaPreviewModal: React.FC<DropMediaPreviewModalProps> =
  React.memo(({
    drop: propDrop,
    insets,
    isMuted,
    onToggleMute,
    onClose,
  }) => {
    const { width, height } = useViewportDimensions();
    const [imageFailed, setImageFailed] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [elapsedMs, setElapsedMs] = useState(0);
    const [isExiting, setIsExiting] = useState(false);
    const lastTickRef = useRef<number>(Date.now());
    const cachedDropRef = useRef<DropItem | null>(null);
    if (propDrop) cachedDropRef.current = propDrop;
    const drop = propDrop ?? cachedDropRef.current;

    const kenBurnsScale = useSharedValue(1.01);

    const visible = propDrop !== null;
    const resolved = drop ? resolveDropContent(drop) : null;
    const isVideo = resolved?.mediaType === 'video';
    const isReel = resolved?.mediaType === 'reel';
    const durationSec = resolved?.durationSec ?? 10;
    const durationMs = durationSec * 1000;

    useEffect(() => {
      if (visible) {
        setImageFailed(false);
        setIsPaused(false);
        setElapsedMs(0);
        setIsExiting(false);
      }
    }, [propDrop?.id, visible]);

    useEffect(() => {
      if (!visible || isExiting || !isReel || isPaused) {
        cancelAnimation(kenBurnsScale);
        return;
      }

      lastTickRef.current = Date.now();
      const timer = setInterval(() => {
        const now = Date.now();
        const delta = now - lastTickRef.current;
        lastTickRef.current = now;
        setElapsedMs((prev) => (prev + delta) % durationMs);
      }, 100);

      kenBurnsScale.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 4200, easing: Easing.inOut(Easing.quad) }),
          withTiming(1.01, { duration: 4200, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        true,
      );

      return () => {
        clearInterval(timer);
        cancelAnimation(kenBurnsScale);
      };
    }, [durationMs, isExiting, isPaused, isReel, kenBurnsScale, visible]);

    const mediaAnimStyle = useAnimatedStyle(() => ({
      transform: isReel ? [{ scale: kenBurnsScale.value }] : [],
    }));

    const progressRatio = Math.min(1, elapsedMs / durationMs);
    const currentSec = Math.min(durationSec, Math.floor((elapsedMs + 250) / 1000));

    return (
      <SmoothTransitionOverlay
        visible={visible}
        variant="sheet"
        alignContent="stretch"
        zIndex={85}
        dismissOnBackdropPress={false}
        onBeginClose={() => setIsExiting(true)}
        onClose={onClose}
      >
        {({ requestClose, isClosing }) => {
          if (!drop || !resolved) return null;

          return (
            <View style={styles.root} pointerEvents="box-none">
              {isVideo ? (
                <View style={styles.videoModalStage}>
                  <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={requestClose}
                    accessibilityLabel="Close video preview"
                  />
                  <InteractiveVideoPlayer
                    dropId={drop.id}
                    uri={resolved.mediaUrl}
                    backdropGradient={drop.backdropGradient}
                    durationSec={resolved.durationSec}
                    aspectRatio={resolved.aspectRatio}
                    maxWidth={Math.max(240, width - 28)}
                    maxHeight={Math.max(240, height - insets.top - insets.bottom - 130)}
                    edgeToEdge={false}
                    isActive={visible && !isClosing}
                    isMuted={isMuted}
                    onToggleMute={onToggleMute}
                  />
                </View>
              ) : (
                <Pressable
                  style={StyleSheet.absoluteFill}
                  onPress={isReel ? () => setIsPaused((p) => !p) : requestClose}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isReel ? (isPaused ? 'Resume reel' : 'Pause reel') : 'Close preview'
                  }
                >
          <View style={styles.mediaStage}>
            {resolved.mediaUrl && !imageFailed ? (
              <Animated.View style={[styles.imageWrap, mediaAnimStyle]}>
                <Image
                  source={{ uri: resolved.mediaUrl }}
                  style={styles.mediaImage}
                  resizeMode="contain"
                  onError={() => setImageFailed(true)}
                />
              </Animated.View>
            ) : (
              <View style={styles.fallbackBox}>
                <CameraIcon size={32} color={COLORS.zincMuted} />
                <Text style={styles.fallbackText}>Media preview unavailable</Text>
              </View>
            )}

            {isReel && isPaused && (
              <View style={styles.pauseOverlay} pointerEvents="none">
                <View style={styles.pauseCircle}>
                  <PlayBadgeIcon size={28} color={COLORS.white} />
                </View>
              </View>
            )}
          </View>
        </Pressable>
      )}

      {/* Top controls: clean × Close left, mute toggle right if Reel */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, 10) + 8 },
        ]}
        pointerEvents="box-none"
      >
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            requestClose();
          }}
          style={styles.closeBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Close media preview"
        >
          <GlassSurface
            borderRadius={22}
            pointerEvents="none"
            style={styles.closeGlass}
          >
            <CloseIcon size={19} color={COLORS.white} />
          </GlassSurface>
        </Pressable>

        {isReel && (
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              onToggleMute();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isMuted ? 'Unmute reel audio' : 'Mute reel audio'}
          >
            <GlassSurface
              borderRadius={999}
              pointerEvents="none"
              style={styles.soundPill}
            >
              {isMuted ? (
                <VolumeMutedIcon size={14} color={COLORS.white} />
              ) : (
                <VolumeActiveIcon size={14} color={COLORS.coralGlow} />
              )}
              <Text style={styles.soundText}>
                {isMuted ? 'Muted' : 'Sound On'}
              </Text>
            </GlassSurface>
          </Pressable>
        )}
      </View>

      {isReel && (
        <View
          style={[
            styles.scrubberWrap,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
          ]}
          pointerEvents="none"
        >
          <View style={styles.reelMetaRow}>
            <View style={styles.stateChip}>
              {isPaused ? (
                <PlayBadgeIcon size={10} color={COLORS.white} />
              ) : (
                <PauseIcon size={10} color={COLORS.coralGlow} />
              )}
              <Text style={styles.stateText}>
                {isPaused ? 'Paused' : 'Playing 10s Reel'}
              </Text>
            </View>
            <Text style={styles.timeText}>
              {formatDurationMMSS(currentSec)} / {formatDurationMMSS(durationSec)}
            </Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.round(progressRatio * 1000) / 10}%` },
              ]}
            />
          </View>
        </View>
      )}
            </View>
          );
        }}
      </SmoothTransitionOverlay>
    );
  });

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.obsidian,
  },
  mediaStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 64,
  },
  videoModalStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  imageWrap: {
    width: '100%',
    height: '100%',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  fallbackBox: {
    alignItems: 'center',
    gap: 10,
  },
  fallbackText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.zincMuted,
  },
  pauseOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlass: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.80)',
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  soundPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: 'rgba(18, 18, 22, 0.80)',
  },
  soundText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.zincLight,
  },
  scrubberWrap: {
    position: 'absolute',
    bottom: 0,
    left: 16,
    right: 16,
    gap: 6,
  },
  reelMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stateText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.zincLight,
  },
  timeText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.zincMuted,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: COLORS.coral,
  },
});
