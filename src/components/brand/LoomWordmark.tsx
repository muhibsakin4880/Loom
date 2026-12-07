import React from 'react';
import Svg, { Circle, Defs, Mask, Path, Rect } from 'react-native-svg';
import { COLORS } from '../../theme/tokens';

interface LoomWordmarkProps {
  height?: number;
  idPrefix?: string;
}

/**
 * Custom geometric vector wordmark for "Loom" in pure white with
 * tight letter spacing and interlocked double "oo" rings.
 */
export const LoomWordmark: React.FC<LoomWordmarkProps> = ({
  height = 30,
  idPrefix = 'loom-wordmark',
}) => {
  const width = Math.round((height * 88.5) / 36);
  const ooMaskId = `${idPrefix}-oo-mask`;

  return (
    <Svg width={width} height={height} viewBox="0 0 88.5 36">
      <Defs>
        {/* Carve a crisp weave notch at the top crossing of the two "o" bowls */}
        <Mask id={ooMaskId}>
          <Rect x={0} y={0} width={88.5} height={36} fill="#FFFFFF" />
          <Circle
            cx={43.2}
            cy={21}
            r={7.3}
            fill="none"
            stroke="#000000"
            strokeWidth={6.5}
          />
          {/* Restore bottom overlap so one side passes over, the other under */}
          <Rect x={32} y={21.5} width={11} height={12} fill="#FFFFFF" />
        </Mask>
      </Defs>

      {/* Geometric "L" */}
      <Rect x={4} y={6} width={4.1} height={24.4} rx={0.6} fill={COLORS.white} />
      <Rect x={4} y={26.3} width={14.6} height={4.1} rx={0.6} fill={COLORS.white} />

      {/* First "o" (interlocked with second "o") */}
      <Circle
        cx={28.6}
        cy={21}
        r={7.3}
        fill="none"
        stroke={COLORS.white}
        strokeWidth={4.1}
        mask={`url(#${ooMaskId})`}
      />

      {/* Second "o" */}
      <Circle
        cx={43.2}
        cy={21}
        r={7.3}
        fill="none"
        stroke={COLORS.white}
        strokeWidth={4.1}
      />

      {/* Geometric "m" matching exact x-height & circular arch geometry */}
      <Path
        d="M 58.6 30.4 L 58.6 11.6 M 58.6 19.65 A 5.95 5.95 0 0 1 70.5 19.65 L 70.5 30.4 M 70.5 19.65 A 5.95 5.95 0 0 1 82.4 19.65 L 82.4 30.4"
        fill="none"
        stroke={COLORS.white}
        strokeWidth={4.1}
        strokeLinecap="butt"
        strokeLinejoin="round"
      />
    </Svg>
  );
};
