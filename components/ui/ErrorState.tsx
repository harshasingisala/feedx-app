import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { FONT_FAMILY } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry: () => void;
  retryLabel?: string;
  variant?: 'error' | 'warning';
  style?: ViewStyle | ViewStyle[];
}

export const ErrorState = ({
  title = 'Something went wrong',
  message = 'We encountered an error while loading this data. Please check your connection and try again.',
  onRetry,
  retryLabel = 'Try Again',
  variant = 'error',
  style,
}: ErrorStateProps) => {
  const { colors, isDark } = useTheme();
  const isWarning = variant === 'warning';
  const accentColor = isWarning ? (isDark ? colors.orange : colors.orangeDark) : colors.danger;
  const iconBg = isWarning ? colors.orangeTint : colors.dangerTint;
  const borderCol = isWarning
    ? (isDark ? 'rgba(255, 150, 61, 0.28)' : '#FFDDC1')
    : (isDark ? 'rgba(220, 38, 38, 0.28)' : '#FECACA');

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.card, borderColor: borderCol },
        style,
      ]}
    >
      <View style={[styles.iconContainer, { backgroundColor: iconBg }]}>
        <Feather name="alert-triangle" size={28} color={accentColor} />
      </View>
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      <TouchableOpacity
        style={[
          styles.retryButton,
          { backgroundColor: isWarning ? colors.orange : colors.primary },
        ]}
        onPress={onRetry}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={retryLabel}
      >
        <Feather
          name="refresh-cw"
          size={18}
          color={isWarning ? '#101626' : '#FFFFFF'}
          style={styles.retryIcon}
        />
        <Text
          style={[
            styles.retryText,
            { color: isWarning ? '#101626' : '#FFFFFF' },
          ]}
        >
          {retryLabel}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    margin: 16,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 19,
    lineHeight: 25,
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 22,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 24,
  },
  retryIcon: {
    marginRight: 8,
  },
  retryText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 15,
  },
});
