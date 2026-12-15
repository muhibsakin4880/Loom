export const COLORS = {
  // Core Canvas
  obsidian: '#09090B',
  obsidianElevated: '#111115',
  obsidianScrim: 'rgba(9, 9, 11, 0.92)',

  // Glassmorphism
  glassSurface: 'rgba(18, 18, 22, 0.58)',
  glassSurfaceSheet: 'rgba(18, 18, 22, 0.72)',
  glassSurfaceStrong: 'rgba(18, 18, 22, 0.84)',
  glassBorder: 'rgba(255, 255, 255, 0.12)',
  glassBorderStrong: 'rgba(255, 255, 255, 0.22)',

  // Brand Accent (CTA Energy)
  coral: '#FF4F2B',
  coralGlow: '#FF7A59',
  coralSoft: 'rgba(255, 79, 43, 0.16)',
  coralBorder: 'rgba(255, 122, 89, 0.45)',

  // Typography & Neutrals
  white: '#FFFFFF',
  zincLight: '#E4E4E7',
  zincMuted: '#A1A1AA',
  zincDim: '#71717A',

  // Status
  liveGreen: '#22C55E',

  // Loss Aversion / Urgency (Enterprise Obsidian restraint)
  glassUrgency: 'rgba(18, 18, 22, 0.86)',
  glassMuted: 'rgba(20, 20, 24, 0.72)',
  coralCriticalBorder: 'rgba(255, 79, 43, 0.45)',
  coralHairline: 'rgba(255, 79, 43, 0.35)',
} as const;

export const FONTS = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semiBold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extraBold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADII = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
} as const;
