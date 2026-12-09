/**
 * FeedX Polytechnic — Global Design System (Project Final Form)
 * 4dp base grid, three-colour brand architecture (#0055FF, #FF8000, #FFFFFF),
 * functional semantic colours (#16A34A success, #DC2626 error),
 * Bricolage Grotesque (Display/Headings) + Golos Text (Body/UI), and rounded geometry.
 */

import { rf, rs } from './responsive';

export function normalize(size: number) {
  return rf(size);
}

export const RENAISSANCE = {
  // Primary three-colour brand architecture
  blue: '#0055FF',
  pressedBlue: '#0044CC',
  white: '#FFFFFF',
  orange: '#FF8000',
  orangeSecondary: '#FFA347',

  // Derived & neutral tokens
  blueSurface: '#EDF3FF',
  activeBlueLens: '#DCE9FF',
  orangeSurface: '#FFF1E2',
  orangeDark: '#B45309',
  ink: '#111111',
  graphite: '#525866',
  muted: '#6B7280',
  border: '#E2E5EB',
  borderStrong: '#CBD5E1',
  surface: '#F5F6F8',

  // Functional semantic colours (strictly for confirmed success & genuine error)
  red: '#DC2626',
  redTint: '#FEECEC',
  redText: '#B91C1C',
  green: '#16A34A',
  greenTint: '#E8F8ED',
  greenText: '#166534',
} as const;

// Legacy alias kept for backward compatibility
export const V25 = {
  blue: RENAISSANCE.blue,
  white: RENAISSANCE.white,
  orange: RENAISSANCE.orange,
  orangeSecondary: RENAISSANCE.orangeSecondary,
  ink: RENAISSANCE.ink,
  graphite: RENAISSANCE.graphite,
  muted: RENAISSANCE.muted,
  border: RENAISSANCE.border,
  blueTint: RENAISSANCE.blueSurface,
  orangeTint: RENAISSANCE.orangeSurface,
  orangeDark: RENAISSANCE.orangeDark,
  red: RENAISSANCE.red,
  redTint: RENAISSANCE.redTint,
  green: RENAISSANCE.green,
  greenTint: RENAISSANCE.greenTint,
} as const;

export const COLORS = {
  // Backgrounds
  background: '#FFFFFF',
  surface: '#F5F6F8',
  card: '#FFFFFF',
  cardElevated: '#FFFFFF',
  backgroundDark: '#171717',
  white: '#FFFFFF',
  gray: '#525866',
  accent: '#0055FF',

  // Accents
  primary: '#0055FF',
  pressedBlue: '#0044CC',
  primaryLight: '#EDF3FF',
  primaryGlow: 'rgba(0, 85, 255, 0.18)',
  secondary: '#FF8000',
  secondaryLight: '#FFF1E2',

  // Semantic
  success: '#16A34A',
  successLight: '#E8F8ED',
  successText: '#166534',
  warning: '#FF8000',
  warningLight: '#FFF1E2',
  danger: '#DC2626',
  dangerLight: '#FEECEC',
  dangerText: '#B91C1C',
  info: '#0055FF',
  infoLight: '#EDF3FF',

  // Category aliases (harmonized to three-colour architecture, zero decorative palettes)
  purple: '#0055FF',
  purpleLight: '#EDF3FF',
  pink: '#FF8000',
  pinkLight: '#FFF1E2',
  orange: '#FF8000',
  orangeLight: '#FFF1E2',
  teal: '#0055FF',
  tealLight: '#EDF3FF',

  // Text
  textPrimary: '#111111',
  textSecondary: '#525866',
  textMuted: '#6B7280',
  textDisabled: '#9CA3AF',

  // Border / Dividers
  border: '#E2E5EB',
  borderStrong: '#CBD5E1',

  // Flat solid fallbacks for legacy gradient callers (Zero decorative gradient policy)
  gradientHome: ['#0055FF', '#0055FF'] as const,
  gradientCard: ['#FFFFFF', '#FFFFFF'] as const,
  gradientPrimary: ['#0055FF', '#0055FF'] as const,
  gradientSecondary: ['#FF8000', '#FF8000'] as const,
  gradientSuccess: ['#16A34A', '#16A34A'] as const,
  gradientWarning: ['#FF8000', '#FF8000'] as const,
  gradientDanger: ['#DC2626', '#DC2626'] as const,
  gradientPurple: ['#0055FF', '#0055FF'] as const,
  gradientPink: ['#FF8000', '#FF8000'] as const,
  gradientTeal: ['#0055FF', '#0055FF'] as const,
};

// 4dp base grid spacing
export const SPACING = {
  xxs: rs(4),
  xs: rs(4),
  sm: rs(8),
  ms: rs(12),
  md: rs(16),
  screen: rs(20),
  lg: rs(24),
  xl: rs(32),
  xxl: rs(40),
  xxxl: rs(48),
};

// Signature rounded geometry
export const RADIUS = {
  xs: rs(8),
  sm: rs(12),
  tile: rs(16),
  md: rs(18),
  card: rs(22),
  hero: rs(24),
  input: rs(24),
  button: rs(25),
  sheet: rs(28),
  navCapsule: rs(33),
  lg: rs(22),
  xl: rs(24),
  xxl: rs(28),
  full: 999,
};

export const FONT_FAMILY = {
  display: 'BricolageGrotesque_800ExtraBold',
  heading: 'BricolageGrotesque_700Bold',
  subheading: 'BricolageGrotesque_600SemiBold',
  body: 'GolosText_400Regular',
  bodyMedium: 'GolosText_500Medium',
  bodySemiBold: 'GolosText_600SemiBold',
  bodyBold: 'GolosText_700Bold',
} as const;

export const FONT = {
  family: FONT_FAMILY,
  size: {
    xs: rf(11),
    sm: rf(12),
    md: rf(14),
    base: rf(15),
    lg: rf(17),
    xl: rf(20),
    xxl: rf(24),
    title: rf(26),
    display: rf(32),
  },
  weight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
    black: '800' as const,
  },
};

export const SHADOWS = {
  small: {
    shadowColor: '#111111',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  medium: {
    shadowColor: '#111111',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  large: {
    shadowColor: '#111111',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 6,
  },
  glow: (color: string) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  }),
};

export const Colors = {
  light: {
    text: '#111111',
    background: '#FFFFFF',
    tint: '#0055FF',
    icon: '#525866',
    tabIconDefault: '#525866',
    tabIconSelected: '#0055FF',
  },
  dark: {
    text: '#FFFFFF',
    background: '#171717',
    tint: '#0055FF',
    icon: '#94A3B8',
    tabIconDefault: '#94A3B8',
    tabIconSelected: '#0055FF',
  },
};
