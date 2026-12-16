import React, { useEffect, useRef } from 'react';
import {
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

interface HorizontalCatalogueRailProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
  /** When true on Web, plain vertical mouse-wheel scrolling over the rail scrolls it horizontally. */
  wheelScrollHorizontal?: boolean;
}

const WEB_SCROLLBAR_STYLE_ID = 'loom-discover-horizontal-rail-style';

function ensureWebRailCssInjected(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.getElementById(WEB_SCROLLBAR_STYLE_ID)) return;

  const styleEl = document.createElement('style');
  styleEl.id = WEB_SCROLLBAR_STYLE_ID;
  styleEl.textContent = `
    [data-loom-h-rail="true"] {
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
      overflow-x: auto !important;
      overflow-y: hidden !important;
      touch-action: pan-x pan-y !important;
      -webkit-overflow-scrolling: touch !important;
      user-select: none !important;
      -webkit-user-select: none !important;
      cursor: grab;
    }
    [data-loom-h-rail="true"]::-webkit-scrollbar {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
    }
    [data-loom-h-rail="true"] img {
      -webkit-user-drag: none !important;
      user-drag: none !important;
      user-select: none !important;
      -webkit-user-select: none !important;
    }
  `;
  document.head.appendChild(styleEl);
}

function resolveWebScrollElement(refNode: unknown): HTMLElement | null {
  if (!refNode || typeof refNode !== 'object') return null;
  const candidate = refNode as {
    getScrollableNode?: () => unknown;
    scrollLeft?: number;
  };
  if (typeof candidate.getScrollableNode === 'function') {
    const inner = candidate.getScrollableNode();
    if (inner && typeof (inner as HTMLElement).scrollLeft === 'number') {
      return inner as HTMLElement;
    }
  }
  if (typeof candidate.scrollLeft === 'number') {
    return refNode as HTMLElement;
  }
  return null;
}

/**
 * Scroll-safe horizontal rail wrapper engineered for nested vertical ScrollViews
 * across iOS, Android, Mobile Web, and Desktop Web (including mouse click-and-drag
 * scrolling with click-suppression after drags > 6px and hidden native scrollbars).
 */
export const HorizontalCatalogueRail: React.FC<
  HorizontalCatalogueRailProps
> = ({
  children,
  style,
  contentContainerStyle,
  accessibilityLabel,
  testID,
  wheelScrollHorizontal = false,
}) => {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    ensureWebRailCssInjected();

    const scrollEl = resolveWebScrollElement(scrollRef.current);
    if (!scrollEl) return;

    scrollEl.setAttribute('data-loom-h-rail', 'true');
    scrollEl.style.overflowX = 'auto';
    scrollEl.style.overflowY = 'hidden';
    scrollEl.style.touchAction = 'pan-x pan-y';
    scrollEl.style.userSelect = 'none';

    let isDragging = false;
    let startClientX = 0;
    let startScrollLeft = 0;
    let didDragBeyondThreshold = false;
    let clearSuppressTimer: ReturnType<typeof setTimeout> | null = null;

    const resetCursorAndDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      scrollEl.style.cursor = 'grab';
      if (didDragBeyondThreshold) {
        suppressClickRef.current = true;
        if (clearSuppressTimer) clearTimeout(clearSuppressTimer);
        clearSuppressTimer = setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
      }
      didDragBeyondThreshold = false;
    };

    const handleMouseDown = (e: MouseEvent) => {
      // Only activate mouse drag for primary left button
      if (e.button !== 0) return;
      isDragging = true;
      startClientX = e.clientX;
      startScrollLeft = scrollEl.scrollLeft;
      didDragBeyondThreshold = false;
      suppressClickRef.current = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - startClientX;
      if (!didDragBeyondThreshold && Math.abs(deltaX) > 6) {
        didDragBeyondThreshold = true;
        suppressClickRef.current = true;
        scrollEl.style.cursor = 'grabbing';
      }
      if (didDragBeyondThreshold) {
        scrollEl.scrollLeft = startScrollLeft - deltaX;
      }
    };

    const handleMouseUp = () => {
      resetCursorAndDrag();
    };

    const handleClickCapture = (e: MouseEvent) => {
      if (!suppressClickRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      suppressClickRef.current = false;
    };

    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    const handleWheel = (e: WheelEvent) => {
      if (scrollEl.scrollWidth <= scrollEl.clientWidth) return;
      if (
        (e.shiftKey || wheelScrollHorizontal) &&
        Math.abs(e.deltaY) >= Math.abs(e.deltaX) &&
        Math.abs(e.deltaY) > 0
      ) {
        scrollEl.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    };

    scrollEl.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('blur', handleMouseUp);
    scrollEl.addEventListener('click', handleClickCapture, { capture: true });
    scrollEl.addEventListener('dragstart', handleDragStart, { capture: true });
    scrollEl.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      if (clearSuppressTimer) clearTimeout(clearSuppressTimer);
      scrollEl.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('blur', handleMouseUp);
      scrollEl.removeEventListener('click', handleClickCapture, {
        capture: true,
      });
      scrollEl.removeEventListener('dragstart', handleDragStart, {
        capture: true,
      });
      scrollEl.removeEventListener('wheel', handleWheel);
    };
  }, [wheelScrollHorizontal]);

  return (
    <View style={[styles.outerWrap, style]} testID={testID}>
      <ScrollView
        ref={scrollRef}
        horizontal={true}
        scrollEnabled={true}
        nestedScrollEnabled={true}
        directionalLockEnabled={true}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        decelerationRate="normal"
        style={styles.scrollView}
        contentContainerStyle={[
          styles.baseContentContainer,
          contentContainerStyle,
        ]}
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    width: '100%',
    flexGrow: 0,
    flexShrink: 0,
  },
  scrollView: {
    width: '100%',
    flexGrow: 0,
  },
  baseContentContainer: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 16,
    flexShrink: 0,
  },
});
