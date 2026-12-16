import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { DropItem } from '../../types/loom';
import { COLORS } from '../../theme/tokens';
import { resolveDropContent } from '../../utils/dropContent';

export interface LoomSegmentedRailProps {
  drops: DropItem[];
  activeDropIndex: number;
  activeStoryFrameIndex?: number;
  onSelectDropIndex?: (index: number) => void;
  style?: StyleProp<ViewStyle>;
  railTestID?: string;
  testIDPrefix?: string;
}

/**
 * Shared segmented Loom progress rail used by both the Main Home Feed and the
 * Inside-Loom Collection Viewer.
 * - Regular Drops render a 3px solid rounded bar.
 * - Story Drops render a horizontally centered dotted segment (2–6 dots)
 *   vertically aligned on the exact same axis, with live discrete active-frame
 *   progression (never fed millisecond ticks).
 */
export const LoomSegmentedRail: React.FC<LoomSegmentedRailProps> = React.memo(
  ({
    drops,
    activeDropIndex,
    activeStoryFrameIndex = 0,
    onSelectDropIndex,
    style,
    railTestID = 'loom-segmented-rail',
    testIDPrefix = 'loom-rail',
  }) => {
    if (drops.length === 0) return null;

    return (
      <View
        style={[styles.progressRow, style]}
        pointerEvents="box-none"
        testID={railTestID}
      >
        {drops.map((dropItem, idx) => {
          const resolved = resolveDropContent(dropItem);
          const isStory =
            resolved.mediaType === 'story' && resolved.storyFrames.length > 0;
          const isCurrent = idx === activeDropIndex;
          const isViewed = idx < activeDropIndex;
          const dotCount = isStory
            ? Math.max(2, Math.min(6, resolved.storyFrames.length))
            : 0;
          const activeDotIdx = isStory
            ? Math.max(0, Math.min(dotCount - 1, activeStoryFrameIndex))
            : 0;

          return (
            <Pressable
              key={dropItem.id}
              testID={`${testIDPrefix}-segment-${idx}`}
              onPress={() => onSelectDropIndex?.(idx)}
              hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }}
              style={styles.segmentHitArea}
              accessibilityRole="button"
              accessibilityLabel={
                isStory
                  ? `Jump to story drop ${idx + 1} of ${drops.length} (${resolved.storyFrames.length} frames)`
                  : `Jump to drop ${idx + 1} of ${drops.length}`
              }
            >
              {isStory ? (
                <View
                  style={styles.dottedSegmentRow}
                  testID={`${testIDPrefix}-story-dots-${idx}`}
                >
                  {Array.from({ length: dotCount }).map((_, dIdx) => {
                    const isDotCompleted = isCurrent && dIdx < activeDotIdx;
                    const isDotCurrent = isCurrent && dIdx === activeDotIdx;

                    return (
                      <View
                        key={`${dropItem.id}-dot-${dIdx}`}
                        testID={`${testIDPrefix}-story-dot-${idx}-${dIdx}`}
                        style={[
                          styles.storyDotBase,
                          !isCurrent &&
                            (isViewed
                              ? styles.storyDotInactiveViewed
                              : styles.storyDotInactiveUpcoming),
                          isCurrent && styles.storyDotActiveBase,
                          isDotCompleted && styles.storyDotActiveCompleted,
                          isDotCurrent && styles.storyDotActiveCurrent,
                        ]}
                      />
                    );
                  })}
                </View>
              ) : (
                <View
                  style={[
                    styles.segmentBar,
                    isViewed && styles.segmentBarViewed,
                    isCurrent && styles.segmentBarActive,
                  ]}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
  },
  segmentHitArea: {
    flex: 1,
    minHeight: 12,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  segmentBar: {
    height: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  segmentBarViewed: {
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
  },
  segmentBarActive: {
    backgroundColor: COLORS.white,
    shadowColor: COLORS.coralGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 4,
  },
  dottedSegmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 4,
  },
  storyDotBase: {
    width: 3.5,
    height: 3.5,
    borderRadius: 999,
  },
  storyDotInactiveUpcoming: {
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
  },
  storyDotInactiveViewed: {
    backgroundColor: 'rgba(255, 255, 255, 0.50)',
  },
  storyDotActiveBase: {
    width: 4,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  storyDotActiveCompleted: {
    backgroundColor: COLORS.white,
  },
  storyDotActiveCurrent: {
    width: 7,
    height: 4,
    backgroundColor: COLORS.coral,
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 4,
  },
});
