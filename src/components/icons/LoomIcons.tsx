import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { COLORS } from '../../theme/tokens';

interface IconProps {
  size?: number;
  color?: string;
  filled?: boolean;
}

/**
 * Minimal monochrome coral Flame for Hard Streak day counts.
 */
export const FlameIcon: React.FC<IconProps> = ({
  size = 14,
  color = COLORS.coral,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12.9 2.3c.6 3.3-1.3 4.8-2.6 6.3-1.2 1.4-1.8 2.6-1.8 4 0 2.7 2.2 4.9 4.9 4.9s4.9-2.2 4.9-4.9c0-2.3-1.2-4.1-2.8-5.7.2 1.7-.5 2.9-1.5 3.4.3-3.1-1.1-5.7-3.1-8Z"
      fill={color}
    />
    <Path
      d="M12 13.6c.1 1.2-.8 1.9-1.2 2.5-.3.5-.5 1-.5 1.5 0 1.3 1 2.3 2.3 2.3s2.3-1 2.3-2.3c0-1.1-.6-2-1.4-2.7.1.8-.3 1.4-.8 1.7.1-1.2-.3-2.2-.7-3Z"
      fill="rgba(255,255,255,0.32)"
    />
  </Svg>
);

/**
 * Energetic geometric Spark / Bolt icon for Zone C Upvote control
 */
export const SparkIcon: React.FC<IconProps> = ({
  size = 22,
  color = COLORS.white,
  filled = false,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M13.2 2.4L4.8 13.4H11.5L10.3 21.6L19.2 10.6H12.5L13.2 2.4Z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const ShareIcon: React.FC<IconProps> = ({
  size = 21,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M14 5L20 11L14 17"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M20 11H10.5C6.9 11 4 13.9 4 17.5V19"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const HomeIcon: React.FC<IconProps> = ({
  size = 22,
  color = COLORS.white,
  filled = false,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.5 10.4L12 3.4L20.5 10.4V19.2C20.5 20.0 19.8 20.7 19 20.7H5C4.2 20.7 3.5 20.0 3.5 19.2V10.4Z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {!filled && (
      <Path
        d="M9.5 20.7V14.2H14.5V20.7"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
  </Svg>
);

export const DiscoverIcon: React.FC<IconProps> = ({
  size = 22,
  color = COLORS.white,
  filled = false,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle
      cx={12}
      cy={12}
      r={8.8}
      stroke={color}
      strokeWidth={1.9}
      fill={filled ? 'rgba(255,255,255,0.12)' : 'none'}
    />
    <Path
      d="M15.6 8.4L13.6 13.6L8.4 15.6L10.4 10.4L15.6 8.4Z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const PlusIcon: React.FC<IconProps & { strokeWidth?: number }> = ({
  size = 20,
  color = COLORS.white,
  strokeWidth = 2.2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 5V19M5 12H19"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </Svg>
);

export const ProfileIcon: React.FC<IconProps> = ({
  size = 22,
  color = COLORS.white,
  filled = false,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle
      cx={12}
      cy={8.2}
      r={3.7}
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={1.9}
    />
    <Path
      d="M4.8 19.6C5.6 16.4 8.5 14.5 12 14.5C15.5 14.5 18.4 16.4 19.2 19.6"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
  </Svg>
);

export const CameraIcon: React.FC<IconProps> = ({
  size = 13,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 8.5C4 7.4 4.9 6.5 6 6.5H8.2L9.7 4.5H14.3L15.8 6.5H18C19.1 6.5 20 7.4 20 8.5V17.5C20 18.6 19.1 19.5 18 19.5H6C4.9 19.5 4 18.6 4 17.5V8.5Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={13} r={3.2} stroke={color} strokeWidth={2} />
  </Svg>
);

export const VideoIcon: React.FC<IconProps> = ({
  size = 13,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x={3.5}
      y={6.5}
      width={12.5}
      height={11}
      rx={2.2}
      stroke={color}
      strokeWidth={2}
    />
    <Path
      d="M16 10.3L20.5 7.8V16.2L16 13.7V10.3Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  </Svg>
);

export const TextCardIcon: React.FC<IconProps> = ({
  size = 13,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x={4}
      y={4.5}
      width={16}
      height={15}
      rx={2.5}
      stroke={color}
      strokeWidth={2}
    />
    <Path
      d="M8 9.5H16M8 13H14.5M8 16.5H12"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
  </Svg>
);

export const VolumeMutedIcon: React.FC<IconProps> = ({
  size = 15,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M11 5.5L6.5 9.2H3.5V14.8H6.5L11 18.5V5.5Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinejoin="round"
    />
    <Path
      d="M15.8 9.5L20.2 14.5M20.2 9.5L15.8 14.5"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
  </Svg>
);

export const VolumeActiveIcon: React.FC<IconProps> = ({
  size = 15,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M11 5.5L6.5 9.2H3.5V14.8H6.5L11 18.5V5.5Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinejoin="round"
    />
    <Path
      d="M15.5 9.2C16.6 10.1 17.2 11.2 17.2 12C17.2 12.8 16.6 13.9 15.5 14.8M18.3 6.8C20 8.3 20.8 10 20.8 12C20.8 14 20 15.7 18.3 17.2"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
  </Svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({
  size = 16,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M9 6L15 12L9 18"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const CloseIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

export const CheckIcon: React.FC<IconProps> = ({
  size = 15,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M5 12.5L9.8 17.2L19 7.5"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const GoogleGIcon: React.FC<{ size?: number }> = ({ size = 19 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21.8 12.2C21.8 11.5 21.7 10.8 21.6 10.1H12V14.1H17.5C17.3 15.4 16.5 16.5 15.4 17.2V19.8H18.8C20.7 18.0 21.8 15.4 21.8 12.2Z"
      fill="#4285F4"
    />
    <Path
      d="M12 22C14.8 22 17.1 21.1 18.8 19.8L15.4 17.2C14.5 17.8 13.3 18.2 12 18.2C9.3 18.2 7.1 16.4 6.3 14.0H2.8V16.7C4.5 20.0 8.0 22 12 22Z"
      fill="#34A853"
    />
    <Path
      d="M6.3 14.0C6.1 13.4 6.0 12.7 6.0 12C6.0 11.3 6.1 10.6 6.3 10.0V7.3H2.8C2.1 8.7 1.7 10.3 1.7 12C1.7 13.7 2.1 15.3 2.8 16.7L6.3 14.0Z"
      fill="#FBBC05"
    />
    <Path
      d="M12 5.8C13.5 5.8 14.8 6.3 15.9 7.3L18.9 4.4C17.1 2.7 14.8 1.8 12 1.8C8.0 1.8 4.5 3.8 2.8 7.3L6.3 10.0C7.1 7.6 9.3 5.8 12 5.8Z"
      fill="#EA4335"
    />
  </Svg>
);

export const PhoneIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x={6.5}
      y={2.5}
      width={11}
      height={19}
      rx={2.5}
      stroke={color}
      strokeWidth={1.9}
    />
    <Path
      d="M10.5 18H13.5"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
  </Svg>
);

export const FlashIcon: React.FC<IconProps> = ({
  size = 19,
  color = COLORS.white,
  filled = false,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M13.5 2.5L5.5 13.5H12L10.5 21.5L18.5 10.5H12L13.5 2.5Z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const FlipCameraIcon: React.FC<IconProps> = ({
  size = 19,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M17.5 8.5C16.2 6.8 14.2 5.8 12 5.8C8.5 5.8 5.6 8.5 5.3 12"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
    <Path
      d="M14.5 8.8H18.2V5.1"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M6.5 15.5C7.8 17.2 9.8 18.2 12 18.2C15.5 18.2 18.4 15.5 18.7 12"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
    <Path
      d="M9.5 15.2H5.8V18.9"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const RetakeIcon: React.FC<IconProps> = ({
  size = 16,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.5 12C4.5 7.9 7.9 4.5 12 4.5C15.1 4.5 17.8 6.4 18.9 9.1"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Path
      d="M19.5 4.8V9.4H14.9"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M19.5 12C19.5 16.1 16.1 19.5 12 19.5C8.9 19.5 6.2 17.6 5.1 14.9"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

export const ArrowLeftIcon: React.FC<IconProps> = ({
  size = 16,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M15 6L9 12L15 18"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const SearchIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.zincMuted,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={11} cy={11} r={6.8} stroke={color} strokeWidth={2} />
    <Path
      d="M16.2 16.2L20.5 20.5"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
    />
  </Svg>
);

export const SettingsGearIcon: React.FC<IconProps> = ({
  size = 20,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={3.2} stroke={color} strokeWidth={1.9} />
    <Path
      d="M19.4 15a1.6 1.6 0 0 0 .32 1.76l.06.06a1.9 1.9 0 0 1-2.68 2.68l-.06-.06a1.6 1.6 0 0 0-1.76-.32 1.6 1.6 0 0 0-.96 1.46V21a1.9 1.9 0 0 1-3.8 0v-.09a1.6 1.6 0 0 0-1.05-1.46 1.6 1.6 0 0 0-1.76.32l-.06.06a1.9 1.9 0 1 1-2.68-2.68l.06-.06a1.6 1.6 0 0 0 .32-1.76 1.6 1.6 0 0 0-1.46-.96H3a1.9 1.9 0 0 1 0-3.8h.09a1.6 1.6 0 0 0 1.46-1.05 1.6 1.6 0 0 0-.32-1.76l-.06-.06a1.9 1.9 0 1 1 2.68-2.68l.06.06a1.6 1.6 0 0 0 1.76.32H9a1.6 1.6 0 0 0 .96-1.46V3a1.9 1.9 0 0 1 3.8 0v.09a1.6 1.6 0 0 0 .96 1.46 1.6 1.6 0 0 0 1.76-.32l.06-.06a1.9 1.9 0 1 1 2.68 2.68l-.06.06a1.6 1.6 0 0 0-.32 1.76V9c.2.62.78 1.04 1.46 1.05H21a1.9 1.9 0 0 1 0 3.8h-.09a1.6 1.6 0 0 0-1.51 1.15Z"
      stroke={color}
      strokeWidth={1.7}
      strokeLinejoin="round"
    />
  </Svg>
);

export const PlayBadgeIcon: React.FC<IconProps> = ({
  size = 11,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M7 5.2L19 12L7 18.8V5.2Z"
      fill={color}
      stroke={color}
      strokeWidth={1.6}
      strokeLinejoin="round"
    />
  </Svg>
);

export const LinkIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M10.5 13.5L13.5 10.5M9 17.5L7.5 19A4.2 4.2 0 0 1 1.6 13.1L4.6 10.1A4.2 4.2 0 0 1 10.5 10.1M15 6.5L16.5 5A4.2 4.2 0 0 1 22.4 10.9L19.4 13.9A4.2 4.2 0 0 1 13.5 13.9"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
  </Svg>
);

export const PauseIcon: React.FC<IconProps> = ({
  size = 24,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={6} y={4.5} width={4.2} height={15} rx={1.4} fill={color} />
    <Rect x={13.8} y={4.5} width={4.2} height={15} rx={1.4} fill={color} />
  </Svg>
);

export const MixedLayersIcon: React.FC<IconProps> = ({
  size = 13,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3.5L20.5 8L12 12.5L3.5 8L12 3.5Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinejoin="round"
    />
    <Path
      d="M3.5 12.5L12 17L20.5 12.5M3.5 16.8L12 21.3L20.5 16.8"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const EyeIcon: React.FC<IconProps> = ({
  size = 14,
  color = COLORS.zincLight,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M2.5 12C4.6 7.9 8.0 5.8 12 5.8C16.0 5.8 19.4 7.9 21.5 12C19.4 16.1 16.0 18.2 12 18.2C8.0 18.2 4.6 16.1 2.5 12Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={12} r={2.8} fill={color} />
  </Svg>
);

export const MoreHorizontalIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={6} cy={12} r={1.8} fill={color} />
    <Circle cx={12} cy={12} r={1.8} fill={color} />
    <Circle cx={18} cy={12} r={1.8} fill={color} />
  </Svg>
);

export const TrashIcon: React.FC<IconProps> = ({
  size = 16,
  color = '#FF6B6B',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.5 7H19.5M9.5 4.2H14.5M7.2 7L8.1 18.4C8.2 19.3 8.9 20 9.8 20H14.2C15.1 20 15.8 19.3 15.9 18.4L16.8 7"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * Custom signal-wave / broadcast-pulse icon exclusively for Loom Tune In controls
 * (distinct from people-centric + / ✓ Follow controls).
 */
export const SignalWaveIcon: React.FC<IconProps> = ({
  size = 14,
  color = COLORS.coralGlow,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={2.3} fill={color} />
    <Path
      d="M8.1 15.9C7.05 14.85 6.45 13.48 6.45 12C6.45 10.52 7.05 9.15 8.1 8.1M15.9 8.1C16.95 9.15 17.55 10.52 17.55 12C17.55 13.48 16.95 14.85 15.9 15.9"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Path
      d="M5.2 18.8C3.4 17 2.4 14.58 2.4 12C2.4 9.42 3.4 7 5.2 5.2M18.8 5.2C20.6 7 21.6 9.42 21.6 12C21.6 14.58 20.6 17 18.8 18.8"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
  </Svg>
);

export const GlobeIcon: React.FC<IconProps> = ({
  size = 16,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={8.8} stroke={color} strokeWidth={1.9} />
    <Path
      d="M3.6 9.5H20.4M3.6 14.5H20.4M12 3.2C14.6 5.8 15.8 8.8 15.8 12C15.8 15.2 14.6 18.2 12 20.8M12 3.2C9.4 5.8 8.2 8.8 8.2 12C8.2 15.2 9.4 18.2 12 20.8"
      stroke={color}
      strokeWidth={1.7}
      strokeLinecap="round"
    />
  </Svg>
);

export const UsersIcon: React.FC<IconProps> = ({
  size = 16,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={9.5} cy={8.5} r={3.2} stroke={color} strokeWidth={1.9} />
    <Path
      d="M3.8 19.2C4.5 16.4 6.8 14.8 9.5 14.8C12.2 14.8 14.5 16.4 15.2 19.2"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
    <Circle cx={16.5} cy={9.6} r={2.3} stroke={color} strokeWidth={1.8} />
    <Path
      d="M16.5 15C18.5 15.2 20 16.6 20.6 18.8"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </Svg>
);

export const LockIcon: React.FC<IconProps> = ({
  size = 15,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x={5}
      y={10.5}
      width={14}
      height={10}
      rx={2.8}
      stroke={color}
      strokeWidth={1.9}
    />
    <Path
      d="M8.2 10.5V7.8C8.2 5.7 9.9 4 12 4C14.1 4 15.8 5.7 15.8 7.8V10.5"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
  </Svg>
);

export const PhotoFrameIcon: React.FC<IconProps> = ({
  size = 20,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x={3.5}
      y={4.5}
      width={17}
      height={15}
      rx={3}
      stroke={color}
      strokeWidth={1.85}
    />
    <Circle cx={8.8} cy={9.6} r={1.4} fill={color} />
    <Path
      d="M5.2 17.5L10.3 12.6C10.9 12.0 11.8 12.0 12.4 12.6L14.9 15.0L16.5 13.5C17.0 13.0 17.8 13.0 18.3 13.5L19.8 15.1"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const TitleTypeIcon: React.FC<IconProps> = ({
  size = 19,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.5 6.5H15.5M10 6.5V18.5M14.5 11.5H20.5M17.5 11.5V18.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const ChevronUpTinyIcon: React.FC<IconProps> = ({
  size = 10,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <Path
      d="M3.5 10L8 5.5L12.5 10"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const LandscapeVideoIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x={2.5}
      y={5.5}
      width={19}
      height={13}
      rx={2.8}
      stroke={color}
      strokeWidth={1.9}
    />
    <Path
      d="M10.2 9.4L15.4 12L10.2 14.6V9.4Z"
      fill={color}
      stroke={color}
      strokeWidth={1.2}
      strokeLinejoin="round"
    />
  </Svg>
);

export const VerticalReelIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x={6.5}
      y={2.8}
      width={11}
      height={18.4}
      rx={2.6}
      stroke={color}
      strokeWidth={1.9}
    />
    <Path
      d="M10.4 9.5L14.8 12L10.4 14.5V9.5Z"
      fill={color}
      stroke={color}
      strokeWidth={1.1}
      strokeLinejoin="round"
    />
  </Svg>
);

export const FullscreenExpandIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.5 9V5.5C4.5 4.95 4.95 4.5 5.5 4.5H9M15 4.5H18.5C19.05 4.5 19.5 4.95 19.5 5.5V9M19.5 15V18.5C19.5 19.05 19.05 19.5 18.5 19.5H15M9 19.5H5.5C4.95 19.5 4.5 19.05 4.5 18.5V15"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const FullscreenShrinkIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M9 4.5V8.5C9 9.05 8.55 9.5 8 9.5H4.5M15 4.5V8.5C15 9.05 15.45 9.5 16 9.5H19.5M4.5 14.5H8C8.55 14.5 9 14.95 9 15.5V19.5M19.5 14.5H16C15.45 14.5 15 14.95 15 15.5V19.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const ClockIcon: React.FC<IconProps> = ({
  size = 16,
  color = COLORS.zincMuted,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={1.8} />
    <Path
      d="M12 7.5V12L15 13.8"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const RefreshIcon: React.FC<IconProps> = ({
  size = 15,
  color = COLORS.zincMuted,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 11A8.1 8.1 0 0 0 4.5 9M4 5V9H8"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M4 13A8.1 8.1 0 0 0 19.5 15M20 19V15H16"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * Clean minimal monochrome Thread / Reply icon (zero cartoon clutter)
 */
export const ThreadIcon: React.FC<IconProps> = ({
  size = 20,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3.8C7.14 3.8 3.2 7.36 3.2 11.75C3.2 13.58 3.89 15.26 5.05 16.6L3.9 20.1L7.8 18.88C9.07 19.41 10.5 19.7 12 19.7C16.86 19.7 20.8 16.14 20.8 11.75C20.8 7.36 16.86 3.8 12 3.8Z"
      stroke={color}
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const SendArrowIcon: React.FC<IconProps> = ({
  size = 17,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 19V5.5M12 5.5L6.5 11M12 5.5L17.5 11"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M14.5 6.5L9 12L14.5 17.5"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/**
 * Clean monochrome Stacked-Frames icon representing a permanent multi-frame Story Drop.
 */
export const StoryFramesIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x={3.2}
      y={4.2}
      width={12.4}
      height={15.6}
      rx={2.5}
      stroke={color}
      strokeWidth={1.85}
    />
    <Path
      d="M18.2 6.2V17.8"
      stroke={color}
      strokeWidth={1.85}
      strokeLinecap="round"
    />
    <Path
      d="M21 8.4V15.6"
      stroke={color}
      strokeWidth={1.85}
      strokeLinecap="round"
    />
  </Svg>
);

/**
 * Crisp monochrome activity/pulse waveform icon matching Home, Discover & Profile stroke weight.
 */
export const PulseWaveIcon: React.FC<IconProps> = ({
  size = 21,
  color = COLORS.white,
  filled = false,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 12.5H6.8L9.6 6.2L14.2 17.8L17.1 11.5L18.4 12.5H21"
      stroke={color}
      strokeWidth={filled ? 2.25 : 1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {filled && (
      <Circle cx={14.2} cy={17.8} r={1.4} fill={color} />
    )}
  </Svg>
);

export const EditPencilIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M15.6 5.2L18.8 8.4L8.6 18.6L4.6 19.4L5.4 15.4L15.6 5.2Z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M13.3 7.5L16.5 10.7"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </Svg>
);

export const LogOutIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M14.5 7.5V5.8C14.5 4.8 13.7 4 12.7 4H6.2C5.2 4 4.4 4.8 4.4 5.8V18.2C4.4 19.2 5.2 20 6.2 20H12.7C13.7 20 14.5 19.2 14.5 18.2V16.5"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M10 12H20M20 12L17 9M20 12L17 15"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const MoonIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M19.4 14.8A7.6 7.6 0 0 1 9.2 4.6a7.8 7.8 0 1 0 10.2 10.2Z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const ShieldIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3.4L18.8 6.1V11.6C18.8 15.8 15.9 19.2 12 20.6C8.1 19.2 5.2 15.8 5.2 11.6V6.1L12 3.4Z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M9.4 12.1L11.2 13.9L14.8 10.1"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const BanIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={8.2} stroke={color} strokeWidth={1.8} />
    <Path
      d="M6.4 6.4L17.6 17.6"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </Svg>
);

export const EyeOffIcon: React.FC<IconProps> = ({
  size = 18,
  color = COLORS.white,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.6 3.6L20.4 20.4"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
    <Path
      d="M10.4 6.2C10.9 6.07 11.45 6 12 6C16.4 6 19.8 9.2 21 12C20.48 13.22 19.6 14.5 18.4 15.56M14.7 17.62C13.86 17.87 12.95 18 12 18C7.6 18 4.2 14.8 3 12C3.78 10.2 5.26 8.4 7.3 7.26"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const CopyIcon: React.FC<IconProps> = ({
  size = 15,
  color = COLORS.zincMuted,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x={8.5}
      y={8.5}
      width={11}
      height={11}
      rx={2.2}
      stroke={color}
      strokeWidth={1.85}
    />
    <Path
      d="M5.5 15.5H5.2C4.26 15.5 3.5 14.74 3.5 13.8V5.2C3.5 4.26 4.26 3.5 5.2 3.5H13.8C14.74 3.5 15.5 4.26 15.5 5.2V5.5"
      stroke={color}
      strokeWidth={1.85}
      strokeLinecap="round"
    />
  </Svg>
);
