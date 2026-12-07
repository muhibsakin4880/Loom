import React from 'react';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Mask,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import Animated, {
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { COLORS } from '../../theme/tokens';

interface LoomMarkProps {
  size?: number;
  /** Optional 0..1 animation progress for splash weave interlock */
  interlockProgress?: SharedValue<number>;
  /** Optional unique id prefix so multiple marks on screen never collide SVG mask IDs */
  idPrefix?: string;
}

const TREFOIL_CENTER_X = 32;
const TREFOIL_CENTER_Y = 36.12;
const STROKE_WIDTH = 4.9;
const MASK_GAP_WIDTH = 9.2;

/**
 * Three 120-degree rotationally symmetric vesica loops centered optically in
 * the 64x64 viewBox. Each loop passes over its clockwise neighbor and under
 * its counter-clockwise neighbor in a cyclic trefoil weave.
 */
const TREFOIL_PETALS = [
  // Top petal (0 deg)
  'M 32.00 10.71 C 49.86 18.72 49.86 42.74 32.00 50.75 C 14.14 42.74 14.14 18.72 32.00 10.71 Z',
  // Bottom-right petal (120 deg)
  'M 54.01 48.82 C 38.14 60.29 17.33 48.28 19.33 28.80 C 35.20 17.34 56.00 29.35 54.01 48.82 Z',
  // Bottom-left petal (240 deg)
  'M 9.99 48.82 C 8.00 29.35 28.80 17.34 44.67 28.80 C 46.67 48.28 25.86 60.29 9.99 48.82 Z',
] as const;

const RADIAL_AXES = [
  { x: 0, y: -1 },
  { x: 0.866, y: 0.5 },
  { x: -0.866, y: 0.5 },
] as const;

const StrandGradient: React.FC<{ id: string }> = ({ id }) => (
  <SvgLinearGradient
    id={id}
    gradientUnits="userSpaceOnUse"
    x1={8}
    y1={6}
    x2={56}
    y2={58}
  >
    <Stop offset="0%" stopColor="#FFFFFF" />
    <Stop offset="55%" stopColor="#F4F4F5" />
    <Stop offset="100%" stopColor="#D4D4D8" />
  </SvgLinearGradient>
);

const PetalWeaveMask: React.FC<{ id: string; overPetalPath: string }> = ({
  id,
  overPetalPath,
}) => (
  <Mask
    id={id}
    maskUnits="userSpaceOnUse"
    x={0}
    y={0}
    width={64}
    height={64}
  >
    <Rect x={0} y={0} width={64} height={64} fill="#FFFFFF" />
    <Path
      d={overPetalPath}
      fill="none"
      stroke="#000000"
      strokeWidth={MASK_GAP_WIDTH}
      strokeLinejoin="round"
    />
  </Mask>
);

const CoralSparkNode: React.FC<{ glowRadius: number }> = ({ glowRadius }) => (
  <>
    <Circle
      cx={TREFOIL_CENTER_X}
      cy={TREFOIL_CENTER_Y}
      r={glowRadius}
      fill={COLORS.coralGlow}
      opacity={0.28}
    />
    <Circle
      cx={TREFOIL_CENTER_X}
      cy={TREFOIL_CENTER_Y}
      r={3.3}
      fill={COLORS.coral}
    />
    <Circle
      cx={TREFOIL_CENTER_X - 0.92}
      cy={TREFOIL_CENTER_Y - 0.92}
      r={0.92}
      fill="#FFD4C9"
      opacity={0.9}
    />
  </>
);

export const LoomMark: React.FC<LoomMarkProps> = ({
  size = 32,
  interlockProgress,
  idPrefix = 'loom-mark',
}) => {
  const gradId = `${idPrefix}-strand-grad`;

  const petal0Style = useAnimatedStyle(() => {
    if (!interlockProgress) return {};
    const t = interlockProgress.value;
    const offset = (1 - t) * 11;
    return {
      transform: [
        { translateX: RADIAL_AXES[0].x * offset },
        { translateY: RADIAL_AXES[0].y * offset },
      ],
      opacity: 0.15 + 0.85 * t,
    };
  });

  const petal1Style = useAnimatedStyle(() => {
    if (!interlockProgress) return {};
    const t = interlockProgress.value;
    const offset = (1 - t) * 11;
    return {
      transform: [
        { translateX: RADIAL_AXES[1].x * offset },
        { translateY: RADIAL_AXES[1].y * offset },
      ],
      opacity: 0.15 + 0.85 * t,
    };
  });

  const petal2Style = useAnimatedStyle(() => {
    if (!interlockProgress) return {};
    const t = interlockProgress.value;
    const offset = (1 - t) * 11;
    return {
      transform: [
        { translateX: RADIAL_AXES[2].x * offset },
        { translateY: RADIAL_AXES[2].y * offset },
      ],
      opacity: 0.15 + 0.85 * t,
    };
  });

  const nodePulseStyle = useAnimatedStyle(() => {
    if (!interlockProgress) return {};
    const t = interlockProgress.value;
    const scale =
      t < 0.72 ? 0.25 + (t / 0.72) * 0.95 : 1.2 - ((t - 0.72) / 0.28) * 0.2;
    return {
      transform: [{ scale }],
      opacity: Math.min(1, t * 1.4),
    };
  });

  if (interlockProgress) {
    const petalStyles = [petal0Style, petal1Style, petal2Style];
    return (
      <Animated.View style={{ width: size, height: size }}>
        {TREFOIL_PETALS.map((petalPath, idx) => {
          const overPetalPath = TREFOIL_PETALS[(idx + 2) % 3];
          const maskId = `${idPrefix}-anim-mask-${idx}`;
          const animGradId = `${gradId}-${idx}`;
          return (
            <Animated.View
              key={maskId}
              style={[
                { position: 'absolute', width: size, height: size },
                petalStyles[idx],
              ]}
            >
              <Svg width={size} height={size} viewBox="0 0 64 64">
                <Defs>
                  <StrandGradient id={animGradId} />
                  <PetalWeaveMask id={maskId} overPetalPath={overPetalPath} />
                </Defs>
                <Path
                  d={petalPath}
                  fill="none"
                  stroke={`url(#${animGradId})`}
                  strokeWidth={STROKE_WIDTH}
                  strokeLinejoin="round"
                  mask={`url(#${maskId})`}
                />
              </Svg>
            </Animated.View>
          );
        })}

        {/* Focal coral spark node blooming at the center of the trefoil */}
        <Animated.View
          style={[
            { position: 'absolute', width: size, height: size },
            nodePulseStyle,
          ]}
        >
          <Svg width={size} height={size} viewBox="0 0 64 64">
            <CoralSparkNode glowRadius={6.4} />
          </Svg>
        </Animated.View>
      </Animated.View>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <StrandGradient id={gradId} />
        {TREFOIL_PETALS.map((_, idx) => (
          <PetalWeaveMask
            key={`${idPrefix}-mask-${idx}`}
            id={`${idPrefix}-weave-mask-${idx}`}
            overPetalPath={TREFOIL_PETALS[(idx + 2) % 3]}
          />
        ))}
      </Defs>

      {TREFOIL_PETALS.map((petalPath, idx) => (
        <Path
          key={`${idPrefix}-petal-${idx}`}
          d={petalPath}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={STROKE_WIDTH}
          strokeLinejoin="round"
          mask={`url(#${idPrefix}-weave-mask-${idx})`}
        />
      ))}

      <CoralSparkNode glowRadius={6.1} />
    </Svg>
  );
};
