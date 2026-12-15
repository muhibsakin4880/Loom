import React, { useCallback, useRef } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';

interface SmoothPressableProps extends Omit<PressableProps, 'style'> {
  scaleTo?: number;
  containerStyle?: StyleProp<ViewStyle>;
  style?: PressableProps['style'];
  children: PressableProps['children'];
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const WEB_GPU_HINT: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({ willChange: 'transform', backfaceVisibility: 'hidden' } as unknown as ViewStyle)
    : undefined;

/**
 * Tactile GPU-composited press feedback (`90ms` scale-down to `0.975`)
 * that never blocks parent horizontal/vertical ScrollView or swipe gestures.
 */
export const SmoothPressable: React.FC<SmoothPressableProps> = React.memo(
  ({
    scaleTo = 0.975,
    containerStyle,
    style,
    disabled,
    onPressIn,
    onPressOut,
    children,
    ...rest
  }) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = useCallback(
      (e: GestureResponderEvent) => {
        if (!disabled) {
          Animated.timing(scaleAnim, {
            toValue: scaleTo,
            duration: 90,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start();
        }
        onPressIn?.(e);
      },
      [disabled, onPressIn, scaleAnim, scaleTo],
    );

    const handlePressOut = useCallback(
      (e: GestureResponderEvent) => {
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 110,
          useNativeDriver: USE_NATIVE_DRIVER,
        }).start();
        onPressOut?.(e);
      },
      [onPressOut, scaleAnim],
    );

    return (
      <Animated.View
        style={[
          containerStyle,
          { transform: [{ scale: scaleAnim }] },
          WEB_GPU_HINT,
        ]}
      >
        <Pressable
          {...rest}
          disabled={disabled}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={style}
        >
          {children}
        </Pressable>
      </Animated.View>
    );
  },
);
