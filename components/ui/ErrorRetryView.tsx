import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

interface ErrorRetryViewProps {
  message?: string;
  onRetry: () => void;
  iconName?: keyof typeof Feather.glyphMap;
  isCompact?: boolean;
  variant?: 'error' | 'warning';
}

export function ErrorRetryView({
  message = 'Unable to load content right now. Please check your connection and try again.',
  onRetry,
  iconName = 'alert-triangle',
  isCompact = false,
  variant = 'error',
}: ErrorRetryViewProps) {
  const { colors, isDark } = useTheme();
  const isWarning = variant === 'warning';
  const accentColor = isWarning ? (isDark ? colors.orange : colors.orangeDark) : colors.danger;
  const badgeBg = isWarning ? colors.orangeTint : colors.dangerTint;
  const borderCol = isWarning
    ? (isDark ? 'rgba(255, 150, 61, 0.28)' : '#FFDDC1')
    : (isDark ? 'rgba(220, 38, 38, 0.24)' : '#FECACA');

  if (isCompact) {
    return (
      <View
        style={[
          styles.compactContainer,
          { backgroundColor: colors.card, borderColor: borderCol },
        ]}
      >
        <View style={[styles.compactIcon, { backgroundColor: badgeBg }]}>
          <Feather name={iconName} size={15} color={accentColor} />
        </View>
        <Text
          style={[styles.compactText, { color: colors.textSecondary }]}
          numberOfLines={2}
        >
          {message}
        </Text>
        <TouchableOpacity
          style={[styles.retryBtnCompact, { backgroundColor: colors.blueTint }]}
          onPress={onRetry}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Retry"
        >
          <Text style={[styles.retryTextCompact, { color: colors.primary }]}>
            Retry
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.fullContainer,
        { backgroundColor: colors.card, borderColor: colors.cardBorder },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: badgeBg }]}>
        <Feather name={iconName} size={26} color={accentColor} />
      </View>
      <Text style={[styles.title, { color: colors.textPrimary }]}>
        {isWarning ? 'Attention Required' : 'Connection Error'}
      </Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>
        {message}
      </Text>
      <TouchableOpacity
        style={[styles.retryBtnFull, { backgroundColor: colors.primary }]}
        onPress={onRetry}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Retry"
      >
        <Feather name="refresh-cw" size={17} color="#FFFFFF" />
        <Text style={styles.retryBtnText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  fullContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    borderRadius: 22,
    borderWidth: 1,
    marginVertical: 12,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 6,
    textAlign: 'center',
  },
  message: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 18,
  },
  retryBtnFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 22,
    borderRadius: 23,
  },
  retryBtnText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    color: '#FFFFFF',
    fontSize: 14,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    marginVertical: 8,
  },
  compactIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactText: {
    flex: 1,
    fontFamily: FONT_FAMILY.body,
    fontSize: 13,
    lineHeight: 18,
  },
  retryBtnCompact: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryTextCompact: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 13,
  },
});
