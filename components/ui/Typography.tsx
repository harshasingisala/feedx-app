import React from 'react';
import { Text, TextProps, StyleSheet } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

export type TypographyVariant =
  | 'display'
  | 'pageTitle'
  | 'sectionHeading'
  | 'cardTitle'
  | 'metric'
  | 'body'
  | 'bodyMedium'
  | 'button'
  | 'meta'
  | 'nav';

export interface FeedxTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: string;
}

export function FeedxText({
  variant = 'body',
  color,
  style,
  children,
  ...rest
}: FeedxTextProps) {
  const { colors } = useTheme();
  const defaultColor =
    variant === 'meta' ? colors.textMuted : colors.textPrimary;

  return (
    <Text
      allowFontScaling={true}
      style={[
        variantStyles[variant],
        { color: color ?? defaultColor },
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}

const variantStyles = StyleSheet.create({
  display: {
    fontFamily: FONT_FAMILY.display,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.5,
  },
  pageTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  sectionHeading: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.2,
  },
  cardTitle: {
    fontFamily: FONT_FAMILY.subheading,
    fontSize: 16,
    lineHeight: 22,
  },
  metric: {
    fontFamily: FONT_FAMILY.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  body: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyMedium: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
  },
  button: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 15,
    lineHeight: 20,
  },
  meta: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
  },
  nav: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 11,
    lineHeight: 14,
  },
});

export default FeedxText;
