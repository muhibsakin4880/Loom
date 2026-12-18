import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  GestureResponderEvent,
  Image,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StoryFrame } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { GlassSurface } from '../common/GlassSurface';
import {
  CameraIcon,
  PauseIcon,
  PlayBadgeIcon,
  StoryFramesIcon,
} from '../icons/LoomIcons';
import { triggerLightHaptic } from '../../utils/haptics';

interface StoryDropPlayerProps {
  dropId: string;
  frames: StoryFrame[];
  width: number;
  height: number;
  topChromeOffset: number;
  bottomCaptionOffset: number;
  /** False when swiped off to another Drop or Loom -> resets cleanly to frame 0. */
  isSelectedDrop: boolean;
  /** True only when centered, focused, and no overlay/modal is open -> freezes timer otherwise. */
  isPlaying: boolean;
  /** When false (Autoplay Off), Story stays paused on frame 1 until tapped. */
  autoplayEnabled?: boolean;
  shouldSuppressTap?: () => boolean;
  splashReplayKey?: number;
  /** Fires strictly on discrete frame index changes (never per-ms ticks). */
  onFrameChange?: (dropId: string, frameIndex: number) => void;
  /** Renders the Story-only smooth segmented line (Home Feed & Collection Viewer Stories). */
  showStorySegmentedLine?: boolean;
  /** Top Y offset for the segmented line when `showStorySegmentedLine` is true. */
  segmentedLineTopOffset?: number;
  /** Horizontal inset for the Story segmented line (default 14; Home Feed uses 16). */
  segmentedLineHorizontalInset?: number;
  /** TestID prefix so Home Feed and Collection Viewer selectors remain distinct. */
  segmentedLineTestIdPrefix?: string;
}

const DEFAULT_FRAME_MS = 5000;
const HOLD_THRESHOLD_MS = 180;
const DRAG_THRESHOLD_PX = 8;
const TICK_INTERVAL_MS = 100;

/**
 * Isolated, memoized Story Drop player.
 * - Keeps all autoplay intervals strictly local inside this leaf component.
 * - Immediately freezes in place whenever `!isPlaying` (overlay open or tab switch) or held.
 * - Uses a passive movement-aware tap/hold observer that never blocks parent 2D swipes.
 */
