import React from 'react';
import {
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { COLORS } from '../../theme/tokens';

interface GlassSurfaceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  borderRadius?: number;
  pointerEvents?: ViewProps['pointerEvents'];
}

/**
 * Cross-platform dark glassmorphic surface:
 * Uses native BlurView on iOS, CSS backdrop-filter on Web, and crisp dark translucent
 * charcoal on Android for smooth 60fps performance over moving media.
 */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  style,
  intensity = 28,
  borderRadius = 20,
  pointerEvents,
}) => {
  const webBackdropStyle =
    Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' } as unknown as ViewStyle)
      : undefined;

  return (
    <View
      pointerEvents={pointerEvents}
      style={[
        styles.container,
        { borderRadius },
        webBackdropStyle,
        style,
      ]}
    >
      {Platform.OS === 'ios' && (
        <BlurView
          intensity={intensity}
          tint="dark"
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
      )}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.glassSurface,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    overflow: 'hidden',
  },
});
