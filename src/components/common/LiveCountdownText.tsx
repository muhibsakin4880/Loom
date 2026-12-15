import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { formatHm, formatHms } from '../../utils/urgency';
import { FONTS } from '../../theme/tokens';

export type CountdownFormat = 'hms' | 'hm';

interface LiveCountdownTextProps {
  /** Unix timestamp (ms) when the window closes. */
  expiresAt: number;
  format?: CountdownFormat;
  /** Fired exactly once the instant the remaining time reaches zero. */
  onExpire?: () => void;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

/**
 * Zero-jank leaf timer.
 *
 * The ONLY component in Loom allowed to run a 1-second ticking interval. It is
 * React.memo'd and keeps its ticking state completely local, so no root / screen
 * component ever re-renders per second. Digits use `fontVariant: ['tabular-nums']`
 * so they never jitter horizontally at 60fps on web or native.
 */
export const LiveCountdownText: React.FC<LiveCountdownTextProps> = React.memo(
  ({ expiresAt, format = 'hms', onExpire, style, accessibilityLabel }) => {
    const computeRemaining = React.useCallback(
      () => Math.max(0, expiresAt - Date.now()),
      [expiresAt],
    );

    const [remaining, setRemaining] = useState<number>(computeRemaining);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const hasFiredRef = useRef(false);
    // Keep the latest callback without re-subscribing the interval on every render.
    const onExpireRef = useRef(onExpire);
    onExpireRef.current = onExpire;

    useEffect(() => {
      hasFiredRef.current = false;

      const tick = () => {
        const next = computeRemaining();
        setRemaining(next);
        if (next <= 0) {
          if (intervalRef.current !== null) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
          if (!hasFiredRef.current) {
            hasFiredRef.current = true;
            onExpireRef.current?.();
          }
        }
      };

      const initial = computeRemaining();
      setRemaining(initial);
      if (initial <= 0) {
        if (!hasFiredRef.current) {
          hasFiredRef.current = true;
          onExpireRef.current?.();
        }
      } else {
        intervalRef.current = setInterval(tick, 1000);
      }

      return () => {
        if (intervalRef.current !== null) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      };
    }, [computeRemaining, expiresAt]);

    const label =
      format === 'hms' ? formatHms(remaining) : formatHm(remaining);

    return (
      <Text
        style={[styles.digits, style]}
        accessibilityLabel={accessibilityLabel ?? label}
      >
        {label}
      </Text>
    );
  },
);

const styles = StyleSheet.create({
  digits: {
    fontFamily: FONTS.semiBold,
    fontVariant: ['tabular-nums'],
  },
});
