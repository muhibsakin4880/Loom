import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../../theme/tokens';
import { copyTextToClipboard } from '../../utils/clipboard';
import { triggerLightHaptic } from '../../utils/haptics';
import { CheckIcon, CopyIcon } from '../icons/LoomIcons';

interface LoomIdPillProps {
  numericId: string;
  size?: 'sm' | 'md';
  /** Enables standalone 1-tap copy with built-in "Copied" feedback (~1.5s) and copy icon. */
  copyable?: boolean;
  /** Optional external tap handler (e.g. Share Sheet copies alongside external Copy button). */
  onPress?: () => void;
  /** Optional numeric substring to highlight in Discover Search results. */
  highlightDigits?: string | null;
  testID?: string;
  valueTestID?: string;
}

export const LoomIdPill: React.FC<LoomIdPillProps> = React.memo(
  ({
    numericId,
    size = 'sm',
    copyable = false,
    onPress,
    highlightDigits,
    testID,
    valueTestID,
  }) => {
    const [copied, setCopied] = useState(false);
    const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearTimer = useCallback(() => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
    }, []);

    useEffect(() => {
      clearTimer();
      setCopied(false);
    }, [clearTimer, numericId]);

    useEffect(() => clearTimer, [clearTimer]);

    const handleCopyPress = useCallback(async () => {
      triggerLightHaptic();
      if (onPress) {
        onPress();
        return;
      }
      await copyTextToClipboard(numericId);
      clearTimer();
      setCopied(true);
      resetTimerRef.current = setTimeout(() => {
        setCopied(false);
        resetTimerRef.current = null;
      }, 1500);
    }, [clearTimer, numericId, onPress]);

    const isMd = size === 'md';
    const isInteractive = copyable || Boolean(onPress);
    const cleanHighlight = highlightDigits?.trim() ?? '';
    const matchIndex =
      cleanHighlight.length > 0 ? numericId.indexOf(cleanHighlight) : -1;

    const renderDigits = () => {
      if (copied && copyable) {
        return (
          <Text
            testID={valueTestID}
            style={[
              styles.digitsText,
              isMd && styles.digitsTextMd,
              styles.copiedText,
            ]}
            numberOfLines={1}
          >
            Copied
          </Text>
        );
      }

      if (matchIndex >= 0 && cleanHighlight.length > 0) {
        const before = numericId.slice(0, matchIndex);
        const matched = numericId.slice(
          matchIndex,
          matchIndex + cleanHighlight.length,
        );
        const after = numericId.slice(matchIndex + cleanHighlight.length);
        return (
          <Text
            testID={valueTestID}
            style={[styles.digitsText, isMd && styles.digitsTextMd]}
            numberOfLines={1}
          >
            {before}
            <Text style={styles.digitsHighlight}>{matched}</Text>
            {after}
          </Text>
        );
      }

      return (
        <Text
          testID={valueTestID}
          style={[styles.digitsText, isMd && styles.digitsTextMd]}
          numberOfLines={1}
        >
          {numericId}
        </Text>
      );
    };

    const content = (
      <View
        style={[
          styles.pill,
          isMd && styles.pillMd,
          copied && copyable && styles.pillCopied,
        ]}
      >
        <View style={[styles.lidCap, isMd && styles.lidCapMd]}>
          <Text style={[styles.lidLabel, isMd && styles.lidLabelMd]}>LID</Text>
        </View>

        <View style={[styles.digitsGroup, isMd && styles.digitsGroupMd]}>
          {renderDigits()}
          {copyable &&
            (copied ? (
              <CheckIcon size={11} color={COLORS.coralGlow} />
            ) : (
              <CopyIcon size={11} color={COLORS.zincMuted} />
            ))}
        </View>
      </View>
    );

    if (!isInteractive) {
      return (
        <View testID={testID} style={styles.rootWrap}>
          {content}
        </View>
      );
    }

    return (
      <Pressable
        testID={testID}
        onPress={handleCopyPress}
        hitSlop={6}
        style={({ pressed }) => [styles.rootWrap, pressed && styles.pressedSoft]}
        accessibilityRole="button"
        accessibilityLabel={
          copied && copyable
            ? 'Copied Loom ID'
            : `Copy 8-digit Loom ID ${numericId}`
        }
      >
        {content}
      </Pressable>
    );
  },
);

const styles = StyleSheet.create({
  rootWrap: {
    alignSelf: 'flex-start',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
  },
  pillMd: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  pillCopied: {
    backgroundColor: 'rgba(255, 79, 43, 0.12)',
    borderColor: 'rgba(255, 79, 43, 0.35)',
  },
  lidCap: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.10)',
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 4,
    justifyContent: 'center',
  },
  lidCapMd: {
    paddingLeft: 10,
    paddingRight: 8,
    paddingVertical: 7,
  },
  lidLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.8,
    color: COLORS.zincDim,
  },
  lidLabelMd: {
    fontSize: 10.5,
    lineHeight: 15,
    letterSpacing: 0.9,
  },
  digitsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 7,
    paddingRight: 8,
    paddingVertical: 4,
  },
  digitsGroupMd: {
    gap: 6,
    paddingLeft: 10,
    paddingRight: 11,
    paddingVertical: 7,
  },
  digitsText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    lineHeight: 13,
    color: COLORS.zincLight,
    fontVariant: ['tabular-nums'],
  },
  digitsTextMd: {
    fontSize: 14.5,
    lineHeight: 17,
    letterSpacing: 0.7,
    color: COLORS.white,
  },
  digitsHighlight: {
    fontFamily: FONTS.bold,
    color: COLORS.coralGlow,
  },
  copiedText: {
    color: COLORS.coralGlow,
  },
  pressedSoft: {
    opacity: 0.75,
  },
});
