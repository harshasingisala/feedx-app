import { Platform } from 'react-native';
import { Easing } from 'react-native-reanimated';

/**
 * FEEDX Premium Motion System Tokens
 * Fast, Smooth, Responsive, and Professional
 */

export const MOTION_DURATIONS = {
  // Micro-interactions (Button press: 120–180ms)
  micro: 150,
  // Input focus (120–150ms)
  inputFocus: 140,
  // Fast state changes (Filter transitions: 150–250ms)
  fast: 180,
  // Navigation selection (200–250ms)
  nav: 220,
  // Standard transitions (Screen entrance: 200–300ms)
  normal: 240,
  // Page / Bottom sheet transitions (250–300ms)
  page: 280,
  // Complex multi-phase interactions (3D Card flip, QR verification step)
  flip: 420,
  // Progress change (250–400ms)
  progressChange: 320,
  // Progress bar filling duration
  progressBar: 1200,
  // Progress count-up duration
  countUp: 1000,
} as const;

export const MOTION_EASINGS = {
  // Standard cubic easing for smooth UI transitions (clean, fast start, soft stop)
  standard: Easing.bezier(0.25, 0.1, 0.25, 1),
  // Decelerate curve for entering elements
  decelerate: Easing.out(Easing.cubic),
  // Accelerate curve for exiting elements
  accelerate: Easing.in(Easing.cubic),
  // Gentle curve for card press compression
  press: Easing.out(Easing.quad),
  // Card flip 3D rotation curve
  flip: Easing.bezier(0.2, 0.0, 0.2, 1),
};

export const MOTION_SCALE = {
  // Card press compression (subtle 98% scale)
  cardPress: 0.98,
  // Button press compression (subtle 97% scale)
  buttonPress: 0.97,
  // Tab active pill subtle scale
  tabActive: 1.04,
  // Bookmark / Like pop scale peak
  iconPop: 1.15,
} as const;

export const MOTION_SPRING_CONFIG = {
  // Gentle, non-bouncy spring for responsive tactile feel
  subtle: {
    damping: 24,
    stiffness: 300,
    mass: 0.8,
  },
  // Snappy spring for quick icon state changes
  snappy: {
    damping: 18,
    stiffness: 380,
    mass: 0.6,
  },
};
