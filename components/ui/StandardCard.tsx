import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import { RADIUS } from '@/constants/theme';

export interface StandardCardProps {
  children: React.ReactNode;
  variant?: 'standard' | 'hero' | 'blue' | 'orange' | 'surface';
  padding?: number;
  style?: StyleProp<ViewStyle>;
}

export function StandardCard({
  children,
  variant = 'standard',
  padding,
  style,
}: StandardCardProps) {
  const { colors, isDark } = useTheme();

  const resolvedRadius = variant === 'hero' ? RADIUS.hero : RADIUS.card;
  const resolvedPadding = padding ?? (variant === 'hero' ? 20 : 16);

  const variantStyle: ViewStyle =
    variant === 'blue'
      ? {
          backgroundColor: colors.blueTint,
          borderColor: isDark ? 'rgba(11, 99, 246, 0.30)' : '#DCE9FF',
        }
      : variant === 'orange'
      ? {
          backgroundColor: colors.orangeTint,
          borderColor: isDark ? 'rgba(255, 150, 61, 0.30)' : '#FFDDC1',
        }
      : variant === 'surface'
      ? {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        }
      : {
          backgroundColor: colors.card,
          borderColor: colors.cardBorder,
        };

  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: resolvedRadius,
          padding: resolvedPadding,
        },
        variantStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
});

export default StandardCard;
