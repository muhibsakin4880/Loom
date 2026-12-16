import { Platform, ScaledSize, useWindowDimensions } from 'react-native';

/**
 * Maximum width of the centered mobile viewport shell rendered on web.
 * Native Android / iOS builds are completely unaffected by this constant.
 */
export const MOBILE_SHELL_MAX_WIDTH = 430;

/**
 * Drop-in replacement for `useWindowDimensions()` that clamps the reported
 * width to the mobile shell on web.
 *
 * On native, this is a transparent passthrough — device dimensions are returned
 * untouched, so every existing native layout behaves exactly as before.
 *
 * On web, the app is rendered inside a centered `maxWidth: 430` frame. Any
 * width-derived layout (cards, grids, rails, overlays, gesture math) must use
 * the shell width rather than the full browser width, otherwise it stretches
 * across a wide desktop monitor.
 */
export function useViewportDimensions(): ScaledSize {
  const dimensions = useWindowDimensions();
  if (Platform.OS !== 'web') {
    return dimensions;
  }
  return {
    ...dimensions,
    width: Math.min(dimensions.width, MOBILE_SHELL_MAX_WIDTH),
  };
}