export const StoryDropPlayer: React.FC<StoryDropPlayerProps> = React.memo(
  ({
    dropId,
    frames,
    width,
    height,
    topChromeOffset,
    bottomCaptionOffset,
    isSelectedDrop,
    isPlaying,
    autoplayEnabled = true,
    shouldSuppressTap,
    splashReplayKey = 0,
    onFrameChange,
    showStorySegmentedLine = false,
    segmentedLineTopOffset,
    segmentedLineHorizontalInset = 14,
    segmentedLineTestIdPrefix = 'viewer-story',
  }) => {
    const [frameIndex, setFrameIndex] = useState(0);
    const [frameRunId, setFrameRunId] = useState(0);
    const [isHoldPaused, setIsHoldPaused] = useState(false);
    const [awaitingManualPlay, setAwaitingManualPlay] = useState(!autoplayEnabled);
    const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
    const [measuredSegmentWidth, setMeasuredSegmentWidth] = useState(0);

    const stageRef = useRef<React.ComponentRef<typeof View>>(null);
    const activeFillProgress = useRef(new Animated.Value(0)).current;
    const fillAnimRef = useRef<Animated.CompositeAnimation | null>(null);
    const elapsedMsRef = useRef(0);
    const lastTickRef = useRef(0);
    const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const didDragRef = useRef(false);
    const didHoldPauseRef = useRef(false);
    const gestureActiveRef = useRef(false);
    const gestureOriginRef = useRef<{
      x: number;
      y: number;
      localX: number;
      stageWidth: number;
      startTime: number;
    } | null>(null);

    const safeIndex =
      frames.length > 0 ? Math.min(frameIndex, frames.length - 1) : 0;
    const activeFrame = frames[safeIndex];
    const hasActiveFrame = Boolean(activeFrame);
    const frameDurationMs = Math.max(
      1200,
      activeFrame?.durationMs ?? DEFAULT_FRAME_MS,
    );

    const safeIndexRef = useRef(safeIndex);
    const framesLengthRef = useRef(frames.length);
    const widthRef = useRef(width);
    const isSelectedDropRef = useRef(isSelectedDrop);
    const isPlayingRef = useRef(isPlaying);
    const awaitingManualPlayRef = useRef(awaitingManualPlay);
    const shouldSuppressTapRef = useRef(shouldSuppressTap);

    safeIndexRef.current = safeIndex;
    framesLengthRef.current = frames.length;
    widthRef.current = width;
    isSelectedDropRef.current = isSelectedDrop;
    isPlayingRef.current = isPlaying;
    awaitingManualPlayRef.current = awaitingManualPlay;
    shouldSuppressTapRef.current = shouldSuppressTap;

    const clearHoldTimer = useCallback(() => {
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    }, []);

    // Reset cleanly to frame 0 when switching to another Drop or replaying splash
    useEffect(() => {
      if (!isSelectedDrop) {
        clearHoldTimer();
        fillAnimRef.current?.stop();
        fillAnimRef.current = null;
        activeFillProgress.setValue(0);
        gestureActiveRef.current = false;
        gestureOriginRef.current = null;
        didDragRef.current = false;
        didHoldPauseRef.current = false;
        setIsHoldPaused(false);
        setAwaitingManualPlay(!autoplayEnabled);
        setFrameIndex(0);
        elapsedMsRef.current = 0;
      }
    }, [activeFillProgress, autoplayEnabled, clearHoldTimer, isSelectedDrop]);

    useEffect(() => {
      clearHoldTimer();
      fillAnimRef.current?.stop();
      fillAnimRef.current = null;
      activeFillProgress.setValue(0);
      gestureActiveRef.current = false;
      gestureOriginRef.current = null;
      didDragRef.current = false;
      didHoldPauseRef.current = false;
      setIsHoldPaused(false);
      setAwaitingManualPlay(!autoplayEnabled);
      setFrameIndex(0);
      setFrameRunId(0);
      setFailedUrls({});
      elapsedMsRef.current = 0;
    }, [activeFillProgress, autoplayEnabled, clearHoldTimer, dropId, splashReplayKey]);

    useEffect(() => {
      return () => {
        clearHoldTimer();
        fillAnimRef.current?.stop();
        fillAnimRef.current = null;
      };
    }, [clearHoldTimer]);

    // Notify parent strictly on discrete active frame index changes (never ms ticks)
    useEffect(() => {
      if (isSelectedDrop && frames.length > 0) {
        onFrameChange?.(dropId, safeIndex);
      }
    }, [dropId, frames.length, isSelectedDrop, onFrameChange, safeIndex]);

    // Leaf-only autoplay timer: pauses & freezes progress whenever !isPlaying, held, or awaiting manual start
    useEffect(() => {
      if (
        !isPlaying ||
        !isSelectedDrop ||
        isHoldPaused ||
        awaitingManualPlay ||
        frames.length === 0
      ) {
        return undefined;
      }

      lastTickRef.current = Date.now();
      const timer = setInterval(() => {
        const now = Date.now();
        const delta = Math.max(0, now - lastTickRef.current);
        lastTickRef.current = now;

        const nextElapsed = elapsedMsRef.current + delta;
        if (nextElapsed >= frameDurationMs) {
          elapsedMsRef.current = 0;
          setFrameIndex((curr) => (curr + 1) % frames.length);
        } else {
          elapsedMsRef.current = nextElapsed;
        }
      }, TICK_INTERVAL_MS);

      return () => clearInterval(timer);
    }, [
      awaitingManualPlay,
      frameDurationMs,
      frames.length,
      isHoldPaused,
      isPlaying,
      isSelectedDrop,
    ]);

    // Leaf-isolated 60fps GPU segment fill for the Inside-Loom Collection Viewer
    useEffect(() => {
      if (!showStorySegmentedLine || frames.length === 0) return;

      if (!isSelectedDrop) {
        fillAnimRef.current?.stop();
        fillAnimRef.current = null;
        activeFillProgress.setValue(0);
        return;
      }

      if (!isPlaying || isHoldPaused || awaitingManualPlay) {
        fillAnimRef.current?.stop();
        fillAnimRef.current = null;
        activeFillProgress.stopAnimation((stoppedValue) => {
          if (Number.isFinite(stoppedValue) && stoppedValue >= 0 && stoppedValue <= 1) {
            elapsedMsRef.current = Math.min(
              frameDurationMs - 50,
              Math.round(stoppedValue * frameDurationMs),
            );
          }
        });
        return;
      }

      const startRatio = Math.max(
        0,
        Math.min(1, elapsedMsRef.current / frameDurationMs),
      );
      const remainingMs = Math.max(16, frameDurationMs - elapsedMsRef.current);

      fillAnimRef.current?.stop();
      activeFillProgress.setValue(startRatio);
      const anim = Animated.timing(activeFillProgress, {
        toValue: 1,
        duration: remainingMs,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      });
      fillAnimRef.current = anim;
      anim.start();

      return () => {
        anim.stop();
        if (fillAnimRef.current === anim) {
          fillAnimRef.current = null;
        }
      };
    }, [
      activeFillProgress,
      awaitingManualPlay,
      dropId,
      frameDurationMs,
      frameRunId,
      frames.length,
      isHoldPaused,
      isPlaying,
      isSelectedDrop,
      safeIndex,
      showStorySegmentedLine,
      splashReplayKey,
    ]);

    const jumpToFrame = useCallback((nextIndex: number) => {
      const len = framesLengthRef.current;
      if (len === 0) return;
      const wrapped = ((nextIndex % len) + len) % len;
      elapsedMsRef.current = 0;
      lastTickRef.current = Date.now();
      setFrameIndex(wrapped);
      setFrameRunId((n) => n + 1);
    }, []);

    const handleSegmentTrackLayout = useCallback((e: LayoutChangeEvent) => {
      const w = e.nativeEvent.layout.width;
      if (w > 0) {
        setMeasuredSegmentWidth((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
      }
    }, []);

    // Passive movement-aware gesture lifecycle (never claims responder or stops propagation)
    const beginGesture = useCallback(
      (clientX: number, clientY: number, localX: number, stageWidth: number) => {
        if (
          !isSelectedDropRef.current ||
          !isPlayingRef.current ||
          framesLengthRef.current === 0
        ) {
          return;
        }

        clearHoldTimer();
        gestureActiveRef.current = true;
        didDragRef.current = false;
        didHoldPauseRef.current = false;
        gestureOriginRef.current = {
          x: clientX,
          y: clientY,
          localX,
          stageWidth: Math.max(1, stageWidth),
          startTime: Date.now(),
        };

        if (!awaitingManualPlayRef.current) {
          holdTimerRef.current = setTimeout(() => {
            if (!gestureActiveRef.current || didDragRef.current) return;
            didHoldPauseRef.current = true;
            setIsHoldPaused(true);
          }, HOLD_THRESHOLD_MS);
        }
      },
      [clearHoldTimer],
    );

    const moveGesture = useCallback(
      (clientX: number, clientY: number) => {
        if (!gestureActiveRef.current || !gestureOriginRef.current) return;
        const dx = Math.abs(clientX - gestureOriginRef.current.x);
        const dy = Math.abs(clientY - gestureOriginRef.current.y);

        if (dx > DRAG_THRESHOLD_PX || dy > DRAG_THRESHOLD_PX) {
          didDragRef.current = true;
          clearHoldTimer();
          if (didHoldPauseRef.current) {
            didHoldPauseRef.current = false;
            setIsHoldPaused(false);
          }
        }
      },
      [clearHoldTimer],
    );

    const cancelGesture = useCallback(() => {
      clearHoldTimer();
      gestureActiveRef.current = false;
      gestureOriginRef.current = null;
      didDragRef.current = true;
      if (didHoldPauseRef.current) {
        didHoldPauseRef.current = false;
        setIsHoldPaused(false);
      }
    }, [clearHoldTimer]);

    const endGesture = useCallback(
      (clientX: number, clientY: number, localX: number) => {
        if (!gestureActiveRef.current) return;

        const origin = gestureOriginRef.current;
        const wasDrag = didDragRef.current;
        const wasHoldPause = didHoldPauseRef.current;

        clearHoldTimer();
        gestureActiveRef.current = false;
        gestureOriginRef.current = null;
        didDragRef.current = false;
        didHoldPauseRef.current = false;

        const finalDx = origin ? Math.abs(clientX - origin.x) : 0;
        const finalDy = origin ? Math.abs(clientY - origin.y) : 0;
        const moved =
          wasDrag ||
          finalDx > DRAG_THRESHOLD_PX ||
          finalDy > DRAG_THRESHOLD_PX;

        if (moved || shouldSuppressTapRef.current?.()) {
          if (wasHoldPause) {
            setIsHoldPaused(false);
          }
          return;
        }

        const elapsed = origin ? Date.now() - origin.startTime : 0;
        if (wasHoldPause || elapsed >= HOLD_THRESHOLD_MS) {
          setIsHoldPaused(false);
          return;
        }

        if (awaitingManualPlayRef.current) {
          triggerLightHaptic();
          setAwaitingManualPlay(false);
          return;
        }

        const safeW = origin?.stageWidth ?? Math.max(1, widthRef.current);
        const tapX = Number.isFinite(localX) ? localX : (origin?.localX ?? safeW * 0.7);
        triggerLightHaptic();

        if (tapX <= safeW * 0.3) {
          if (safeIndexRef.current > 0) {
            jumpToFrame(safeIndexRef.current - 1);
          } else {
            jumpToFrame(0);
          }
        } else {
          jumpToFrame(safeIndexRef.current + 1);
        }
      },
      [clearHoldTimer, jumpToFrame],
    );

    // Web passive DOM pointer observer: works identically for mouse & touch without blocking parent drags
    useEffect(() => {
      if (Platform.OS !== 'web' || !hasActiveFrame) return;
      const stageEl = stageRef.current as unknown as HTMLElement | null;
      if (!stageEl || typeof stageEl.addEventListener !== 'function') return;

      let activePointerId: number | null = null;

      const detachWindowListeners = () => {
        window.removeEventListener('pointermove', handlePointerMove, true);
        window.removeEventListener('pointerup', handlePointerUp, true);
        window.removeEventListener('pointercancel', handlePointerCancel, true);
      };

      const handlePointerMove = (e: PointerEvent) => {
        if (activePointerId === null || e.pointerId !== activePointerId) return;
        moveGesture(e.clientX, e.clientY);
      };

      const handlePointerCancel = (e: PointerEvent) => {
        if (activePointerId === null || e.pointerId !== activePointerId) return;
        activePointerId = null;
        detachWindowListeners();
        cancelGesture();
      };

      const handlePointerUp = (e: PointerEvent) => {
        if (activePointerId === null || e.pointerId !== activePointerId) return;
        activePointerId = null;
        detachWindowListeners();
        const rect = stageEl.getBoundingClientRect();
        endGesture(e.clientX, e.clientY, e.clientX - rect.left);
      };

      const handlePointerDown = (e: PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (activePointerId !== null) return;
        const rect = stageEl.getBoundingClientRect();
        activePointerId = e.pointerId;
        beginGesture(
          e.clientX,
          e.clientY,
          e.clientX - rect.left,
          rect.width || widthRef.current,
        );
        window.addEventListener('pointermove', handlePointerMove, {
          capture: true,
          passive: true,
        });
        window.addEventListener('pointerup', handlePointerUp, {
          capture: true,
          passive: true,
        });
        window.addEventListener('pointercancel', handlePointerCancel, {
          capture: true,
          passive: true,
        });
      };

      stageEl.addEventListener('pointerdown', handlePointerDown, {
        passive: true,
      });

      return () => {
        stageEl.removeEventListener('pointerdown', handlePointerDown);
        detachWindowListeners();
      };
    }, [beginGesture, cancelGesture, endGesture, hasActiveFrame, moveGesture]);

    // Native iOS/Android passive touch observers (never become responder -> parent FlatList swipes freely)
    const handleNativeTouchStart = useCallback(
      (e: GestureResponderEvent) => {
        if (e.nativeEvent.touches && e.nativeEvent.touches.length > 1) {
          cancelGesture();
          return;
        }
        const { pageX, pageY, locationX } = e.nativeEvent;
        beginGesture(pageX, pageY, locationX, widthRef.current);
      },
      [beginGesture, cancelGesture],
    );

    const handleNativeTouchMove = useCallback(
      (e: GestureResponderEvent) => {
        if (e.nativeEvent.touches && e.nativeEvent.touches.length > 1) {
          cancelGesture();
          return;
        }
        moveGesture(e.nativeEvent.pageX, e.nativeEvent.pageY);
      },
      [cancelGesture, moveGesture],
    );

    const handleNativeTouchEnd = useCallback(
      (e: GestureResponderEvent) => {
        const { pageX, pageY, locationX } = e.nativeEvent;
        endGesture(pageX, pageY, locationX);
      },
      [endGesture],
    );

    if (!activeFrame) return null;

    const isPhotoFrame = activeFrame.kind === 'photo';
    const photoUrl = activeFrame.mediaUrl;
    const isPhotoBroken = !photoUrl || Boolean(failedUrls[photoUrl]);
    const trimmedText = activeFrame.text?.trim();
    const isLongTextSlide = (trimmedText?.length ?? 0) > 110;
    const resolvedLineTop =
      segmentedLineTopOffset ?? Math.max(0, topChromeOffset - 16);
    const estimatedSegmentWidth = Math.max(
      12,
      (Math.max(120, width) -
        segmentedLineHorizontalInset * 2 -
        Math.max(0, frames.length - 1) * 4) /
        Math.max(1, frames.length),
    );
    const activeSegmentWidth =
      measuredSegmentWidth > 0 ? measuredSegmentWidth : estimatedSegmentWidth;

    return (
      <View
        style={[styles.container, { width, height }]}
        pointerEvents="box-none"
      >
        {/* Active Frame Visual Canvas */}
        {isPhotoFrame ? (
          <View style={styles.photoCanvas} pointerEvents="none">
            {photoUrl && !isPhotoBroken ? (
              <Image
                source={{ uri: photoUrl }}
                style={styles.fullBleedImg}
                resizeMode="cover"
                onError={() =>
                  setFailedUrls((prev) => ({ ...prev, [photoUrl]: true }))
                }
              />
            ) : (
              <View style={styles.photoFallback}>
                <CameraIcon size={28} color={COLORS.zincMuted} />
              </View>
            )}

            <LinearGradient
              colors={[
                'rgba(9, 9, 11, 0.42)',
                'rgba(9, 9, 11, 0)',
                'rgba(9, 9, 11, 0)',
                'rgba(9, 9, 11, 0.72)',
              ]}
              locations={[0, 0.24, 0.62, 1]}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : (
          <View style={styles.textCanvas} pointerEvents="none">
            <LinearGradient
              colors={['#13131A', '#0D0D11', '#09090B']}
              locations={[0, 0.48, 1]}
              style={StyleSheet.absoluteFill}
            />
            <View
              style={[
                styles.textCenterWrap,
                {
                  paddingTop: topChromeOffset + 34,
                  paddingBottom: bottomCaptionOffset + 24,
                },
              ]}
            >
              {trimmedText ? (
                <Text
                  style={[
                    styles.storyTextBody,
                    isLongTextSlide && styles.storyTextBodyCompact,
                  ]}
                >
                  {trimmedText}
                </Text>
              ) : null}
            </View>
          </View>
        )}

        {/* Passive Movement-Aware Tap (<=30% Prev / >30% Next) & Hold-to-Pause Observer */}
        <View
          ref={stageRef}
          testID="story-tap-stage"
          collapsable={false}
          {...(Platform.OS !== 'web'
            ? {
                onTouchStart: handleNativeTouchStart,
                onTouchMove: handleNativeTouchMove,
                onTouchEnd: handleNativeTouchEnd,
                onTouchCancel: cancelGesture,
              }
            : {})}
          style={[
            StyleSheet.absoluteFill,
            Platform.OS === 'web' &&
              ({
                outlineStyle: 'none',
                touchAction: 'pan-x pan-y',
                userSelect: 'none',
                WebkitUserSelect: 'none',
              } as unknown as ViewStyle),
          ]}
          accessibilityLabel={`Story frame ${safeIndex + 1} of ${frames.length}. Tap right for next, tap left for previous, hold to pause.`}
        />

        {/* Story-Only Smooth Segmented Line (shown only when active Drop is a Story) */}
        {showStorySegmentedLine && frames.length > 0 && (
          <View
            testID={`${segmentedLineTestIdPrefix}-segmented-line`}
            style={[
              styles.segmentedLineWrap,
              {
                top: resolvedLineTop,
                left: segmentedLineHorizontalInset,
                right: segmentedLineHorizontalInset,
              },
            ]}
            pointerEvents="none"
            accessibilityLabel={`Story frame ${safeIndex + 1} of ${frames.length}`}
          >
            {frames.map((frame, idx) => {
              const isCompleted = idx < safeIndex;
              const isCurrent = idx === safeIndex;

              return (
                <View
                  key={frame.id || `${dropId}-seg-${idx}`}
                  testID={`${segmentedLineTestIdPrefix}-segment-${idx}`}
                  onLayout={idx === 0 ? handleSegmentTrackLayout : undefined}
                  style={styles.segmentedTrack}
                >
                  {isCompleted && (
                    <View
                      testID={`${segmentedLineTestIdPrefix}-segment-done-${idx}`}
                      style={styles.segmentedFillDone}
                    />
                  )}
                  {isCurrent && (
                    <Animated.View
                      testID={`${segmentedLineTestIdPrefix}-segment-active-${idx}`}
                      style={[
                        styles.segmentedFillActive,
                        {
                          width: activeSegmentWidth,
                          transform: [
                            {
                              translateX: activeFillProgress.interpolate({
                                inputRange: [0, 1],
                                outputRange: [-activeSegmentWidth / 2, 0],
                              }),
                            },
                            { scaleX: activeFillProgress },
                          ],
                        },
                      ]}
                    />
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Upper-Right Compact STORY · X/N Status Pill */}
        <View
          style={[styles.storyPillWrap, { top: topChromeOffset }]}
          pointerEvents="none"
        >
          <GlassSurface borderRadius={999} style={styles.storyPill}>
            <StoryFramesIcon size={11} color={COLORS.coralGlow} />
            <Text style={styles.storyPillText}>
              {awaitingManualPlay
                ? `STORY · ${safeIndex + 1}/${frames.length} · PAUSED`
                : `STORY · ${safeIndex + 1}/${frames.length}`}
            </Text>
            {isHoldPaused && <PauseIcon size={9} color={COLORS.white} />}
            {!isHoldPaused && awaitingManualPlay && (
              <PlayBadgeIcon size={9} color={COLORS.white} />
            )}
          </GlassSurface>
        </View>

        {/* Subtle centered play prompt when Autoplay is Off until user taps */}
        {awaitingManualPlay && isPlaying && (
          <View
            testID="story-paused-overlay"
            style={styles.manualPlayOverlay}
            pointerEvents="none"
          >
            <View style={styles.manualPlayCircle}>
              <PlayBadgeIcon size={28} color={COLORS.white} />
            </View>
          </View>
        )}

        {/* Sleek Translucent Bottom-Left Caption on Photo Slides */}
        {isPhotoFrame && Boolean(trimmedText) && (
          <View
            style={[styles.captionWrap, { bottom: bottomCaptionOffset }]}
            pointerEvents="none"
          >
            <View style={styles.captionScrimPill}>
              <Text style={styles.captionText} numberOfLines={3}>
                {trimmedText}
              </Text>
            </View>
          </View>
        )}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: COLORS.obsidian,
  },
  photoCanvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#111114',
  },
  fullBleedImg: {
    width: '100%',
    height: '100%',
  },
  photoFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111114',
  },
  textCanvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.obsidian,
  },
  textCenterWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingLeft: 24,
    paddingRight: 78,
  },
  storyTextBody: {
    fontFamily: FONTS.semiBold,
    fontSize: 22,
    lineHeight: 32,
    color: COLORS.white,
    letterSpacing: -0.2,
  },
  storyTextBodyCompact: {
    fontFamily: FONTS.medium,
    fontSize: 18,
    lineHeight: 27,
  },
  segmentedLineWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    zIndex: 14,
  },
  segmentedTrack: {
    flex: 1,
    height: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  segmentedFillDone: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.white,
  },
  segmentedFillActive: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.coral,
  },
  storyPillWrap: {
    position: 'absolute',
    right: 16,
    zIndex: 13,
  },
  storyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(18, 18, 22, 0.82)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  storyPillText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  captionWrap: {
    position: 'absolute',
    left: 16,
    right: 82,
    zIndex: 12,
  },
  captionScrimPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(9, 9, 11, 0.58)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  captionText: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.white,
  },
  manualPlayOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 11,
  },
  manualPlayCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: 'rgba(9, 9, 11, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
});
