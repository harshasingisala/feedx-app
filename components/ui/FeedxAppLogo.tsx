import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Image, ImageSource } from 'expo-image';
import { useTheme } from '@/context/ThemeContext';
import { FeedxBrandMark, BrandMarkTone } from './FeedxBrandMark';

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
  variant?: 'fx' | 'horizontal';
  tone?: BrandMarkTone;
}

export function FeedxAppLogo({
  size = 42,
  borderWidth = 0,
  borderRadius: customRadius,
  shape = 'circle',
  glow = false,
  style,
  source,
  padding = 0,
  backgroundColor,
  variant = 'fx',
  tone = 'auto',
}: FeedxAppLogoProps) {
  let isDark = false;
  let primaryColor = '#0B63F6';
  try {
    const theme = useTheme();
    if (theme) {
      isDark = theme.isDark;
      primaryColor = theme.colors.primary;
    }
  } catch (_) {}

  const radius =
    customRadius !== undefined
      ? customRadius
      : shape === 'circle'
      ? size / 2
      : shape === 'rounded'
      ? Math.round(size * 0.24)
      : Math.round(size * 0.18);

  const innerSize = Math.max(8, size - borderWidth * 2 - padding * 2);
  const resolvedBg =
    backgroundColor ??
    (source ? 'transparent' : isDark ? '#162033' : '#FFFFFF');

  return (
    <View
      style={[
        styles.outerContainer,
        {
          width: variant === 'horizontal' ? undefined : size,
          height: size,
          borderRadius: radius,
          backgroundColor: resolvedBg,
          padding: padding || (source ? 0 : Math.round(size * 0.16)),
        },
        borderWidth > 0 && {
          borderWidth,
          borderColor: isDark
            ? 'rgba(11, 99, 246, 0.42)'
            : 'rgba(11, 99, 246, 0.20)',
        },
        glow && {
          shadowColor: primaryColor,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.22,
          shadowRadius: 12,
          elevation: 5,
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
              width: innerSize,
              height: innerSize,
              borderRadius: Math.max(0, radius - borderWidth - padding),
            },
          ]}
          contentFit="contain"
        />
      ) : (
        <FeedxBrandMark
          variant={variant}
          tone={tone}
          height={Math.max(14, innerSize * (variant === 'horizontal' ? 0.85 : 0.78))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    overflow: 'hidden',
  },
});

export default FeedxAppLogo;
