import { Platform, ScaledSize, useWindowDimensions } from 'react-native';

/**
 * Maximum width of the centered mobile viewport shell rendered on web.
 * Native Android / iOS builds are completely unaffected by this constant.
 */
export const MOBILE_SHELL_MAX_WIDTH = 430;

/** Horizontal border width (`borderWidth: 1` per side) on the framed desktop shell. */
export const MOBILE_SHELL_FRAME_BORDER = 1;

/**
 * Drop-in replacement for `useWindowDimensions()` that clamps the reported
 * width to the inner mobile shell width on web (excluding the 1px left/right
 * desktop frame borders so 2-column grids never overflow by 2px and wrap).
 *
 * On native, this is a transparent passthrough — device dimensions are returned
 * untouched, so every existing native layout behaves exactly as before.
 */
export function useViewportDimensions(): ScaledSize {
  const dimensions = useWindowDimensions();
  if (Platform.OS !== 'web') {
    return dimensions;
  }
  const isFramed = dimensions.width > MOBILE_SHELL_MAX_WIDTH;
  const innerWidth = isFramed
    ? MOBILE_SHELL_MAX_WIDTH - MOBILE_SHELL_FRAME_BORDER * 2
    : dimensions.width;
  return {
    ...dimensions,
    width: Math.floor(innerWidth),
  };
}
