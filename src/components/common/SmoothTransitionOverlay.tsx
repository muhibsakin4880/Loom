import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

export type OverlayTransitionVariant = 'push' | 'sheet';

export interface SmoothTransitionControls {
  requestClose: () => void;
  isClosing: boolean;
}

interface SmoothTransitionOverlayProps {
  visible: boolean;
  variant: OverlayTransitionVariant;
  zIndex: number;
  /** True when another higher-priority modal sits above this one; pauses BackHandler/Escape. */
  isHigherModalOpen?: boolean;
  /** Optional dark backdrop scrim behind the surface (defaults true for 'sheet', false for 'push'). */
  showBackdrop?: boolean;
  backdropColor?: string;
  /** Tapping backdrop triggers smooth animated exit (defaults true for 'sheet'). */
  dismissOnBackdropPress?: boolean;
  /** Alignment of animated surface inside viewport ('stretch' for full screens, 'bottom' for sheets). */
  alignContent?: 'stretch' | 'bottom' | 'center';
  /** Optional hook to intercept Android Back / Web Escape before closing (return true if handled). */
  onBackIntercept?: () => boolean;
  /** Called immediately on frame 0 when close starts (ideal for freezing timers immediately). */
  onBeginClose?: () => void;
  /** Called after reverse exit animation completes to clear parent state cleanly. */
  onClose: () => void;
  containerStyle?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children: (controls: SmoothTransitionControls) => React.ReactNode;
}

const SmoothOverlayContext = createContext(false);

export function useIsInsideSmoothOverlay(): boolean {
  return useContext(SmoothOverlayContext);
}

interface OverlayBackEntry {
  id: number;
  zIndex: number;
  order: number;
  onBack: () => boolean;
}

const activeOverlayStack: OverlayBackEntry[] = [];
let nextOverlayEntryId = 1;
let nextOverlayOrder = 1;
let globalBackCleanup: (() => void) | null = null;

function dispatchTopOverlayBack(): boolean {
  if (activeOverlayStack.length === 0) return false;
  let top = activeOverlayStack[0];
  for (let i = 1; i < activeOverlayStack.length; i += 1) {
    const candidate = activeOverlayStack[i];
    if (
      candidate.zIndex > top.zIndex ||
      (candidate.zIndex === top.zIndex && candidate.order > top.order)
    ) {
      top = candidate;
    }
  }
  return top.onBack();
}

function ensureGlobalBackListeners() {
  if (globalBackCleanup || activeOverlayStack.length === 0) return;

  const backSub = BackHandler.addEventListener('hardwareBackPress', () =>
    dispatchTopOverlayBack(),
  );

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeOverlayStack.length > 0) {
        const handled = dispatchTopOverlayBack();
        if (handled) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    globalBackCleanup = () => {
      backSub.remove();
      window.removeEventListener('keydown', handleKeyDown, true);
    };
    return;
  }

  globalBackCleanup = () => {
    backSub.remove();
  };
}

function teardownGlobalBackListenersIfEmpty() {
  if (activeOverlayStack.length === 0 && globalBackCleanup) {
    globalBackCleanup();
    globalBackCleanup = null;
  }
}

/**
 * Registers an active overlay or nested composer into the global LIFO zIndex stack
 * so Android hardware back and Web Escape always target strictly the topmost layer.
 */
export function useOverlayBackStack(
  active: boolean,
  zIndex: number,
  onBack: () => boolean,
) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;

    const entry: OverlayBackEntry = {
      id: nextOverlayEntryId++,
      zIndex,
      order: nextOverlayOrder++,
      onBack: () => onBackRef.current(),
    };
    activeOverlayStack.push(entry);
    ensureGlobalBackListeners();

    return () => {
      const idx = activeOverlayStack.findIndex((item) => item.id === entry.id);
      if (idx !== -1) {
        activeOverlayStack.splice(idx, 1);
      }
      teardownGlobalBackListenersIfEmpty();
    };
  }, [active, zIndex]);
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const WEB_GPU_LAYER: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({
        willChange: 'transform, opacity',
        backfaceVisibility: 'hidden',
      } as unknown as ViewStyle)
    : undefined;

const PUSH_ENTER_X = 36;
const PUSH_EXIT_X = 28;
const PUSH_ENTER_MS = 230;
const PUSH_EXIT_MS = 180;

