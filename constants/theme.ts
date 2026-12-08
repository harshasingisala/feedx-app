/**
 * FeedX Polytechnic — Global Design System (Project Renaissance)
 * 4dp base grid, three-colour brand architecture (#0B63F6, #FFFFFF, #FF963D),
 * Bricolage Grotesque (Display/Headings) + Golos Text (Body/UI), and rounded geometry.
 */

import { rf, rs } from './responsive';

export function normalize(size: number) {
  return rf(size);
}

export const RENAISSANCE = {
  // Primary three-colour brand architecture
  blue: '#0B63F6',
  pressedBlue: '#064CC4',
  white: '#FFFFFF',
  orange: '#FF963D',
  orangeSecondary: '#FFB36B',

  // Derived & neutral tokens
  blueSurface: '#F0F5FF',
  activeBlueLens: '#DCE9FF',
  orangeSurface: '#FFF1E5',
  orangeDark: '#A94300',
  ink: '#101626',
  graphite: '#525866',
  muted: '#6B7280',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  surface: '#F8FAFC',

  // Semantic exception
  red: '#DC2626',
  redTint: '#FEF2F2',
  green: '#10B981',
  greenTint: '#ECFDF5',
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
  surface: '#F8FAFC',
  card: '#FFFFFF',
  cardElevated: '#FFFFFF',
  backgroundDark: '#0B1120',
  white: '#FFFFFF',
  gray: '#525866',
  accent: '#0B63F6',

  // Accents
  primary: '#0B63F6',
  pressedBlue: '#064CC4',
  primaryLight: '#F0F5FF',
  primaryGlow: 'rgba(11, 99, 246, 0.24)',
  secondary: '#FF963D',
  secondaryLight: '#FFF1E5',

  // Semantic
  success: '#0B63F6',
  successLight: '#F0F5FF',
  warning: '#FF963D',
  warningLight: '#FFF1E5',
  danger: '#DC2626',
  dangerLight: '#FEF2F2',
  info: '#0B63F6',
  infoLight: '#F0F5FF',

  // Category colours (harmonized to three-colour architecture)
  purple: '#0B63F6',
  purpleLight: '#F0F5FF',
  pink: '#FF963D',
  pinkLight: '#FFF1E5',
  orange: '#FF963D',
  orangeLight: '#FFF1E5',
  teal: '#0B63F6',
  tealLight: '#F0F5FF',

  // Text
  textPrimary: '#101626',
  textSecondary: '#525866',
  textMuted: '#6B7280',
  textDisabled: '#94A3B8',

  // Border / Dividers
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',

  // Gradients (tuple arrays for LinearGradient)
  gradientHome: ['#0B63F6', '#064CC4'] as const,
  gradientCard: ['#FFFFFF', '#F8FAFC'] as const,
  gradientPrimary: ['#0B63F6', '#064CC4'] as const,
  gradientSecondary: ['#FF963D', '#FFB36B'] as const,
  gradientSuccess: ['#0B63F6', '#064CC4'] as const,
  gradientWarning: ['#FF963D', '#A94300'] as const,
  gradientDanger: ['#DC2626', '#B91C1C'] as const,
  gradientPurple: ['#0B63F6', '#064CC4'] as const,
  gradientPink: ['#FF963D', '#FFB36B'] as const,
  gradientTeal: ['#0B63F6', '#064CC4'] as const,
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
    shadowColor: '#101626',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  medium: {
    shadowColor: '#101626',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  large: {
    shadowColor: '#101626',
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
    text: '#101626',
    background: '#FFFFFF',
    tint: '#0B63F6',
    icon: '#525866',
    tabIconDefault: '#525866',
    tabIconSelected: '#0B63F6',
  },
  dark: {
    text: '#FFFFFF',
    background: '#0B1120',
    tint: '#0B63F6',
    icon: '#94A3B8',
    tabIconDefault: '#94A3B8',
    tabIconSelected: '#0B63F6',
  },
};
