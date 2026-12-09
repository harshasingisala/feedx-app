export type FeedXCategoryColor = 'green' | 'blue' | 'purple' | 'pink' | 'orange' | 'yellow' | 'cyan';

export interface FeedXColorPalette {
  primary: string;
  secondary: string;
  glow: string;
}

export const FEEDX_COLOR_PALETTE: Record<FeedXCategoryColor, FeedXColorPalette> = {
  green: { primary: '#16A34A', secondary: '#166534', glow: 'rgba(22, 163, 74, 0.24)' },
  blue: { primary: '#0055FF', secondary: '#0044CC', glow: 'rgba(0, 85, 255, 0.24)' },
  purple: { primary: '#0055FF', secondary: '#0044CC', glow: 'rgba(0, 85, 255, 0.24)' },
  pink: { primary: '#FF8000', secondary: '#B45309', glow: 'rgba(255, 128, 0, 0.24)' },
  orange: { primary: '#FF8000', secondary: '#B45309', glow: 'rgba(255, 128, 0, 0.24)' },
  yellow: { primary: '#FF8000', secondary: '#B45309', glow: 'rgba(255, 128, 0, 0.24)' },
  cyan: { primary: '#0055FF', secondary: '#0044CC', glow: 'rgba(0, 85, 255, 0.24)' },
};

export const FEEDX_ICON_TOKENS = {
  strokeCap: 'round' as const,
  strokeJoin: 'round' as const,
  defaultStrokeWidth: 2.2,
  thickStrokeWidth: 2.6,
  glowBlurRadius: 2.5,
  defaultContainerRadiusRatio: 0.28,
  activeOpacity: 0.95,
  disabledOpacity: 0.4,
};
