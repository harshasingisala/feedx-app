import { useMemo } from 'react';
import { Dimensions, PixelRatio, Platform, StatusBar, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Standard design baseline scale helper (base layout width: 375dp, height: 812dp)
const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

export const BREAKPOINTS = {
  SMALL_PHONE_MAX: 374,
  STANDARD_PHONE_MAX: 430,
  LARGE_PHONE_MAX: 599,
  SMALL_TABLET_MAX: 767,
  TABLET_MAX: 1023,
  LAPTOP_MAX: 1439,
  DESKTOP_MIN: 1440,
} as const;

export function getWindowMetrics() {
  const { width, height } = Dimensions.get('window');
  return { width: width || BASE_WIDTH, height: height || BASE_HEIGHT };
}

/**
 * Computes capped fluid scale so fonts/spacing scale up smoothly across larger phones
 * without blowing up on tablets/desktops.
 */
function getEffectiveScale(width: number, height: number) {
  const effectiveWidth = Math.min(width, 520);
  const effectiveHeight = Math.min(height, 960);
  const scaleW = effectiveWidth / BASE_WIDTH;
  const scaleH = effectiveHeight / BASE_HEIGHT;
  return { scaleW, scaleH, scale: Math.min(scaleW, scaleH) };
}

/**
 * Responsive Width: Percentage of current window width (read dynamically).
 */
export function wp(percentage: number, widthOverride?: number): number {
  const w = widthOverride ?? getWindowMetrics().width;
  return Math.round((percentage * w) / 100);
}

/**
 * Responsive Height: Percentage of current window height (read dynamically).
 */
export function hp(percentage: number, heightOverride?: number): number {
  const h = heightOverride ?? getWindowMetrics().height;
  return Math.round((percentage * h) / 100);
}

/**
 * Responsive Font Size: Scales font size with safe min/max bounds so text never clips or balloons.
 */
export function rf(size: number, widthOverride?: number): number {
  const w = widthOverride ?? getWindowMetrics().width;
  const effectiveW = Math.min(w, 480);
  const newSize = size * (effectiveW / BASE_WIDTH);
  const minRatio = w < 360 ? 0.85 : 0.9;
  const maxRatio = w >= 768 ? 1.18 : 1.15;
  const clampedSize = Math.max(size * minRatio, Math.min(newSize, size * maxRatio));
  const rounded = Math.round(PixelRatio.roundToNearestPixel(clampedSize));
  return Platform.OS === 'ios' ? rounded : Math.max(10, rounded);
}

/**
 * Responsive Scale: General sizing helper for padding, margin, icon sizes, and component dimensions.
 */
export function rs(size: number, widthOverride?: number, heightOverride?: number): number {
  const metrics = getWindowMetrics();
  const { scale } = getEffectiveScale(widthOverride ?? metrics.width, heightOverride ?? metrics.height);
  const clamped = Math.max(size * 0.85, Math.min(size * scale, size * 1.2));
  return Math.round(PixelRatio.roundToNearestPixel(clamped));
}

/**
 * Reliable top safe-area padding across iOS notches, Android edge-to-edge status bars, and Web.
 */
export function getSafeTopPadding(insetsTop = 0, extraPadding = 8): number {
  if (Platform.OS === 'web') {
    return Math.max(insetsTop || 0, 0) + Math.max(extraPadding, 10);
  }
  const platformMin = Platform.OS === 'ios' ? 44 : Math.max(StatusBar.currentHeight ?? 28, 28);
  return Math.max(insetsTop || 0, platformMin) + extraPadding;
}

/**
 * Reliable bottom safe-area padding across gesture navigation bars, iOS home indicators, and Web.
 */
export function getSafeBottomPadding(insetsBottom = 0, minPadding = 12): number {
  if (Platform.OS === 'web') {
    return Math.max(insetsBottom || 0, minPadding);
  }
  return Math.max(insetsBottom || 0, Platform.OS === 'ios' ? 16 : minPadding);
}

// Initial snapshot characteristics (for legacy callers; prefer useResponsive() inside components)
const initialMetrics = getWindowMetrics();
export const SCREEN_SPECS = {
  width: initialMetrics.width,
  height: initialMetrics.height,
  isSmallDevice: initialMetrics.width <= BREAKPOINTS.SMALL_PHONE_MAX,
  isMediumDevice: initialMetrics.width > BREAKPOINTS.SMALL_PHONE_MAX && initialMetrics.width <= BREAKPOINTS.STANDARD_PHONE_MAX,
  isLargeDevice: initialMetrics.width > BREAKPOINTS.STANDARD_PHONE_MAX && initialMetrics.width <= BREAKPOINTS.LARGE_PHONE_MAX,
  isTablet: initialMetrics.width > BREAKPOINTS.LARGE_PHONE_MAX,
  isLandscape: initialMetrics.width > initialMetrics.height,
};

/**
 * Dynamic Grid Helper: Returns column count according to current screen width
 */
export function getGridColumns(
  smallCols = 1,
  mediumCols = 2,
  tabletCols = 3,
  laptopCols = 3,
  desktopCols = 4,
  widthOverride?: number
): number {
  const w = widthOverride ?? getWindowMetrics().width;
  if (w >= BREAKPOINTS.DESKTOP_MIN) return desktopCols;
  if (w > BREAKPOINTS.TABLET_MAX) return laptopCols;
  if (w > BREAKPOINTS.LARGE_PHONE_MAX) return tabletCols;
  if (w <= BREAKPOINTS.SMALL_PHONE_MAX) return smallCols;
  return mediumCols;
}

/**
 * Safe Touch Target Guard: Satisfies iOS 44pt & Android 48dp accessible tap guidelines
 */
export const MIN_TOUCH_SIZE = Platform.OS === 'android' ? 48 : 44;

export interface ResponsiveState {
  width: number;
  height: number;
  isLandscape: boolean;
  isSmallPhone: boolean;      // 320px - 374px
  isStandardPhone: boolean;   // 375px - 430px
  isLargePhone: boolean;      // 431px - 599px
  isSmallTablet: boolean;     // 600px - 767px
  isTablet: boolean;          // 768px - 1023px
  isLaptop: boolean;          // 1024px - 1439px
  isDesktop: boolean;         // >= 1440px
  isCompactPhone: boolean;    // < 375px
  isMobile: boolean;          // < 768px
  isTabletOrLarger: boolean;  // >= 600px
  isDesktopOrLaptop: boolean; // >= 1024px
  horizontalPadding: number;
  contentMaxWidth: number | undefined;
  formMaxWidth: number | undefined;
  modalMaxWidth: number;
  safeTop: number;
  safeBottom: number;
  minTouchTarget: number;
  wp: (pct: number) => number;
  hp: (pct: number) => number;
  rf: (size: number) => number;
  rs: (size: number) => number;
  columns: (smallPhone?: number, standardPhone?: number, smallTablet?: number, tablet?: number, laptop?: number, desktop?: number) => number;
  gridItemWidth: (cols: number, gap?: number, containerPad?: number, maxW?: number) => number;
}

/**
 * Reactive mobile-first responsive hook. Automatically recomputes on orientation change,
 * Android split-screen, foldables, tablet resize, and desktop browser window resize.
 */
export function useResponsive(): ResponsiveState {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const safeW = Math.max(width || BASE_WIDTH, 320);
    const safeH = Math.max(height || BASE_HEIGHT, 320);
    const isLandscape = safeW > safeH;

    const isSmallPhone = safeW <= BREAKPOINTS.SMALL_PHONE_MAX;
    const isStandardPhone = safeW > BREAKPOINTS.SMALL_PHONE_MAX && safeW <= BREAKPOINTS.STANDARD_PHONE_MAX;
    const isLargePhone = safeW > BREAKPOINTS.STANDARD_PHONE_MAX && safeW <= BREAKPOINTS.LARGE_PHONE_MAX;
    const isSmallTablet = safeW > BREAKPOINTS.LARGE_PHONE_MAX && safeW <= BREAKPOINTS.SMALL_TABLET_MAX;
    const isTablet = safeW > BREAKPOINTS.SMALL_TABLET_MAX && safeW <= BREAKPOINTS.TABLET_MAX;
    const isLaptop = safeW > BREAKPOINTS.TABLET_MAX && safeW <= BREAKPOINTS.LAPTOP_MAX;
    const isDesktop = safeW >= BREAKPOINTS.DESKTOP_MIN;

    const isCompactPhone = isSmallPhone;
    const isMobile = safeW <= BREAKPOINTS.SMALL_TABLET_MAX;
    const isTabletOrLarger = safeW > BREAKPOINTS.LARGE_PHONE_MAX;
    const isDesktopOrLaptop = safeW > BREAKPOINTS.TABLET_MAX;

    const horizontalPadding = isSmallPhone ? 12 : safeW < 600 ? 16 : isTablet ? 24 : isLaptop || isDesktop ? 28 : 20;
    const contentMaxWidth = isDesktop
      ? 1240
      : isLaptop
        ? 1100
        : isTablet
          ? 880
          : isSmallTablet
            ? 700
            : undefined;
    const formMaxWidth = isTabletOrLarger ? 620 : undefined;
    const modalMaxWidth = Math.min(safeW - 24, isDesktopOrLaptop ? 600 : isTabletOrLarger ? 540 : 440);

    const safeTop = getSafeTopPadding(insets.top, isSmallPhone ? 6 : 8);
    const safeBottom = getSafeBottomPadding(insets.bottom, 12);

    return {
      width: safeW,
      height: safeH,
      isLandscape,
      isSmallPhone,
      isStandardPhone,
      isLargePhone,
      isSmallTablet,
      isTablet,
      isLaptop,
      isDesktop,
      isCompactPhone,
      isMobile,
      isTabletOrLarger,
      isDesktopOrLaptop,
      horizontalPadding,
      contentMaxWidth,
      formMaxWidth,
      modalMaxWidth,
      safeTop,
      safeBottom,
      minTouchTarget: MIN_TOUCH_SIZE,
      wp: (pct: number) => wp(pct, safeW),
      hp: (pct: number) => hp(pct, safeH),
      rf: (size: number) => rf(size, safeW),
      rs: (size: number) => rs(size, safeW, safeH),
      columns: (
        smallPhoneCols = 1,
        standardPhoneCols = 2,
        smallTabletCols = 2,
        tabletCols = 3,
        laptopCols = 3,
        desktopCols = 4
      ) => {
        if (isDesktop) return desktopCols;
        if (isLaptop) return laptopCols;
        if (isTablet) return tabletCols;
        if (isSmallTablet) return smallTabletCols;
        if (isSmallPhone) return smallPhoneCols;
        return standardPhoneCols;
      },
      gridItemWidth: (cols: number, gap = 12, containerPad = horizontalPadding, maxW = contentMaxWidth) => {
        const containerW = maxW ? Math.min(safeW, maxW) : safeW;
        const innerW = Math.max(containerW - containerPad * 2 - gap * Math.max(cols - 1, 0), 120);
        return Math.floor(innerW / Math.max(cols, 1));
      },
    };
  }, [width, height, insets.top, insets.bottom]);
}
