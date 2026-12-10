import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Image, ImageSource } from 'expo-image';
import { useTheme } from '@/context/ThemeContext';
import { FeedxBrandMark, BrandMarkTone, BrandMarkVariant } from './FeedxBrandMark';

export interface FeedxAppLogoProps {
  size?: number;
  borderWidth?: number;
  borderRadius?: number;
  shape?: 'box' | 'circle' | 'rounded';
  glow?: boolean;
  style?: StyleProp<ViewStyle>;
  source?: ImageSource | string | number;
  padding?: number;
  backgroundColor?: string;
  variant?: BrandMarkVariant;
  tone?: BrandMarkTone;
}

/**
 * Official FEEDX App Icon & Avatar Container (Vector Identity System v1.0 — 02 / APP ICONS).
 * Enforces official W:H = 810:588 (1.377551:1) aspect ratio and minimum q = H / 4 (25%)
 * clear space on all 4 sides so the FX monogram and upward arrow are NEVER clipped.
 */
export function FeedxAppLogo({
  size = 42,
  borderWidth = 0,
  borderRadius: customRadius,
  shape = 'rounded',
  glow = false,
  style,
  source,
  padding = 0,
  backgroundColor,
  variant = 'fx',
  tone = 'auto',
}: FeedxAppLogoProps) {
  const { isDark, colors } = useTheme();
  const primaryColor = colors.primary;

  const radius =
    customRadius !== undefined
      ? customRadius
      : shape === 'circle'
      ? size / 2
      : shape === 'rounded'
      ? Math.round(size * 0.24)
      : Math.round(size * 0.18);

  const available = Math.max(10, size - borderWidth * 2 - padding * 2);

  // Official 02 / APP ICONS surface palette: Light (#F5F6F8) and Black (#000000)
  const resolvedBg =
    backgroundColor ??
    (source ? 'transparent' : isDark ? '#000000' : '#F5F6F8');

  // Exact clear-space scaling matching assets/brand/previews/feedx-icon-light.png & fx-construction-clearspace.png:
  // - FX monogram is 810 x 588 (W = 1.377551 * H). With q = 0.25 * H clear space on all 4 sides,
  //   H = 0.47 * available yields W = 0.647 * available (>= 0.37 * H horizontal clear space, zero clipping).
  // - Inside a circle of diameter `available`, H = 0.43 * available keeps diagonal = 0.732 * available.
  const markHeight =
    variant === 'horizontal'
      ? Math.max(12, available * 0.62)
      : variant === 'stacked'
      ? Math.max(12, available * 0.66)
      : shape === 'circle'
      ? Math.max(8, available * 0.43)
      : Math.max(9, available * 0.47);

  return (
    <View
      style={[
        styles.outerContainer,
        {
          width: variant === 'horizontal' ? undefined : size,
          height: size,
          borderRadius: radius,
          backgroundColor: resolvedBg,
          padding: variant === 'horizontal' ? Math.max(padding, Math.round(size * 0.16)) : padding,
          overflow: source ? 'hidden' : 'visible',
        },
        borderWidth > 0 && {
          borderWidth,
          borderColor: isDark
            ? 'rgba(0, 85, 255, 0.36)'
            : '#E9EBEF',
        },
        glow && {
          shadowColor: primaryColor,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: isDark ? 0.24 : 0.12,
          shadowRadius: 10,
          elevation: 4,
        },
        style,
      ]}
    >
      {source ? (
        <Image
          source={source as ImageSource}
          style={[
            styles.logoImage,
            {
              width: available,
              height: available,
              borderRadius: Math.max(0, radius - borderWidth - padding),
            },
          ]}
          contentFit="contain"
        />
      ) : (
        <FeedxBrandMark
          variant={variant}
          tone={tone}
          height={markHeight}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    overflow: 'hidden',
  },
});

export default FeedxAppLogo;