const SHEET_ENTER_Y = 44;
const SHEET_EXIT_Y = 36;
const SHEET_ENTER_MS = 240;
const SHEET_EXIT_MS = 180;

/**
 * Unified GPU-composited screen & sheet transition wrapper.
 * - Eliminates native RN <Modal> portal scrollbar jitter on Expo Web.
 * - Animates strictly `transform` (`translateX` / `translateY`) and `opacity`.
 * - Never unmounts on tap tick; runs full reverse exit animation with `isClosingRef` double-tap guard.
 * - Wires Android BackHandler & Web Escape key cleanly to trigger the same animated exit.
 */
export const SmoothTransitionOverlay: React.FC<
  SmoothTransitionOverlayProps
> = ({
  visible,
  variant,
  zIndex,
  isHigherModalOpen = false,
  showBackdrop,
  backdropColor = 'rgba(0, 0, 0, 0.62)',
  dismissOnBackdropPress,
  alignContent = variant === 'push' ? 'stretch' : 'bottom',
  onBackIntercept,
  onBeginClose,
  onClose,
  containerStyle,
  contentStyle,
  children,
}) => {
  const effectiveShowBackdrop = showBackdrop ?? variant === 'sheet';
  const effectiveDismissBackdrop =
    dismissOnBackdropPress ?? variant === 'sheet';

  const [isMounted, setIsMounted] = useState(visible);
  const [isClosing, setIsClosing] = useState(false);

  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const isMountedRef = useRef(visible);

  const isClosingRef = useRef(false);
  const closedViaRequestRef = useRef(false);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const exitSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onBeginCloseRef = useRef(onBeginClose);
  onBeginCloseRef.current = onBeginClose;
  const onBackInterceptRef = useRef(onBackIntercept);
  onBackInterceptRef.current = onBackIntercept;

  const initialOffset = variant === 'push' ? PUSH_ENTER_X : SHEET_ENTER_Y;
  const offsetAnim = useRef(new Animated.Value(visible ? 0 : initialOffset)).current;
  const opacityAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const backdropAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;

  const clearExitSafetyTimer = useCallback(() => {
    if (exitSafetyTimerRef.current) {
      clearTimeout(exitSafetyTimerRef.current);
      exitSafetyTimerRef.current = null;
    }
  }, []);

  const stopActiveAnim = useCallback(() => {
    clearExitSafetyTimer();
    if (activeAnimRef.current) {
      activeAnimRef.current.stop();
      activeAnimRef.current = null;
    }
  }, [clearExitSafetyTimer]);

  const runExitAnimation = useCallback(
    (notifyParentOnComplete: boolean) => {
      stopActiveAnim();
      isClosingRef.current = true;
      setIsClosing(true);
      onBeginCloseRef.current?.();

      const exitOffset = variant === 'push' ? PUSH_EXIT_X : SHEET_EXIT_Y;
      const exitDuration = variant === 'push' ? PUSH_EXIT_MS : SHEET_EXIT_MS;

      const animations: Animated.CompositeAnimation[] = [
        Animated.timing(offsetAnim, {
          toValue: exitOffset,
          duration: exitDuration,
          easing: Easing.in(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: exitDuration,
          easing: Easing.in(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ];

      if (effectiveShowBackdrop) {
        animations.push(
          Animated.timing(backdropAnim, {
            toValue: 0,
            duration: exitDuration,
            easing: Easing.in(Easing.quad),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        );
      }

      const anim = Animated.parallel(animations);
      activeAnimRef.current = anim;

      let completed = false;
      const finishExit = () => {
        if (completed) return;
        completed = true;
        clearExitSafetyTimer();
        if (activeAnimRef.current === anim) {
          activeAnimRef.current = null;
        }
        // If re-opened before exit finished, abort unmount cleanly
        if (!isClosingRef.current) {
          return;
        }
        if (notifyParentOnComplete) {
          closedViaRequestRef.current = true;
          onCloseRef.current();
          if (!visibleRef.current) {
            isClosingRef.current = false;
            setIsClosing(false);
            isMountedRef.current = false;
            setIsMounted(false);
          }
        } else if (!visibleRef.current) {
          isClosingRef.current = false;
          setIsClosing(false);
          isMountedRef.current = false;
          setIsMounted(false);
        }
      };

      exitSafetyTimerRef.current = setTimeout(finishExit, exitDuration + 160);
      anim.start(() => {
        finishExit();
      });
    },
    [
      backdropAnim,
      clearExitSafetyTimer,
      effectiveShowBackdrop,
      offsetAnim,
      opacityAnim,
      stopActiveAnim,
      variant,
    ],
  );

  const requestClose = useCallback(() => {
    if (isClosingRef.current || !visibleRef.current) return;
    runExitAnimation(true);
  }, [runExitAnimation]);

  // Synchronize enter / programmatic exit animations strictly with `visible` changes
  useEffect(() => {
    if (visible) {
      closedViaRequestRef.current = false;
      isClosingRef.current = false;
      setIsClosing(false);
      isMountedRef.current = true;
      setIsMounted(true);

      stopActiveAnim();
      const enterOffset = variant === 'push' ? PUSH_ENTER_X : SHEET_ENTER_Y;
      const enterDuration = variant === 'push' ? PUSH_ENTER_MS : SHEET_ENTER_MS;

      offsetAnim.setValue(enterOffset);
      opacityAnim.setValue(0);
      backdropAnim.setValue(0);

      const animations: Animated.CompositeAnimation[] = [
        Animated.timing(offsetAnim, {
          toValue: 0,
          duration: enterDuration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: enterDuration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ];

      if (effectiveShowBackdrop) {
        animations.push(
          Animated.timing(backdropAnim, {
            toValue: 1,
            duration: enterDuration,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        );
      }

      const anim = Animated.parallel(animations);
      activeAnimRef.current = anim;
      anim.start(() => {
        if (activeAnimRef.current === anim) {
          activeAnimRef.current = null;
        }
      });
      return;
    }

    // visible became false
    if (!isMountedRef.current) return;
    if (closedViaRequestRef.current) {
      closedViaRequestRef.current = false;
      isClosingRef.current = false;
      setIsClosing(false);
      isMountedRef.current = false;
      setIsMounted(false);
      return;
    }

    // Programmatic close (e.g. submit completed, sign-in completed, deleted item)
    runExitAnimation(false);
  }, [
    backdropAnim,
    effectiveShowBackdrop,
    offsetAnim,
    opacityAnim,
    runExitAnimation,
    stopActiveAnim,
    variant,
    visible,
  ]);

  useEffect(() => {
    return () => {
      stopActiveAnim();
    };
  }, [stopActiveAnim]);

  // Unified LIFO Android hardware BackHandler + Web capture-phase Escape dismissal
  const handleBackFromStack = useCallback(() => {
    if (onBackInterceptRef.current && onBackInterceptRef.current()) {
      return true;
    }
    requestClose();
    return true;
  }, [requestClose]);

  useOverlayBackStack(visible && !isHigherModalOpen, zIndex, handleBackFromStack);

  if (!isMounted) return null;

  const transformStyle =
    variant === 'push'
      ? { transform: [{ translateX: offsetAnim }] }
      : { transform: [{ translateY: offsetAnim }] };

  return (
    <View
      style={[
        styles.root,
        { zIndex },
        alignContent === 'bottom' && styles.alignBottom,
        alignContent === 'center' && styles.alignCenter,
        containerStyle,
      ]}
      pointerEvents={isClosing ? 'none' : 'auto'}
    >
      {effectiveShowBackdrop && (
        <Animated.View
          style={[
            styles.backdrop,
            { backgroundColor: backdropColor, opacity: backdropAnim },
            WEB_GPU_LAYER,
          ]}
          pointerEvents={effectiveDismissBackdrop && !isClosing ? 'auto' : 'none'}
        >
          {effectiveDismissBackdrop && (
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={requestClose}
              accessibilityRole="button"
              accessibilityLabel="Close overlay"
            />
          )}
        </Animated.View>
      )}

      <Animated.View
        style={[
          alignContent === 'stretch' ? styles.stretchContent : styles.sheetContent,
          transformStyle,
          { opacity: opacityAnim },
          WEB_GPU_LAYER,
          contentStyle,
        ]}
        pointerEvents="box-none"
      >
        <SmoothOverlayContext.Provider value={true}>
          {children({ requestClose, isClosing })}
        </SmoothOverlayContext.Provider>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  alignBottom: {
    justifyContent: 'flex-end',
  },
  alignCenter: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  stretchContent: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  sheetContent: {
    width: '100%',
  },
});
